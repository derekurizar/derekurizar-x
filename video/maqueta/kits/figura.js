// Kit «figura» (video/maqueta/kits/): el CUERPO y el VESTUARIO de los personajes de design/personajes/. Un personaje es
// una receta corta: `MAQ.OBJETOS.<tipo> = MAQ.FIGURA.crear({cuerpo, pelo, prendas, …})` devuelve un objeto con el contrato
// de siempre (medidas, grupos, partes, pose, variantes). Publica MAQ.FIGURA. Guía: referencias/diseno/personajes.md.
//
// EL ESQUELETO ES EL DE `persona` (los mismos grupos y pivotes de objetos/persona.js) y la pose se delega en
// MAQ.OBJETOS.persona.pose: sus poses con nombre (de_pie, caminar, sentado, atender, cargar…) y sus accesorios (banco,
// taza, saco, mochila, bicicleta…) sirven aquí sin tocar nada. Por eso la ficha de un personaje lleva
// `"usa": ["persona", "bicicleta"]` y `"kits": ["forma", "tela", "figura"]`.
//
// EL CUERPO: mallas torneadas de normales suaves (MAQ.FORMA.malla): torso, pelvis, cuello, cabeza con mandíbula y
// orejas, hombros, brazos, manos con pulgar, muslos, pantorrillas y pies. La PIEL es el tercer color de la instancia
// (`tinte3`; el motor elige uno de `pieles` por instancia): el tono nunca es fijo por personaje. El ROSTRO (ojos, cejas
// y nariz simples; nunca el parecido de una persona real) sale si la receta o la paleta lo piden (`rostro`).
// LAS COMPLEXIONES (`cuerpo`): hombre, mujer, robusto, robusta, anciano, anciana, nino, nina. La estatura es la escala
// del `cuerpo` desde los pies (y con oficio ≥ 2, la variación por instancia de `persona`).
// EL VESTUARIO (`prendas`: [{tipo, …}], de adentro hacia afuera): camisa, pantalon, falda, huipil, faja, cinturon,
// delantal, calzado, sombrero, morral, canasto, rebozo, cinta y las piezas de un atuendo maya (tocado, orejeras, collar,
// pectoral, capa, ex, ajorcas) y la mochila de viaje (m849). Cada una es otra malla sobre el cuerpo, con su holgura. Un color es un nombre de la
// paleta, «tinte» / «tinte2» (el color de la instancia: `tintes` y `tintes2` de la receta) o un MOTIVO de MAQ.TELA:
// `motivo: (C, TL) => TL.rayas([[3, C("rojo")], [1, C("blanco")]], 18)`.
// Lo que una receta necesita y el kit no trae va en `extra(ctx, pon, C)`: partes sueltas en cualquier grupo.
(function (MAQ) {
  const CADERA = 0.88, RODILLA = 0.47, HOMBRO = 1.4, CUELLO = 1.45, CODO = 1.11, MUNECA = 0.85, PZ = 0.095, HZ = 0.255;
  const HUESOS = ["cuerpo", "torso", "cabeza", "brazo_d", "brazo_i", "antebrazo_d", "antebrazo_i", "pierna_d", "pierna_i", "espinilla_d", "espinilla_i"];
  const LADOS = [["d", 1], ["i", -1]];
  const PIELES = ["clara", "trigo", "canela", "morena", "tostada", "oscura"];
  // las complexiones: esc = estatura (1 = 1.75 m) · hombro, cintura, cadera = medio ancho (m) · fondo = medio fondo del
  // pecho · busto, panza = lo que sale al frente · brazo, pierna = radio arriba · cabeza = escala de la cabeza
  const CUERPOS = {
    hombre: { esc: 0.95, hombro: 0.196, cintura: 0.154, cadera: 0.158, fondo: 0.112, busto: 0.004, panza: 0, brazo: 0.05, pierna: 0.082, cabeza: 1.07 },
    mujer: { esc: 0.885, hombro: 0.178, cintura: 0.128, cadera: 0.172, fondo: 0.1, busto: 0.03, panza: 0, brazo: 0.043, pierna: 0.08, cabeza: 1.07 },
    robusto: { esc: 0.94, hombro: 0.215, cintura: 0.185, cadera: 0.18, fondo: 0.125, busto: 0.01, panza: 0.055, brazo: 0.056, pierna: 0.09, cabeza: 1.08 },
    robusta: { esc: 0.87, hombro: 0.195, cintura: 0.17, cadera: 0.195, fondo: 0.115, busto: 0.045, panza: 0.035, brazo: 0.05, pierna: 0.088, cabeza: 1.08 },
    anciano: { esc: 0.92, hombro: 0.188, cintura: 0.15, cadera: 0.155, fondo: 0.108, busto: 0, panza: 0.02, brazo: 0.044, pierna: 0.072, cabeza: 1.07 },
    anciana: { esc: 0.84, hombro: 0.172, cintura: 0.145, cadera: 0.172, fondo: 0.1, busto: 0.022, panza: 0.022, brazo: 0.041, pierna: 0.074, cabeza: 1.08 },
    nino: { esc: 0.7, hombro: 0.178, cintura: 0.146, cadera: 0.15, fondo: 0.105, busto: 0, panza: 0.012, brazo: 0.047, pierna: 0.078, cabeza: 1.24 },
    nina: { esc: 0.68, hombro: 0.172, cintura: 0.14, cadera: 0.152, fondo: 0.1, busto: 0, panza: 0.01, brazo: 0.045, pierna: 0.076, cabeza: 1.24 },
  };
  // ---- los anillos del cuerpo (h = la holgura de una prenda sobre la piel) ----
  const aTorso = (c, h = 0) => [
    [0.86, c.cadera - 0.004 + h, [c.fondo - 0.008 + c.panza * 0.5 + h, c.fondo + 0.004 + h]],
    [0.94, c.cadera * 0.95 + h, [c.fondo - 0.008 + c.panza + h, c.fondo - 0.004 + h]],
    [1.03, c.cintura + h, [c.fondo - 0.014 + c.panza + h, c.fondo - 0.012 + h]],
    [1.16, (c.cintura + c.hombro) / 2 + 0.006 + h, [c.fondo + c.busto * 0.6 + c.panza * 0.4 + h, c.fondo - 0.004 + h]],
    [1.275, c.hombro - 0.008 + h, [c.fondo + 0.012 + c.busto + h, c.fondo + 0.004 + h]],
    [1.355, c.hombro + 0.008 + h, [c.fondo - 0.002 + h, c.fondo - 0.006 + h]],
    [1.4, c.hombro * 0.96 + h, [c.fondo - 0.018 + h, c.fondo - 0.016 + h]],
    [1.432, c.hombro * 0.62 + h, [0.08 + h, 0.084 + h]],
    [1.456, 0.074 + h, [0.064 + h, 0.07 + h]],
  ];
  const aPelvis = (c, h = 0) => [[0.735, 0.085 + h, 0.075 + h], [0.775, c.cadera * 0.9 + h, [c.fondo - 0.006 + h, c.fondo + 0.004 + h]],
    [0.84, c.cadera + h, [c.fondo - 0.004 + c.panza * 0.3 + h, c.fondo + 0.008 + h]], [0.9, c.cadera * 0.99 + h, [c.fondo - 0.006 + c.panza * 0.6 + h, c.fondo + 0.002 + h]]];
  const aBrazo = (c, z, h = 0) => [[1.443, c.brazo * 0.14 + h, c.brazo * 0.16 + h, 0, z * 0.88], [1.432, c.brazo * 0.56 + h, c.brazo * 0.6 + h, 0, z * 0.9], [1.412, c.brazo * 0.9 + h, c.brazo * 0.94 + h, 0, z * 0.95], [1.37, c.brazo * 1.05 + h, c.brazo * 1.07 + h, 0, z * 0.99], [1.3, c.brazo * 1.02 + h, c.brazo * 1.04 + h, 0, z], [1.2, c.brazo * 0.94 + h, c.brazo * 0.96 + h, 0, z], [CODO - 0.01, c.brazo * 0.84 + h, c.brazo * 0.84 + h, 0, z]];
  const aAnte = (c, z, h = 0) => [[CODO + 0.012, c.brazo * 0.84 + h, c.brazo * 0.84 + h, 0, z], [1.04, c.brazo * 0.86 + h, c.brazo * 0.88 + h, 0, z], [0.94, c.brazo * 0.72 + h, c.brazo * 0.72 + h, 0, z], [MUNECA + 0.012, c.brazo * 0.6 + h, c.brazo * 0.56 + h, 0, z]];
  const aMuslo = (c, z, h = 0) => [[0.9, c.pierna * 0.98 + h, [c.pierna * 1.04 + h, c.pierna * 1.1 + h], 0, z], [0.8, c.pierna + h, [c.pierna * 1.06 + h, c.pierna * 1.08 + h], 0, z],
    [0.64, c.pierna * 0.88 + h, [c.pierna * 0.94 + h, c.pierna * 0.92 + h], 0, z], [RODILLA - 0.01, c.pierna * 0.7 + h, [c.pierna * 0.72 + h, c.pierna * 0.7 + h], 0, z]];
  const aEspinilla = (c, z, h = 0) => [[RODILLA + 0.012, c.pierna * 0.7 + h, [c.pierna * 0.72 + h, c.pierna * 0.7 + h], 0, z], [0.38, c.pierna * 0.68 + h, [c.pierna * 0.6 + h, c.pierna * 0.84 + h], 0, z],
    [0.22, c.pierna * 0.5 + h, [c.pierna * 0.48 + h, c.pierna * 0.56 + h], 0, z], [0.085, c.pierna * 0.42 + h, [c.pierna * 0.44 + h, c.pierna * 0.44 + h], 0, z]];
  const entre = (A0, y0, y1) => {                            // los anillos de A0 entre y0 y y1 (de abajo arriba), con uno exacto en cada borde
    const A = A0.slice().sort((p, q) => p[0] - q[0]);
    const en = (y) => { for (let k = 0; k < A.length - 1; k++) { const a = A[k], b = A[k + 1]; if (y >= a[0] && y <= b[0]) { const t = (y - a[0]) / (b[0] - a[0] || 1), m = (p, q) => p + (q - p) * t;
      const rx = (r) => (Array.isArray(r) ? r : [r, r]), ra = rx(a[2]), rb = rx(b[2]); return [y, m(a[1], b[1]), [m(ra[0], rb[0]), m(ra[1], rb[1])], m(a[3] || 0, b[3] || 0), m(a[4] || 0, b[4] || 0)]; } }
      return y < A[0][0] ? [y].concat(A[0].slice(1)) : [y].concat(A[A.length - 1].slice(1)); };
    return [en(y0)].concat(A.filter((a) => a[0] > y0 + 0.012 && a[0] < y1 - 0.012), [en(y1)]);
  };
  function crear(R) {
    const cu = CUERPOS[R.cuerpo || "hombre"], esc = cu.esc * (R.estatura || 1);
    let GRUPOS = null;
    const P = () => MAQ.OBJETOS.persona;
    const quita = new Set(R.sin || []);                    // accesorios de persona que esta receta dibuja a su manera
    for (const p of R.prendas || []) if (p.tipo === "sombrero") quita.add("sombrero");
    return {
      medidas: { largo_m: 0.5, ancho_m: 0.5, alto_m: +(1.75 * esc + (R.alto_extra || 0)).toFixed(2) },
      receta: R,
      get poses() { return P().poses; },
      get grupos() { return GRUPOS || (GRUPOS = Object.assign({}, P().grupos, R.grupos || {})); },
      tazaArriba(t, periodo, fase) { return P().tazaArriba(t, periodo, fase); },
      variantes(ctx) { return (R.tintes || ["blanco", "celeste", "gris", "azul", "rojo", "verde", "mostaza"]).map((n) => MAQ.FORMA.color(ctx, n)); },
      variantes2(ctx) { return (R.tintes2 || ["mezclilla", "mezclilla_oscura", "negro", "caqui", "gris_oscuro"]).map((n) => MAQ.FORMA.color(ctx, n)); },
      variantes3(ctx) { return (R.pieles || PIELES).map((n) => MAQ.FORMA.color(ctx, n)); },
      partes(ctx) {
        const Fm = MAQ.FORMA, TL = MAQ.TELA, T = ctx.THREE, C = (n) => Fm.color(ctx, n), blanco = new T.Color(1, 1, 1), out = [];
        const pon = (geo, col, grupo, mas) => {
          const x = {}; let c;
          if (geo.attributes && geo.attributes.color) c = blanco;
          else if (col === "tinte") { c = blanco; x.tinte = true; } else if (col === "tinte2") { c = blanco; x.tinte2 = true; } else if (col === "piel") { c = blanco; x.tinte3 = true; } else c = col && col.isColor ? col : C(col);
          if (mas && mas.k) { c = c.clone().multiplyScalar(mas.k); mas = Object.assign({}, mas); delete mas.k; }   // k: un tono más oscuro (un ribete, una bolsa)
          out.push(Fm.parte(geo, c, grupo, Object.assign(x, mas)));
        };
        // una malla con el color de la prenda: liso, del tinte de la instancia o un motivo de MAQ.TELA
        // con motivo, la rejilla se calcula para que cada celda mida `celda` metros (1.2 cm; o [vuelta, alto]: unas rayas
        // finas piden celdas angostas y altas): el dibujo sale parejo. `seg` y `sub` de la prenda mandan si vienen
        const tela = (p, anillos, grupo, op = {}) => {
          const mot = p.motivo ? p.motivo(C, TL) : null;
          if (!mot) { pon(Fm.malla(T, anillos, Object.assign({ seg: 16, sub: 3 }, op)), p.color || "blanco", grupo, op.mas); return; }
          const A = anillos.map((a) => (Array.isArray(a) ? { y: a[0], x: a[3] || 0, z: a[4] || 0, r: a[1] } : { y: a.c[1], x: a.c[0], z: a.c[2], r: a.rz })), cel = p.celda || 0.012, celU = Array.isArray(cel) ? cel[0] : cel, celV = Array.isArray(cel) ? cel[1] : cel;
          let largo = 0, rmax = 0; for (let k = 0; k < A.length; k++) { rmax = Math.max(rmax, A[k].r); if (k) largo += Math.hypot(A[k].y - A[k - 1].y, A[k].x - A[k - 1].x, A[k].z - A[k - 1].z); }
          const arco = op.arco ? Math.abs(op.arco[1] - op.arco[0]) : 1;
          const seg = Math.max(8, Math.min(128, Math.round(6.4 * rmax * arco / celU))), sub = Math.max(1, Math.min(40, Math.ceil(largo / (celV * Math.max(1, A.length - 1)))));
          pon(Fm.malla(T, anillos, Object.assign({}, op, { seg: p.seg || seg, sub: p.sub || sub, motivo: mot })), p.color || "blanco", grupo, op.mas);
        };
        const rostro = R.rostro !== undefined ? R.rostro : ((ctx.CFG && ctx.CFG.personajes) || {}).rostro;
        // los accesorios de las poses de persona (banco, taza, saco, mochila, bicicleta…): tal cual
        for (const q of P().partes(ctx)) if (q.grupo && HUESOS.indexOf(q.grupo) < 0 && !/^v_/.test(q.grupo) && !quita.has(q.grupo)) out.push(q);
        // ---- EL CUERPO ----
        pon(Fm.malla(T, aPelvis(cu), { seg: 16, tapa0: true }), R.pelvis || "piel", "cuerpo");
        pon(Fm.malla(T, aTorso(cu), { seg: 18 }), "piel", "torso");
        pon(Fm.malla(T, [[1.42, 0.054, 0.056], [1.47, 0.05, 0.052], [1.54, 0.05, 0.054]], { seg: 12 }), "piel", "cabeza");
        // la cabeza: un elipsoide con la mandíbula afinada, la cara apenas aplanada y la nuca llena
        const hy = 1.612, hx = 0.012;
        pon(Fm.esfera(T, [0.105, 0.125, 0.092], [hx, hy, 0], { seg: [20, 16], deforma: (p) => {
          let [x, y, z] = p; const s = y < 0 ? Math.min(1, -y / 0.125) : 0;
          z *= 1 - 0.3 * Math.pow(s, 1.4); x = x * (1 - 0.16 * s * s) + 0.012 * s;
          if (x > 0.072) x = 0.072 + (x - 0.072) * 0.72; if (x < 0) x *= 1.05;
          return [x, y, z]; } }), "piel", "cabeza");
        for (const [, sg] of LADOS) pon(Fm.esfera(T, [0.013, 0.03, 0.011], [hx - 0.006, hy - 0.004, sg * 0.091], { seg: [8, 6] }), "piel", "cabeza");
        if (rostro) {
          const ojo = C("ojo"), claro = C("concha"), ceja = C((R.pelo && R.pelo.color) || "negro"), labio = C("labio");
          for (const [, sg] of LADOS) {
            pon(Fm.esfera(T, [0.0052, 0.0082, 0.0128], [hx + 0.0882, hy + 0.018, sg * 0.036], { seg: [8, 6] }), claro, "cabeza");
            pon(Fm.esfera(T, [0.0042, 0.0066, 0.0066], [hx + 0.0912, hy + 0.0172, sg * 0.0352], { seg: [8, 6] }), ojo, "cabeza");
            pon(Fm.esfera(T, [0.004, 0.0024, 0.0138], [hx + 0.0902, hy + 0.0262, sg * 0.0362], { seg: [8, 4] }), ojo, "cabeza");
            pon(new T.TorusGeometry(0.02, 0.0026, 4, 8, 1.7).rotateZ((Math.PI - 1.7) / 2).scale(1, 0.55, 1).rotateY(Math.PI / 2).rotateX(sg * -0.1).translate(hx + 0.0905, hy + 0.0305, sg * 0.037), ceja, "cabeza", { suave: true });
          }
          pon(Fm.esfera(T, [0.017, 0.026, 0.013], [hx + 0.094, hy - 0.006, 0], { seg: [8, 6], deforma: (q) => [q[0] * (q[1] < 0 ? 1.25 : 0.7), q[1], q[2] * (q[1] < 0 ? 1.2 : 0.7)] }), "piel", "cabeza");
          pon(Fm.esfera(T, [0.0062, 0.0034, 0.02], [hx + 0.0815, hy - 0.049, 0], { seg: [8, 4] }), labio, "cabeza");
          pon(Fm.esfera(T, [0.0062, 0.004, 0.0155], [hx + 0.0792, hy - 0.0565, 0], { seg: [8, 4] }), labio.clone().lerp(new T.Color(1, 1, 1), 0.12), "cabeza");
        }
        // el pelo
        pelo(ctx, R.pelo || { estilo: "corto" }, pon, C, Fm, T, hx, hy);
        // hombros, brazos y manos; muslos, pantorrillas y pies
        for (const [s, sg] of LADOS) {
          const z = sg * HZ, zp = sg * PZ;
          pon(Fm.malla(T, aBrazo(cu, z), { seg: 12, tapa0: true, tapa1: true }), "piel", "brazo_" + s);
          pon(Fm.esfera(T, cu.brazo * 0.86, [0, CODO, z], { seg: [8, 6] }), "piel", "antebrazo_" + s);
          pon(Fm.malla(T, aAnte(cu, z), { seg: 12 }), "piel", "antebrazo_" + s);
          // la mano: la palma hacia el cuerpo, cuatro dedos que cuelgan apenas doblados y el pulgar adelante
          pon(Fm.esfera(T, [0.036, 0.036, 0.0185], [0.004, MUNECA - 0.03, z], { seg: [10, 8] }), "piel", "antebrazo_" + s);
          for (let k = 0; k < 4; k++) { const x = -0.022 + 0.0152 * k, l = k === 1 || k === 2 ? 1 : 0.88;
            pon(Fm.malla(T, [[MUNECA - 0.048, 0.0086, 0.0086, x, z], [MUNECA - 0.048 - 0.036 * l, 0.008, 0.008, x + 0.003, z - sg * 0.005], [MUNECA - 0.048 - 0.058 * l, 0.0068, 0.0068, x + 0.007, z - sg * 0.012], [MUNECA - 0.048 - 0.066 * l, 0.003, 0.003, x + 0.008, z - sg * 0.014]],
              { seg: 6, sub: 2 }), "piel", "antebrazo_" + s); }
          pon(Fm.malla(T, [[MUNECA - 0.018, 0.0105, 0.0105, 0.03, z - sg * 0.003], [MUNECA - 0.045, 0.0098, 0.0098, 0.044, z - sg * 0.006], [MUNECA - 0.066, 0.0075, 0.0075, 0.05, z - sg * 0.01], [MUNECA - 0.073, 0.003, 0.003, 0.051, z - sg * 0.011]], { seg: 6, sub: 2 }), "piel", "antebrazo_" + s);
          pon(Fm.malla(T, aMuslo(cu, zp), { seg: 14 }), "piel", "pierna_" + s);
          pon(Fm.esfera(T, cu.pierna * 0.74, [0.004, RODILLA, zp], { seg: [8, 6] }), "piel", "espinilla_" + s);
          pon(Fm.malla(T, aEspinilla(cu, zp), { seg: 14 }), "piel", "espinilla_" + s);
        }
        // ---- EL VESTUARIO ----
        let calzado = false;
        for (const p of R.prendas || []) { const f = PRENDAS[p.tipo]; if (!f) throw new Error("figura: prenda desconocida «" + p.tipo + "»"); if (p.tipo === "calzado") calzado = true; f(p, { ctx, T, Fm, TL, C, cu, pon, tela }); }
        if (!calzado) PRENDAS.calzado({ estilo: "descalzo" }, { ctx, T, Fm, TL, C, cu, pon, tela });
        if (R.extra) R.extra(ctx, pon, C, { T, Fm, TL, cu, tela });
        return out;
      },
      pose(t, i, ctx, est) {
        const G = P().pose(t, i, ctx, est);
        const c = G.cuerpo; c[6] = (c[6] === undefined || c[6] === null ? 1 : c[6]) * esc; c[3] = (c[3] || 0) * esc; c[4] = (c[4] || 0) * esc; c[5] = (c[5] || 0) * esc;
        if (cu.cabeza !== 1) G.cabeza[6] = (G.cabeza[6] === undefined || G.cabeza[6] === null ? 1 : G.cabeza[6]) * cu.cabeza;
        for (const g of R.siempre || []) if (G[g]) G[g][6] = 1;
        for (const g of Object.keys(R.grupos || {})) if (!G[g]) G[g] = [0, 0, 0, 0, 0, 0, 1];
        if (R.anima) R.anima(G, t, i, ctx, est);
        return G;
      },
    };
  }
  // ---- EL PELO (en el grupo de la cabeza) ----
  function pelo(ctx, p, pon, C, Fm, T, hx, hy) {
    const col = C(p.color || "negro"), est = p.estilo || "corto";
    if (est === "calvo") return;
    // el casquete: sigue el cráneo y lo que queda bajo la línea del pelo se mete en la cabeza. `frente` y `nuca`: dónde
    // empieza y dónde acaba (m sobre el centro de la cabeza)
    const casquete = (frente, nuca, mas = 0) => Fm.esfera(T, [0.112 + mas, 0.132 + mas, 0.1 + mas], [hx - 0.004, hy + 0.004, 0], { seg: [20, 14], deforma: (q) => {
      const linea = nuca + (frente - nuca) * Math.max(0, Math.min(1, (q[0] + 0.112) / 0.224));
      return q[1] < linea ? [q[0] * 0.94, linea - 0.004, q[2] * 0.94] : q; } });
    if (est === "corto" || est === "rapado") { pon(casquete(est === "rapado" ? 0.07 : 0.058, -0.06, est === "rapado" ? -0.004 : 0), col, "cabeza");
      // el copete peinado a un lado y el volumen de arriba
      if (est === "corto") { pon(Fm.esfera(T, [0.07, 0.03, 0.088], [hx + 0.018, hy + 0.112, 0.006], { seg: [12, 8], gira: 0.16 }), col, "cabeza");
        pon(Fm.esfera(T, [0.04, 0.022, 0.05], [hx + 0.07, hy + 0.088, 0.03], { seg: [10, 6], gira: -0.35 }), col, "cabeza"); }
      return; }
    pon(casquete(0.06, -0.085, 0.002), col, "cabeza");
    if (est !== "recogido") for (const sg of [1, -1]) pon(Fm.esfera(T, [0.085, 0.034, 0.052], [hx - 0.004, hy + 0.092, sg * 0.046], { seg: [12, 8] }), col, "cabeza");   // el pelo partido al medio, con volumen
    if (est === "recogido") return;                        // el pelo va dentro del tocado
    if (est === "largo" || est === "suelto") {
      // la melena: un paño que baja por la nuca hasta los omóplatos
      pon(Fm.malla(T, [[1.63, 0.098, 0.1, hx - 0.01], [1.5, 0.1, 0.095, hx - 0.02], [1.42, 0.115, 0.1, -0.02], [1.3, 0.13, 0.115, -0.015], [1.2, 0.12, 0.12, -0.01]],
        { seg: 12, arco: [0.74, 1.26], doble: true, onda: (u, v) => 1 + 0.02 * Math.sin(u * 60) * v }), col, "cabeza");
      return;
    }
    if (est === "mono") { pon(Fm.esfera(T, [0.05, 0.045, 0.055], [hx - 0.115, hy - 0.035, 0], { seg: [10, 8] }), col, "cabeza"); return; }
    if (est === "cola") { pon(Fm.malla(T, [[1.66, 0.03, 0.03, hx - 0.11], [1.6, 0.036, 0.04, hx - 0.15], [1.45, 0.03, 0.034, hx - 0.17], [1.32, 0.012, 0.014, hx - 0.16]], { seg: 8, tapa0: true, tapa1: true }), col, "cabeza");
      pon(Fm.esfera(T, 0.022, [hx - 0.105, hy + 0.045, 0], { seg: [6, 5] }), C(p.cinta || "rojo"), "cabeza"); return; }
    // las trenzas: una por la espalda o dos por delante de los hombros, de nudos que se angostan, con su cinta al final
    const trenza = (x0, z, x1, y1) => { const n = 9;
      for (let k = 0; k < n; k++) { const u = k / (n - 1), r = 0.03 - 0.012 * u;
        pon(Fm.esfera(T, [r, r * 1.25, r], [x0 + (x1 - x0) * u, 1.5 - (1.5 - y1) * u, z * (1 - 0.1 * u)], { seg: [7, 5] }), k >= n - 2 && p.cinta ? C(p.cinta) : col, "cabeza"); } };
    if (est === "trenza") trenza(hx - 0.105, 0, -0.14, 1.12);
    if (est === "trenzas") { trenza(hx - 0.06, 0.1, 0.075, 1.16); trenza(hx - 0.06, -0.1, 0.075, 1.16); }
  }
  // ---- LAS PRENDAS: cada una (p, K) → partes; K = {T, Fm, TL, C, cu, pon, tela} ----
  const PRENDAS = {
    // camisa / playera / blusa: `manga` corta | larga | sin · `largo`: la altura del ruedo (por fuera 0.8; fajada 0.93) ·
    // `cuello`: camisa | redondo | ninguno · `botones`, `bolsa` · `holgura`
    camisa(p, K) {
      const { T, Fm, C, cu, pon, tela } = K, h = p.holgura === undefined ? 0.011 : p.holgura, y0 = p.largo === undefined ? 0.82 : p.largo, col = p.color || "tinte";
      const A = aTorso(cu, h), cuerpo = entre(A, y0, 1.452);
      // una prenda larga (una bata, una túnica) abre bajo la cadera para que los muslos no la atraviesen
      if (y0 < 0.8) { const f0 = (cu.fondo + h + 0.034), ab = (y) => (0.86 - y) * 0.06; cuerpo.shift();
        cuerpo.unshift([y0, cu.cadera + h + 0.044 + ab(y0), [f0 + ab(y0), f0 + 0.01 + ab(y0)]], [0.74, cu.cadera + h + 0.044, [f0, f0 + 0.01]]); }
      const rd = y0 >= 0.9 ? -0.008 : 0.004;                 // fajada: el ruedo se mete bajo el pantalón o la falda
      cuerpo[0][1] += rd; if (Array.isArray(cuerpo[0][2])) cuerpo[0][2] = cuerpo[0][2].map((r) => r + rd);
      tela(p, cuerpo, "torso", { seg: 18 });
      const manga = p.manga || "corta";
      for (const [s, sg] of LADOS) {
        const z = sg * HZ;
        if (manga === "sin") continue;
        const hm = h + 0.003, yM = manga === "corta" ? 1.2 : manga === "codo" ? CODO + 0.03 : CODO - 0.01;
        tela(Object.assign({}, p, { motivo: p.motivo_manga || p.motivo }), entre(aBrazo(cu, z, hm), yM, 1.443), "brazo_" + s, { tapa1: true });
        if (manga === "larga") tela(Object.assign({}, p, { motivo: p.motivo_manga || p.motivo }), entre(aAnte(cu, z, hm), MUNECA + 0.03, CODO + 0.012), "antebrazo_" + s);
        if (!p.motivo) { const yR = manga === "corta" ? yM : MUNECA + 0.03, A2 = manga === "corta" ? aBrazo(cu, z, hm + 0.004) : aAnte(cu, z, hm + 0.004);   // el ribete de la manga
          pon(Fm.malla(T, entre(A2, yR, yR + 0.022), { seg: 12, lineal: true }), col, (manga === "corta" ? "brazo_" : "antebrazo_") + s, { k: 0.86 }); }
        if (manga === "larga") pon(Fm.esfera(T, cu.brazo * 0.86 + hm, [0, CODO, z], { seg: [8, 6] }), p.motivo ? p.color_manga || p.fondo || "blanco" : col, "antebrazo_" + s);
      }
      const cc = p.cuello || "camisa", ccol = p.color_cuello || (p.motivo ? p.fondo || "blanco" : col);
      if (cc === "camisa") {
        pon(Fm.malla(T, [[1.44, 0.068, [0.066, 0.07]], [1.487, 0.06, [0.06, 0.063]]], { seg: 16, lineal: true, arco: [0.535, 1.465], doble: true }), ccol, "torso");
        pon(Fm.malla(T, [[1.438, 0.092, [0.092, 0.086]], [1.468, 0.076, [0.078, 0.076]], [1.489, 0.063, [0.063, 0.066]]], { seg: 16, arco: [0.56, 1.44], doble: true }), ccol, "torso");
      } else if (cc === "redondo") pon(new T.TorusGeometry(0.066, 0.009, 6, 16).rotateX(Math.PI / 2).translate(0.004, 1.452, 0), ccol, "torso", { suave: true });
      if (p.botones) {
        const col2 = C(p.color_botones || "blanco");
        pon(Fm.malla(T, entre(aTorso(cu, h + 0.003), Math.max(y0, 0.84), 1.4), { seg: 3, arco: [0.488, 0.512] }), p.motivo ? p.fondo || "blanco" : col, "torso");
        for (let k = 0; k < 5; k++) { const y = 1.36 - 0.1 * k; if (y < y0 + 0.03) break; const a = entre(aTorso(cu, h + 0.006), y, y + 0.001)[0]; pon(Fm.esfera(T, 0.007, [(Array.isArray(a[2]) ? a[2][0] : a[2]), y, 0], { seg: [6, 4] }), col2, "torso"); }
      }
      if (p.bolsa) pon(Fm.malla(T, entre(aTorso(cu, h + 0.004), 1.235, 1.3), { seg: 4, arco: [0.58, 0.665] }), p.motivo ? p.fondo || "blanco" : col, "torso");
    },
    // pantalon: `largo` largo | corto | pescador · `ancho`: cuánto abre abajo · `motivo` (las rayas de un pantalón tejido)
    pantalon(p, K) {
      const { T, Fm, cu, pon, tela } = K, h = p.holgura === undefined ? 0.013 : p.holgura, col = p.color || "tinte2", largo = p.largo || "largo", ab = p.ancho === undefined ? 0.024 : p.ancho;
      const q = Object.assign({ color: col }, p);
      const pel = aPelvis(cu, h); pel.push([p.talle || 0.955, cu.cintura + 0.012 + h * 0.5, [cu.fondo - 0.01 + cu.panza + h, cu.fondo - 0.008 + h]]);
      tela(q, pel, "cuerpo", { tapa0: true });
      if (!p.motivo && p.bolsas !== false) {                   // la pretina y las dos bolsas de atrás
        pon(Fm.malla(T, [[(p.talle || 0.955) - 0.03, cu.cintura + 0.016 + h * 0.5, [cu.fondo - 0.006 + cu.panza + h, cu.fondo - 0.004 + h]], [(p.talle || 0.955) + 0.004, cu.cintura + 0.015 + h * 0.5, [cu.fondo - 0.008 + cu.panza + h, cu.fondo - 0.006 + h]]], { seg: 18, lineal: true }), col, "cuerpo", { k: 0.88 });
        for (const a of [[0.045, 0.2], [0.8, 0.955]]) pon(Fm.malla(T, entre(aPelvis(cu, h + 0.005), 0.79, 0.87), { seg: 5, arco: a, doble: true }), col, "cuerpo", { k: 0.84 });
      }
      for (const [s, sg] of LADOS) {
        const z = sg * PZ, m = aMuslo(cu, z, h + 0.004), e = aEspinilla(cu, z, h + 0.004), yF = largo === "corto" ? 0.52 : RODILLA - 0.01;
        tela(q, entre(m, yF, 0.9), "pierna_" + s);
        if (largo === "corto") continue;
        pon(Fm.esfera(T, cu.pierna * 0.74 + h + 0.004, [0.004, RODILLA, z], { seg: [8, 6] }), p.motivo ? p.fondo || col : col, "espinilla_" + s);
        const yB = largo === "pescador" ? 0.26 : 0.075, pierna = entre(e, yB, RODILLA + 0.012);
        if (largo === "largo") { pierna[0][1] = cu.pierna * 0.62 + ab; pierna[0][2] = [cu.pierna * 0.66 + ab, cu.pierna * 0.62 + ab]; if (pierna[1]) { pierna[1][1] = Math.max(pierna[1][1], cu.pierna * 0.6 + ab); } }
        tela(q, pierna, "espinilla_" + s);
        if (largo === "largo" && !p.motivo) pon(Fm.malla(T, [[yB, pierna[0][1] + 0.004, pierna[0][2].map((r) => r + 0.004), 0, z], [yB + 0.03, pierna[0][1] + 0.004, pierna[0][2].map((r) => r + 0.004), 0, z]], { seg: 14, lineal: true }), col, "espinilla_" + s, { k: 0.86 });   // el ruedo
      }
    },
    // falda / corte: del talle al ruedo (`largo`: la altura del ruedo sobre el suelo), con `vuelo` (cuánto abre) y
    // `pliegues`. Sigue a las piernas: el talle va en el cuerpo y cada mitad baja con su muslo y su pantorrilla
    falda(p, K) {
      const { cu, tela } = K, col = p.color || "tinte2", q = Object.assign({ color: col }, p), yR = p.largo === undefined ? 0.2 : p.largo, vuelo = p.vuelo === undefined ? 0.02 : p.vuelo, talle = p.talle || 0.97;
      const rc = cu.cadera + 0.016, onda = p.pliegues ? (u, v) => 1 + 0.035 * Math.sin(u * 6.283 * p.pliegues) * (1 - v) : undefined;
      tela(q, [[0.8, rc + 0.004, [cu.fondo + 0.022, cu.fondo + 0.028]], [0.86, rc, [cu.fondo + 0.016 + cu.panza * 0.4, cu.fondo + 0.024]], [0.92, rc - 0.008, [cu.fondo + 0.01 + cu.panza * 0.6, cu.fondo + 0.014]],
        [talle, cu.cintura + 0.014, [cu.fondo - 0.004 + cu.panza, cu.fondo - 0.002]]], "cuerpo");
      for (const [s, sg] of LADOS) {
        const z = sg * PZ * 0.62, rz = rc * 0.66, k = (y) => 1 + vuelo * (0.9 - y) / 0.3;
        const anillo = (y) => [y, rz * k(y), [(cu.fondo + 0.022) * k(y), (cu.fondo + 0.028) * k(y)], 0, z];
        tela(q, [anillo(Math.max(RODILLA - 0.012, yR)), anillo(0.64), anillo(0.8), anillo(0.9)], "pierna_" + s, { onda });
        if (yR < RODILLA - 0.02) tela(q, [anillo(yR), anillo((yR + RODILLA) / 2), anillo(RODILLA + 0.012)], "espinilla_" + s, { onda });
      }
    },
    // huipil: la blusa tejida de una pieza, ancha de hombros (cae sobre el brazo), por fuera (`suelto`) o fajada (`largo`)
    huipil(p, K) {
      const { T, cu, pon, tela } = K, h = p.holgura === undefined ? 0.016 : p.holgura, y0 = p.largo === undefined ? 0.9 : p.largo, ancho = p.ancho === undefined ? 0.045 : p.ancho;
      // `suelto` (m): un huipil por fuera, que cae suelto y abre hacia el ruedo
      const A = aTorso(cu, h).map((a) => { const r = a.slice(); if (r[0] > 1.2 && r[0] < 1.41) r[1] += ancho * (r[0] > 1.3 ? 1 : 0.5);
        if (p.suelto && r[0] < 1.2) { const k = p.suelto * Math.min(1, (1.2 - r[0]) / 0.3); r[1] += k; r[2] = (Array.isArray(r[2]) ? r[2] : [r[2], r[2]]).map((x) => x + k * 0.8); }
        return r; });
      const q = Object.assign({ color: "blanco" }, p);
      tela(q, entre(A, y0, 1.452), "torso");
      for (const [s, sg] of LADOS) { const z = sg * HZ;
        tela(Object.assign({}, q, { motivo: p.motivo_manga || p.motivo }), [[p.manga === undefined ? 1.2 : p.manga, cu.brazo + 0.03, cu.brazo + 0.028, 0, z], [1.3, cu.brazo + 0.03, cu.brazo + 0.03, 0, z], [1.405, cu.brazo + 0.03, cu.brazo + 0.032, 0, z * 0.97], [1.44, cu.brazo * 0.6, cu.brazo * 0.8, 0, z * 0.9]], "brazo_" + s); }
      if (p.cuello !== false) pon(new T.TorusGeometry(0.068, 0.0085, 6, 18).rotateX(Math.PI / 2).translate(0.004, 1.455, 0), p.color_cuello || "rojo", "torso", { suave: true });
    },
    // faja: la banda tejida de la cintura (`ancho` m), con su motivo
    faja(p, K) { const { cu, tela } = K, a = p.ancho || 0.07, y = p.y || 0.94, h = p.holgura || 0.026;
      const r = (yy) => { const q = entre(aTorso(cu, h), yy, yy + 0.001)[0]; return [yy, q[1], q[2]]; };
      tela(Object.assign({ color: "rojo" }, p), [r(y), r(y + a / 2), r(y + a)], p.grupo || "cuerpo", { lineal: true }); },
    cinturon(p, K) { const { T, Fm, cu, pon } = K, y = p.y || 0.945, h = 0.016;
      pon(Fm.malla(T, [[y - 0.018, cu.cintura + 0.02 + h, [cu.fondo + cu.panza + h, cu.fondo + h]], [y + 0.018, cu.cintura + 0.017 + h, [cu.fondo + cu.panza + h - 0.002, cu.fondo + h - 0.002]]], { seg: 18, lineal: true }), p.color || "cuero_oscuro", "cuerpo");
      pon(Fm.caja(T, [0.008, 0.04, 0.05], [cu.fondo + cu.panza + h + 0.002, y, 0]), p.hebilla || "plata", "cuerpo"); },
    // delantal (gabacha): el peto al pecho (`peto`), el paño hasta `largo`, la cinta y una bolsa. El paño sigue a las
    // piernas como la falda (`vuelo`: el de la falda que lleva debajo): al caminar no lo atraviesan
    delantal(p, K) {
      const { T, Fm, cu, pon, tela } = K, h = 0.03, yR = p.largo === undefined ? 0.42 : p.largo, q = Object.assign({ color: "celeste" }, p), rc = cu.cadera + 0.016, vuelo = p.vuelo === undefined ? 0.02 : p.vuelo;
      tela(q, [[0.86, rc + h * 0.5, [cu.fondo + 0.02 + cu.panza * 0.4 + h * 0.6, 0.1]], [0.92, rc + h * 0.45, [cu.fondo + 0.012 + cu.panza * 0.6 + h * 0.6, 0.1]], [0.975, cu.cintura + 0.02 + h * 0.3, [cu.fondo + cu.panza + h * 0.4, 0.1]]],
        "cuerpo", { arco: [0.3, 0.7], doble: true });
      for (const [s, sg] of LADOS) {
        const z = sg * PZ * 0.62, rz = rc * 0.66, k = (y) => 1 + vuelo * (0.9 - y) / 0.3;
        const anillo = (y) => [y, rz * k(y) + 0.012, [(cu.fondo + 0.022) * k(y) + 0.014, 0.1], 0, z];
        const arco = sg > 0 ? [0.22, 0.66] : [0.34, 0.78];
        tela(q, [anillo(Math.max(RODILLA - 0.012, yR)), anillo(0.64), anillo(0.8), anillo(0.88)], "pierna_" + s, { arco, doble: true });
        if (yR < RODILLA - 0.02) tela(q, [anillo(yR), anillo((yR + RODILLA) / 2), anillo(RODILLA + 0.012)], "espinilla_" + s, { arco, doble: true });
        if (p.vuelito !== false) { const g = yR < RODILLA - 0.02 ? "espinilla_" + s : "pierna_" + s, a0 = anillo(yR), a1 = anillo(yR - 0.04);   // el vuelito del ruedo
          a1[1] += 0.014; a1[2] = [a1[2][0] + 0.016, 0.1];
          pon(Fm.malla(T, [a1, a0], { seg: 26, arco, doble: true, lineal: true, onda: (u, v) => 1 + 0.035 * Math.sin(u * 6.283 * 34) * (1 - v) }), p.color_cinta || "blanco", g); }
      }
      if (p.peto !== false) tela(q, entre(aTorso(cu, h * 0.75), 0.97, 1.31), "torso", { arco: [0.39, 0.61], doble: true });
      pon(Fm.malla(T, [[0.955, cu.cintura + 0.03, [cu.fondo + cu.panza + 0.026, cu.fondo + 0.02]], [0.985, cu.cintura + 0.028, [cu.fondo + cu.panza + 0.024, cu.fondo + 0.018]]], { seg: 18, lineal: true }), p.color_cinta || p.color || "celeste", "cuerpo");
      if (p.bolsa !== false) pon(Fm.malla(T, [[0.66, rc * 0.66 + 0.02, [cu.fondo + 0.046, 0.1], 0, PZ * 0.62], [0.78, rc * 0.66 + 0.02, [cu.fondo + 0.044, 0.1], 0, PZ * 0.62]], { seg: 5, arco: [0.4, 0.56], doble: true, lineal: true }), p.color_bolsa || p.color_cinta || "blanco", "pierna_d");
      if (p.peto !== false) for (const sg of [1, -1]) pon(Fm.caja(T, [0.012, 0.2, 0.022], [cu.fondo * 0.62, 1.385, sg * 0.085], 0.5), p.color_cinta || p.color || "celeste", "torso");
    },
    // calzado: zapatos | tenis | botas | sandalias | caites | descalzo
    calzado(p, K) {
      const { T, Fm, C, cu, pon } = K, est = p.estilo || "zapatos";
      for (const [s, sg] of LADOS) {
        const z = sg * PZ, g = "espinilla_" + s;
        // el pie y el zapato: una malla de abajo arriba con la punta al frente y el talón atrás (rx = [frente, atrás])
        const horma = (y0, k, alto) => [[y0, 0.043 * k, [0.142 * k, 0.07 * k], 0.03, z], [y0 + alto * 0.35, 0.046 * k, [0.148 * k, 0.074 * k], 0.03, z], [y0 + alto * 0.62, 0.043 * k, [0.13 * k, 0.07 * k], 0.03, z],
          [y0 + alto * 0.86, 0.04 * k, [0.075 * k, 0.064 * k], 0.02, z], [y0 + alto * 1.15, 0.038 * k, [0.045 * k, 0.05 * k], 0.006, z]];
        const suela = (alto, k, col) => pon(Fm.malla(T, [[0, 0.046 * k, [0.15 * k, 0.076 * k], 0.03, z], [alto, 0.046 * k, [0.15 * k, 0.076 * k], 0.03, z]], { seg: 14, lineal: true, tapa0: true, tapa1: true }), col, g);
        if (est === "descalzo" || est === "sandalias" || est === "caites") {
          const y0 = est === "descalzo" ? 0 : 0.016;
          pon(Fm.malla(T, horma(y0, 0.9, 0.062), { seg: 14, tapa0: true }), "piel", g);
          for (let k = 0; k < 5; k++) { const zk = (k - 2) * 0.0165 * -sg, gordo = k === 0 ? 1.35 : 1 - 0.07 * k;   // los dedos: el gordo por dentro
            pon(Fm.esfera(T, [0.016 * gordo, 0.0095 * gordo, 0.0088 * gordo], [0.155 - 0.007 * k, y0 + 0.011, z + zk + sg * 0.003], { seg: [6, 5] }), "piel", g); }
          if (est !== "descalzo") {
            const cuero = C(p.color || (est === "caites" ? "cuero" : "cuero_oscuro"));
            suela(0.016, 0.95, est === "caites" ? C("hule") : cuero.clone().multiplyScalar(0.7));
            pon(Fm.caja(T, [0.022, 0.014, 0.092], [0.115, 0.05, z]), cuero, g);
            pon(Fm.caja(T, [0.022, 0.014, 0.092], [0.06, 0.066, z]), cuero, g);
            if (est === "caites") pon(new T.TorusGeometry(0.044, 0.008, 5, 12).rotateX(Math.PI / 2).translate(-0.002, 0.09, z), cuero, g, { suave: true });
          }
          continue;
        }
        const col = C(p.color || (est === "tenis" ? "blanco" : "cuero_oscuro"));
        suela(0.02, 1, est === "tenis" ? C("blanco") : col.clone().multiplyScalar(0.55));
        pon(Fm.malla(T, horma(0.018, 0.97, est === "botas" ? 0.095 : 0.082), { seg: 14 }), col, g);
        if (est !== "botas") for (let k = 0; k < 3; k++) pon(Fm.caja(T, [0.01, 0.005, 0.046 - 0.004 * k], [0.068 + 0.024 * k, 0.094 - 0.014 * k, z], -0.5), est === "tenis" ? C("gris") : col.clone().lerp(new T.Color(1, 1, 1), 0.35), g);   // los cordones
        if (est === "botas") pon(Fm.malla(T, [[0.06, cu.pierna * 0.56, cu.pierna * 0.6, 0, z], [0.3, cu.pierna * 0.7, [cu.pierna * 0.64, cu.pierna * 0.82], 0, z]], { seg: 12, lineal: true }), col, g);
        if (est === "tenis") pon(Fm.malla(T, [[0.03, 0.047, [0.15, 0.076], 0.03, z], [0.045, 0.046, [0.148, 0.075], 0.03, z]], { seg: 14, lineal: true }), C(p.color2 || "gris"), g);
      }
    },
    // sombrero: `ala` y `copa` (m), `alto`; `cinta` (su color), `caida` (el ala baja). En el grupo `sombrero` de persona:
    // la receta lo deja puesto con `siempre: ["sombrero"]`
    sombrero(p, K) {
      const { T, Fm, pon } = K, ala = p.ala || 0.3, copa = p.copa || 0.105, alto = p.alto || 0.115, y = 1.685 + (p.y || 0), col = p.color || "paja", cd = p.caida || 0.012;
      pon(Fm.malla(T, [[y - cd - 0.004, copa * 0.9, copa * 1.05], [y - cd, ala, ala * 1.04], [y - cd + 0.008, ala, ala * 1.04], [y + 0.012, copa + 0.012, copa * 1.12 + 0.012], [y + alto * 0.6, copa, copa * 1.1], [y + alto, copa * 0.86, copa * 0.96], [y + alto + 0.006, copa * 0.4, copa * 0.5]],
        { seg: 22, lineal: true, tapa1: true, tapa0: true }), col, "sombrero");
      if (p.cinta) pon(Fm.malla(T, [[y + 0.014, copa + 0.016, copa * 1.12 + 0.016], [y + 0.014 + (p.cinta_ancho || 0.03), copa + 0.012, copa * 1.1 + 0.012]], { seg: 22, lineal: true }), p.cinta, "sombrero");
    },
    // morral: la bolsa tejida al costado (`lado`: 1 a su derecha), colgada en bandolera del hombro contrario
    morral(p, K) {
      const { T, Fm, cu, pon, tela } = K, sg = p.lado === 1 ? 1 : -1, z = sg * (cu.cadera + 0.045), q = Object.assign({ color: "crudo" }, p);
      tela(q, [{ c: [-0.1, 0.78, z], rz: 0.022, rx: 0.1 }, { c: [0, 0.78, z], rz: 0.03, rx: 0.115 }, { c: [0.1, 0.78, z], rz: 0.022, rx: 0.1 }], "torso", { sub: 4, tapa0: true, tapa1: true, frente: [0, 1, 0] });
      pon(new T.TorusGeometry(0.3, 0.011, 5, 28).scale(0.5, 1, 0.82).rotateX(sg * 0.62).translate(0.004, 1.14, sg * -0.01), p.color_correa || p.color || "crudo", "torso", { suave: true });
    },
    // mochila (m849): a la espalda, con sus dos correas por los hombros y la cinta de la cintura. `tamano`: grande (de viaje,
    // de la cintura a encima de la cabeza) | mediana · `colchoneta`: el color de la colchoneta enrollada encima (false: sin
    // ella) · `color` (tinte2 por defecto: un color por instancia) · `grupo`: dónde va (un grupo propio de la receta, colgado
    // del torso, para que una pose la apague; por defecto el torso)
    mochila(p, K) {
      const { T, Fm, cu, pon } = K, g = p.grupo || "torso", gr = p.tamano !== "mediana", col = p.color || "tinte2", cc = p.color_correa || "negro";
      const x0 = -(cu.fondo + 0.012 + (gr ? 0.15 : 0.11)), rf = gr ? 0.15 : 0.105, rz = gr ? 0.19 : 0.16, y0 = gr ? 0.84 : 1.0, y1 = gr ? 1.56 : 1.44;
      // el cuerpo: un tubo de sección redondeada, más ancho abajo
      pon(Fm.malla(T, [[y0, rz * 0.86, [rf * 0.8, rf * 0.8], x0], [y0 + 0.05, rz, [rf, rf], x0], [y0 + (y1 - y0) * 0.55, rz * 1.02, [rf * 1.04, rf], x0], [y1 - 0.06, rz * 0.94, [rf * 0.95, rf * 0.9], x0], [y1, rz * 0.7, [rf * 0.66, rf * 0.6], x0]],
        { seg: 16, tapa0: true, tapa1: true }), col, g);
      // la tapa, la bolsa de afuera y las bolsas de los lados
      pon(Fm.esfera(T, [rf * 1.02, 0.05, rz * 0.98], [x0 - 0.01, y1 - 0.03, 0], { seg: [14, 6] }), col, g, { k: 0.85 });
      pon(Fm.malla(T, [[y0 + 0.08, rz * 0.62, [0.05, 0.02], x0 - rf - 0.01], [y0 + 0.08 + (y1 - y0) * 0.36, rz * 0.62, [0.05, 0.02], x0 - rf - 0.01]], { seg: 12, tapa0: true, tapa1: true, lineal: true }), col, g, { k: 0.88 });
      if (gr) for (const sg of [1, -1]) pon(Fm.malla(T, [[y0 + 0.04, 0.035, [0.08, 0.08], x0, sg * (rz + 0.02)], [y0 + 0.24, 0.035, [0.08, 0.08], x0, sg * (rz + 0.02)]], { seg: 10, tapa0: true, tapa1: true, lineal: true }), col, g, { k: 0.9 });
      // las cintas que la abrazan
      for (const f of gr ? [0.3, 0.62] : [0.5]) { const y = y0 + (y1 - y0) * f; pon(Fm.malla(T, [[y - 0.012, rz * 1.03 + 0.006, [rf * 1.04 + 0.006, rf + 0.006], x0], [y + 0.012, rz * 1.03 + 0.006, [rf * 1.04 + 0.006, rf + 0.006], x0]], { seg: 16, lineal: true }), cc, g); }
      // la colchoneta enrollada encima, atravesada, con sus dos amarres
      if (gr && p.colchoneta !== false) {
        const yc = y1 + 0.06, xc = x0 - 0.01, rc = 0.075, lz = 0.25;
        pon(new T.CylinderGeometry(rc, rc, 2 * lz, 16).rotateX(Math.PI / 2).translate(xc, yc, 0), p.colchoneta || "verde_oscuro", g, { suave: true });
        for (const sg of [1, -1]) pon(new T.CylinderGeometry(rc + 0.004, rc + 0.004, 0.02, 16).rotateX(Math.PI / 2).translate(xc, yc, sg * lz * 0.6), cc, g, { suave: true });
      }
      // las correas: del alto de la mochila por encima del hombro, bajan por el pecho hasta la cintura
      const fr = cu.fondo + cu.busto + 0.022;
      for (const sg of [1, -1]) {
        const z = sg * 0.115;
        pon(Fm.malla(T, [{ c: [x0 + rf * 0.7, 1.39, z], rz: 0.015, rx: 0.015 }, { c: [-0.075, 1.44, z], rz: 0.015, rx: 0.015 }, { c: [0.02, 1.452, z * 1.04], rz: 0.015, rx: 0.015 },
          { c: [0.085, 1.405, z * 1.08], rz: 0.015, rx: 0.015 }, { c: [fr, 1.28, z * 1.12], rz: 0.015, rx: 0.015 }, { c: [fr - 0.004, 1.15, z * 1.18], rz: 0.014, rx: 0.014 }, { c: [cu.fondo + cu.panza + 0.01, 1.0, z * 1.35], rz: 0.013, rx: 0.013 }],
          { seg: 8 }), cc, g);
      }
      // la cinta de la cintura
      if (gr) pon(Fm.caja(T, [0.012, 0.032, 0.05], [cu.fondo + cu.panza + 0.03, 0.967, 0]), "gris", g);   // su hebilla
    },
    // canasto: sobre la cabeza, con lo que lleva (`carga`: colores de la paleta) sobre su rodete
    canasto(p, K) {
      const { T, Fm, C, pon } = K, y = 1.752 + (p.y || 0), r = p.radio || 0.21, col = p.color || "mimbre";
      pon(new T.TorusGeometry(0.075, 0.024, 6, 14).rotateX(Math.PI / 2).translate(0.006, y - 0.012, 0), p.rodete || "crudo", "cabeza", { suave: true });
      K.tela({ celda: 0.012, motivo: (C2, TL2) => { const a = C2(col), b = C2(col).multiplyScalar(0.72); return (u, v, q) => ((Math.floor(u * 44) + Math.floor(q[1] / 0.014)) % 2 ? a : b); } },
        [[y, r * 0.55, r * 0.55, 0.006], [y + 0.015, r * 0.62, r * 0.62, 0.006], [y + 0.12, r, r, 0.006], [y + 0.135, r * 1.03, r * 1.03, 0.006], [y + 0.12, r * 0.93, r * 0.93, 0.006], [y + 0.05, r * 0.6, r * 0.6, 0.006]], "cabeza", { lineal: true, tapa0: true, tapa1: "dentro" });
      pon(new T.TorusGeometry(r * 1.03, 0.011, 6, 24).rotateX(Math.PI / 2).translate(0.006, y + 0.135, 0), col, "cabeza", { suave: true, k: 0.8 });
      const carga = p.carga || ["tomate", "aguacate", "maiz", "banano"];
      for (let k = 0; k < 11; k++) { const a = k * 2.4, rr = (k < 7 ? 0.62 : 0.26) * r;
        pon(Fm.esfera(T, 0.046 + 0.008 * ((k * 7) % 3), [0.006 + Math.cos(a) * rr, y + 0.125 + (k < 7 ? 0 : 0.045), Math.sin(a) * rr], { seg: [8, 6] }), C(carga[k % carga.length]), "cabeza"); }
    },
    // gorra (visera al frente) y casco (de obra, con su ala corta): sobre el pelo, en la cabeza
    gorra(p, K) { const { T, Fm, pon } = K, hx = 0.012, hy = 1.612, col = p.color || "azul_marino";
      pon(Fm.esfera(T, [0.117, 0.082, 0.105], [hx - 0.006, hy + 0.062, 0], { seg: [16, 10], deforma: (q) => [q[0], Math.max(q[1], -0.004), q[2]] }), col, "cabeza");
      pon(Fm.esfera(T, [0.075, 0.009, 0.074], [hx + 0.118, hy + 0.062, 0], { seg: [12, 5], gira: -0.12 }), col, "cabeza", { k: 0.82 });
      pon(Fm.esfera(T, 0.011, [hx - 0.006, hy + 0.146, 0], { seg: [6, 4] }), col, "cabeza", { k: 0.82 }); },
    casco(p, K) { const { T, Fm, pon } = K, hx = 0.012, hy = 1.612, col = p.color || "amarillo";
      pon(Fm.esfera(T, [0.128, 0.094, 0.118], [hx - 0.004, hy + 0.066, 0], { seg: [16, 10], deforma: (q) => [q[0], Math.max(q[1], -0.006), q[2]] }), col, "cabeza");
      pon(Fm.malla(T, [[hy + 0.058, 0.118, [0.165, 0.128], hx], [hy + 0.068, 0.122, [0.17, 0.132], hx], [hy + 0.076, 0.112, [0.125, 0.12], hx]], { seg: 18, lineal: true }), col, "cabeza", { k: 0.9 });
      pon(Fm.esfera(T, [0.11, 0.012, 0.016], [hx - 0.004, hy + 0.158, 0], { seg: [10, 5] }), col, "cabeza", { k: 0.88 }); },
    // chaleco: sin mangas, abierto al frente, sobre la camisa; `bandas`: las cintas reflectivas de un chaleco de obra
    chaleco(p, K) { const { T, Fm, cu, pon } = K, h = 0.028, col = p.color || "naranja", A = aTorso(cu, h);
      pon(Fm.malla(T, entre(A, p.largo || 0.9, 1.435), { seg: 22, arco: [0.545, 1.455], doble: true }), col, "torso");
      if (p.bandas !== false) for (const y of [1.06, 1.2]) pon(Fm.malla(T, entre(aTorso(cu, h + 0.004), y, y + 0.045), { seg: 22, arco: [0.545, 1.455], doble: true, lineal: true }), p.bandas || "plata", "torso"); },
    corbata(p, K) { const { T, Fm, cu, pon } = K, col = p.color || "rojo_oscuro";
      pon(Fm.malla(T, entre(aTorso(cu, 0.019), 1.06, 1.43), { seg: 3, arco: [0.476, 0.524], doble: true }), col, "torso");
      pon(Fm.malla(T, entre(aTorso(cu, 0.021), 1.0, 1.08), { seg: 3, arco: [0.47, 0.53], doble: true }), col, "torso");
      pon(Fm.esfera(T, [0.014, 0.018, 0.02], [0.075, 1.428, 0], { seg: [6, 5] }), col, "torso", { k: 0.85 }); },
    lentes(p, K) { const { T, Fm, pon } = K, hx = 0.012, hy = 1.612, col = p.color || "negro";
      for (const sg of [1, -1]) { pon(new T.TorusGeometry(0.0175, 0.0024, 5, 14).rotateY(Math.PI / 2).translate(hx + 0.0965, hy + 0.018, sg * 0.036), col, "cabeza", { suave: true });
        pon(Fm.caja(T, [0.085, 0.004, 0.004], [hx + 0.052, hy + 0.022, sg * 0.062], 0.06), col, "cabeza"); }
      pon(Fm.caja(T, [0.004, 0.004, 0.038], [hx + 0.098, hy + 0.022, 0]), col, "cabeza"); },
    estetoscopio(p, K) { const { T, Fm, cu, pon } = K, col = p.color || "gris_oscuro";
      pon(new T.TorusGeometry(0.105, 0.0065, 5, 20).scale(0.72, 1, 1).rotateX(Math.PI / 2 - 0.5).translate(0.03, 1.39, 0), col, "torso", { suave: true });
      pon(Fm.esfera(T, [0.008, 0.02, 0.02], [cu.fondo + cu.busto + 0.03, 1.27, 0.01], { seg: [6, 5] }), "plata", "torso"); },
    // rebozo / perraje: el paño doblado sobre un hombro (`lado`) que cruza el pecho y la espalda, con sus flecos
    rebozo(p, K) {
      const { cu, tela } = K, sg = p.lado === -1 ? -1 : 1, h = 0.03, q = Object.assign({ color: "indigo" }, p);
      const A = aTorso(cu, h).map((a) => { const r = a.slice(); if (r[0] > 1.25 && r[0] < 1.41) r[1] += 0.03; return r; });
      // `chal`: sobre los dos hombros, abierto al frente; si no, cruzado sobre un hombro
      tela(q, entre(A, p.desde === undefined ? 1.12 : p.desde, 1.452), "torso", { arco: p.chal ? [0.545, 1.455] : sg > 0 ? [0.02, 0.6] : [0.4, 0.98], doble: true });
    },
    // cinta: la banda que ciñe la cabeza (o el pelo enrollado como corona, `corona`): un aro con su motivo
    cinta(p, K) {
      const { T, Fm, pon, tela } = K, y = 1.612 + (p.y === undefined ? 0.07 : p.y), r = p.radio || 0.108, a = p.ancho || 0.04;
      if (p.corona) { pon(new T.TorusGeometry(r, p.grosor || 0.03, 8, 22).rotateX(Math.PI / 2 + (p.inclina || 0)).rotateZ(p.inclina_z || -0.12).translate(0.004, y, 0), p.color_fondo || "negro", "cabeza", { suave: true });
        tela(Object.assign({ color: "rojo" }, p), [[y - a / 2, r + (p.grosor || 0.03) * 0.75, r + (p.grosor || 0.03) * 0.75, 0.004], [y + a / 2, r + (p.grosor || 0.03) * 0.75, r + (p.grosor || 0.03) * 0.75, 0.004]], "cabeza", { lineal: true });
      } else tela(Object.assign({ color: "rojo" }, p), [[y - a / 2, r, r * 1.1, 0.006], [y + a / 2, r * 0.98, r * 1.07, 0.006]], "cabeza", { lineal: true });
      for (const b of p.borlas || []) pon(Fm.esfera(T, b.r || 0.03, [b.x, y + (b.y || 0), b.z], { seg: [8, 6] }), b.color || "rojo", "cabeza");
    },
  };
  MAQ.FIGURA = { crear, PRENDAS, CUERPOS, PIELES, aTorso, aPelvis, aBrazo, aAnte, aMuslo, aEspinilla, entre,
    CADERA, RODILLA, HOMBRO, CUELLO, CODO, MUNECA, PZ, HZ };
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
