// Objeto «maya_gobernante» (ficha: maya_gobernante.json): un gobernante (ajaw) maya del periodo Clásico de las tierras
// bajas de Petén, con su atuendo ceremonial. Personaje de la biblioteca design/personajes/ (grupo maya_clasico):
// GENÉRICO, no el retrato de un rey concreto. Lo que lleva sale de su ficha verificada
// (design/personajes/trajes/maya_gobernante.json: estelas de Machaquilá y La Amelia, el Entierro 116 de Tikal, un vaso
// policromo): el tocado alto con una máscara al frente, su banda blanca de papel de corteza con diadema de jade y el
// penacho de plumas largas de quetzal, verdes, hacia arriba y atrás; las orejeras, discos grandes de jade con su cuenta
// tubular; el collar de cuentas esféricas grandes de jade sobre el pecho; el cinturón ancho con una mascarita de jade al
// centro y sus celtas ovaladas colgando; el taparrabo blanco y, encima, el paño de cadera de piel de jaguar; las
// muñequeras anchas de cuentas, las bandas bajo la rodilla y las ajorcas de jade; y las sandalias de talonera alta.
// NO se dibuja lo que quedó sin verificar o sin color documentado: la pintura corporal, el respaldo de plumas, la capa,
// el cetro y la barra ceremonial. Sin rostro de nadie; la piel, la de la instancia.
(function (MAQ) {
  const TAU = 2 * Math.PI;
  MAQ.OBJETOS.maya_gobernante = MAQ.FIGURA.crear({
    cuerpo: "hombre", pelvis: "blanco",
    pelo: { estilo: "recogido", color: "negro" },
    pieles: ["trigo", "canela", "morena", "tostada"],
    alto_extra: 0.95,
    prendas: [
      // el paño de cadera, de piel de jaguar, sobre el taparrabo blanco
      { tipo: "falda", largo: 0.66, vuelo: 0.03, talle: 0.95, celda: 0.007,
        motivo: (C, TL) => TL.rosetas(C("jaguar"), C("jaguar_mancha"), 0.07, 0.95, (u, v, p) => [u * 1.1, p[1]]) },
      { tipo: "faja", ancho: 0.085, y: 0.9, holgura: 0.034, color: "hueso", celda: 0.008,
        motivo: (C, TL) => TL.porAltura([[0.9, 0.912, () => C("jade_oscuro")], [0.973, 0.99, () => C("jade_oscuro")]], C("hueso")) },
      { tipo: "calzado", estilo: "caites", color: "cuero" },
    ],
    extra(ctx, pon, C, K) {
      const { T, Fm, cu, tela } = K, F = MAQ.FIGURA, jade = C("jade"), jadeO = C("jade_oscuro"), blanco = C("blanco");
      // el taparrabo: los dos paños blancos que cuelgan al frente y atrás
      const paño = (arco) => pon(Fm.malla(T, [[0.5, cu.cadera * 0.9 + 0.03, [cu.fondo + 0.062, cu.fondo + 0.07]], [0.7, cu.cadera + 0.03, [cu.fondo + 0.058, cu.fondo + 0.066]], [0.9, cu.cadera + 0.026, [cu.fondo + 0.05, cu.fondo + 0.052]]], { seg: 5, arco, doble: true }), blanco, "cuerpo");
      paño([0.455, 0.545]); paño([0.955, 1.045]);
      pon(Fm.malla(T, [[0.5, cu.cadera * 0.9 + 0.032, [cu.fondo + 0.064, 0.1]], [0.53, cu.cadera * 0.9 + 0.032, [cu.fondo + 0.064, 0.1]]], { seg: 5, arco: [0.455, 0.545], doble: true, lineal: true }), jadeO, "cuerpo");
      // el cinturón: la mascarita de jade al centro y tres celtas ovaladas que cuelgan de ella
      const xf = cu.fondo + 0.072;
      pon(Fm.esfera(T, [0.022, 0.05, 0.045], [xf, 0.945, 0], { seg: [10, 8] }), jade, "cuerpo");
      for (const z of [-0.04, 0, 0.04]) pon(Fm.esfera(T, [0.01, 0.045, 0.017], [xf, 0.855, z], { seg: [8, 6] }), z ? jadeO : jade, "cuerpo");
      // el collar: cuentas esféricas grandes de jade, de la nuca al pecho, apoyadas sobre el cuerpo, en dos vueltas
      const sobre = (y, z) => { const q = F.entre(F.aTorso(cu, 0), y, y + 0.001)[0], rz = q[1], zz = Math.max(-rz * 0.93, Math.min(rz * 0.93, z)); return [q[2], Math.sqrt(1 - (zz / rz) * (zz / rz)), zz]; };
      const vuelta = (n, ancho, yb, ya, r0, r1) => { for (let k = 0; k < n; k++) { const a = TAU * (k + 0.5) / n, baja = (1 - Math.cos(a)) / 2, y = ya - (ya - yb) * baja, z0 = Math.sin(a) * ancho;
        const [rr, kk, z] = sobre(y, z0), atras = Math.cos(a) > 0.25, r = r0 + (r1 - r0) * baja;
        pon(Fm.esfera(T, r, [(atras ? -rr[1] : rr[0]) * kk + (atras ? -1 : 1) * r * 0.55, y, z], { seg: [8, 6] }), k % 4 === 1 ? jadeO : jade, "torso"); } };
      vuelta(22, 0.125, 1.255, 1.432, 0.015, 0.026);
      vuelta(16, 0.09, 1.33, 1.44, 0.012, 0.018);
      // las orejeras: el disco acampanado de jade y la cuenta tubular que sale del centro
      for (const sg of [1, -1]) {
        pon(Fm.malla(T, [{ c: [0.004, 1.595, sg * 0.094], rz: 0.012, rx: 0.012 }, { c: [0.004, 1.595, sg * 0.102], rz: 0.034, rx: 0.034 }, { c: [0.004, 1.595, sg * 0.108], rz: 0.036, rx: 0.036 }],
          { seg: 12, lineal: true, lado: [1, 0, 0], frente: [0, 1, 0], tapa0: true, tapa1: true }), jade, "cabeza");
        pon(Fm.malla(T, [{ c: [0.004, 1.595, sg * 0.108], rz: 0.009, rx: 0.009 }, { c: [0.004, 1.595, sg * 0.15], rz: 0.008, rx: 0.008 }], { seg: 6, lineal: true, lado: [1, 0, 0], frente: [0, 1, 0], tapa0: true, tapa1: true }), jadeO, "cabeza");
      }
      // las muñequeras anchas de hileras de cuentas, las bandas bajo la rodilla y las ajorcas
      for (const [s, sg] of [["d", 1], ["i", -1]]) {
        const z = sg * F.HZ, zp = sg * F.PZ, hileras = (C2, TL2) => TL2.franjas([[2, C2("jade")], [1, C2("jade_oscuro")]], 0.024);
        tela({ celda: [0.02, 0.006], motivo: hileras }, [[F.MUNECA + 0.02, cu.brazo * 0.64 + 0.012, cu.brazo * 0.62 + 0.012, 0, z], [F.MUNECA + 0.1, cu.brazo * 0.76 + 0.012, cu.brazo * 0.76 + 0.012, 0, z]], "antebrazo_" + s, { lineal: true });
        tela({ celda: [0.02, 0.006], motivo: hileras }, [[0.385, cu.pierna * 0.7 + 0.01, [cu.pierna * 0.62 + 0.01, cu.pierna * 0.86 + 0.01], 0, zp], [0.435, cu.pierna * 0.72 + 0.01, [cu.pierna * 0.7 + 0.01, cu.pierna * 0.78 + 0.01], 0, zp]], "espinilla_" + s, { lineal: true });
        tela({ celda: [0.02, 0.006], motivo: hileras }, [[0.105, cu.pierna * 0.45 + 0.012, cu.pierna * 0.47 + 0.012, 0, zp], [0.17, cu.pierna * 0.48 + 0.012, [cu.pierna * 0.47 + 0.012, cu.pierna * 0.53 + 0.012], 0, zp]], "espinilla_" + s, { lineal: true });
        // la talonera alta de la sandalia
        pon(Fm.malla(T, [[0.016, 0.046, [0.1, 0.082], 0.03, zp], [0.12, 0.042, [0.1, 0.07], 0.02, zp]], { seg: 8, arco: [0.82, 1.18], doble: true, lineal: true }), "cuero", "espinilla_" + s);
      }
      // EL TOCADO: la banda blanca de papel de corteza con su diadema de jade, el armazón con la máscara al frente y sus
      // joyas, y el penacho
      const y0 = 1.655;
      pon(Fm.malla(T, [[y0, 0.106, 0.118, 0.008], [y0 + 0.055, 0.104, 0.116, 0.008]], { seg: 20, lineal: true }), blanco, "cabeza");
      for (let k = 0; k < 11; k++) { const a = -Math.PI / 2 + TAU * (0.25 + 0.5 * k / 10); pon(Fm.esfera(T, [0.008, 0.017, 0.015], [0.008 + Math.sin(a) * 0.121, y0 + 0.028, Math.cos(a) * 0.109], { seg: [6, 4] }), k % 2 ? jadeO : jade, "cabeza"); }
      pon(Fm.malla(T, [[y0 + 0.05, 0.102, 0.112, 0.004], [y0 + 0.1, 0.112, 0.118, 0], [y0 + 0.2, 0.118, 0.12, -0.012], [y0 + 0.235, 0.1, 0.104, -0.018], [y0 + 0.25, 0.04, 0.05, -0.02]], { seg: 18, tapa1: true }), "hueso", "cabeza");
      tela({ celda: [0.012, 0.008], motivo: (C2, TL2) => TL2.cuadros(C2("hueso"), C2("jade"), C2("jade_oscuro"), 14, 0.03, 0.5) },
        [[y0 + 0.185, 0.121, 0.124, -0.011], [y0 + 0.215, 0.113, 0.116, -0.015]], "cabeza", { lineal: true });
      // la máscara del frente: un rostro sin rasgos de nadie, con sus orejeras y su nariguera
      pon(Fm.esfera(T, [0.05, 0.068, 0.07], [0.105, y0 + 0.128, 0], { seg: [12, 9] }), jadeO, "cabeza");
      pon(Fm.esfera(T, [0.024, 0.03, 0.03], [0.15, y0 + 0.118, 0], { seg: [8, 6] }), jade, "cabeza");
      for (const sg of [1, -1]) { pon(Fm.esfera(T, [0.014, 0.026, 0.026], [0.092, y0 + 0.135, sg * 0.082], { seg: [8, 6] }), jade, "cabeza");
        pon(Fm.esfera(T, [0.008, 0.01, 0.014], [0.146, y0 + 0.15, sg * 0.03], { seg: [6, 4] }), C("concha"), "cabeza"); }
      // el penacho: plumas largas de quetzal (hasta ≈ 0.9 m) que suben y caen hacia atrás, en dos abanicos
      const verde = C("pluma_quetzal"), claro = C("pluma_quetzal_clara"), azul = C("pluma_azul").lerp(verde, 0.5);
      const abanico = (NP, bx, by, Lm, cae, abre0) => { for (let k = 0; k < NP; k++) {
        const f = k / (NP - 1) - 0.5, L = Lm * (0.78 + 0.3 * (1 - Math.abs(f) * 1.5) + 0.05 * ((k * 7) % 3)), abre = f * abre0;
        const pt = (s) => ({ c: [bx - L * (0.1 * s + cae * s * s), by + L * (0.92 * s - 0.42 * s * s), Math.sin(abre) * (0.07 + L * (0.3 * s + 0.36 * s * s))], rz: 0.004, rx: 0.03 * (0.3 + 1.5 * s) * (1 - s * s * 0.86) + 0.004 });
        pon(Fm.malla(T, [pt(0), pt(0.25), pt(0.5), pt(0.75), pt(1)], { seg: 4, sub: 3, lado: [1, 0, 0], frente: [0, 0, 1], tapa0: true, tapa1: true }), k % 4 === 1 ? claro : k % 5 === 3 ? azul : verde, "cabeza"); } };
      abanico(17, -0.02, y0 + 0.22, 0.74, 0.5, 2.0);
      abanico(11, -0.09, y0 + 0.16, 0.6, 0.85, 2.4);
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
