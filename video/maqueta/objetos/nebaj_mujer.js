// Objeto «nebaj_mujer» (ficha: nebaj_mujer.json): una mujer ixil de Santa María Nebaj (Quiché) con su traje de DIARIO.
// Personaje de la biblioteca design/personajes/ (grupo pueblo). Lo que lleva sale de su traje verificado
// (design/personajes/trajes/nebaj_mujer.json: cada pieza con dos fuentes): el huipil ancho y corto de fondo blanco con
// brocado denso de rombos y zigzag en pecho, hombros y espalda y el cuello morado, metido en el corte; el corte rojo
// hasta el tobillo con grupos de rayas finas (dos amarillas que flanquean una de jaspe) y su banda inferior cosida,
// cuyas rayas no coinciden con las de arriba; la faja ceñida de rayas rojas, blancas y negras con rombos; y la cinta
// enrollada con el pelo como corona, de rayas de colores, con sus dos racimos de tres pompones. Zapato bajo negro.
// El perraje (verificado, opcional): el chal rojo de rayas, doblado sobre el hombro izquierdo, con su fleco.
// NO se dibuja lo que quedó sin verificar (ni collar ni aretes ni tzute) ni lo ceremonial. Solo aparece
// cuando la voz o el lugar son Nebaj (referencias/diseno/personajes.md). Sin rostro de nadie; la piel, la de la instancia.
(function (MAQ) {
  const brocado = (C, TL) => {
    const col = ["rojo", "naranja", "amarillo", "morado", "verde", "magenta"].map(C), blanco = C("blanco");
    const rombos = TL.rombos(blanco, col, 14, 0.055, 0.46), chicos = TL.rombos(C("rojo"), [C("amarillo"), C("verde"), C("morado")], 26, 0.028, 0.4);
    return TL.porAltura([
      [1.04, 1.058, TL.zigzag(blanco, C("morado"), 22, 1.04, 0.018, 0.4)],
      [1.058, 1.09, chicos],
      [1.09, 1.108, TL.zigzag(blanco, C("verde"), 22, 1.09, 0.018, 0.4)],
      [1.108, 1.39, rombos],
      [1.39, 1.5, chicos],
    ], blanco);
  };
  // el corte: grupos de rayas finas muy espaciados sobre el rojo; `fase` corre las de la banda inferior
  const corte = (C, TL) => {
    const rojo = C("rojo"), am = C("amarillo"), bl = C("blanco"), an = C("indigo");
    const grupo = (fase) => { const jaspe = TL.jaspe(an, bl, 1, 0.03, 0.55);
      return (u, v, p) => { const x = (((u * 4 + fase) % 1) + 1) % 1; return x < 0.86 ? rojo : x < 0.895 ? am : x < 0.91 ? rojo : x < 0.945 ? jaspe(u, v, p) : x < 0.96 ? rojo : am; }; };
    return TL.porAltura([[0, 0.29, grupo(0.43)], [0.29, 0.297, () => C("rojo_oscuro")]], grupo(0));
  };
  MAQ.OBJETOS.nebaj_mujer = MAQ.FIGURA.crear({
    cuerpo: "mujer",
    pelo: { estilo: "recogido", color: "negro" },
    alto_extra: 0.07,
    prendas: [
      { tipo: "falda", largo: 0.1, vuelo: 0, color: "rojo", motivo: corte, celda: [0.005, 0.016] },
      { tipo: "huipil", largo: 0.93, manga: 1.14, ancho: 0.06, color: "blanco", color_cuello: "morado", motivo: brocado, celda: 0.008 },
      { tipo: "faja", ancho: 0.09, y: 0.925, celda: 0.005, motivo: (C, TL) => TL.porAltura([
        [0.945, 0.995, TL.rombos(C("rojo_oscuro"), ["amarillo", "verde", "blanco", "morado", "naranja"].map(C), 16, 0.05, 0.44)]],
        TL.franjas([[1, C("rojo")], [1, C("blanco")], [1, C("negro")]], 0.02, 0.925)) },
      { tipo: "cinta", corona: true, y: 0.075, radio: 0.1, grosor: 0.034, ancho: 0.07, color_fondo: "negro", celda: 0.006,
        motivo: (C, TL) => TL.rayas([[2, C("rojo")], [1, C("verde")], [1, C("azul")], [1, C("negro")], [1, C("morado")], [1, C("amarillo")], [1, C("blanco")]], 9),
        borlas: [{ x: 0.075, y: 0.07, z: 0.03, r: 0.028, color: "amarillo" }, { x: 0.1, y: 0.045, z: 0.055, r: 0.026, color: "magenta" }, { x: 0.105, y: 0.06, z: 0.005, r: 0.026, color: "verde" },
          { x: 0.06, y: 0.075, z: -0.045, r: 0.028, color: "naranja" }, { x: 0.085, y: 0.05, z: -0.07, r: 0.026, color: "azul" }, { x: 0.035, y: 0.08, z: -0.075, r: 0.026, color: "rojo_vivo" }] },
      { tipo: "calzado", estilo: "zapatos", color: "negro" },
    ],
    extra(ctx, pon, C, K) {
      // el perraje: una banda doblada que sube por el pecho, pasa sobre el hombro izquierdo y cae por la espalda
      const { cu, tela, Fm, T } = K, z = -0.135, f = cu.fondo + cu.busto;
      const rayas = (C2, TL2) => TL2.rayas([[5, C2("rojo")], [1, C2("blanco")], [1, C2("negro")], [3, C2("rojo")], [1, C2("verde")], [1, C2("corinto")], [3, C2("rojo")], [1, C2("azul")], [1, C2("naranja")], [2, C2("rojo")]], 2);
      const an = (x, y, w) => ({ c: [x, y, z], rz: w, rx: 0.013 });
      tela({ motivo: rayas, celda: [0.004, 0.03] }, [an(f + 0.05, 1.0, 0.075), an(f + 0.056, 1.2, 0.08), an(f + 0.03, 1.37, 0.082), an(0.03, 1.462, 0.08), an(-0.06, 1.44, 0.08), an(-(cu.fondo + 0.045), 1.28, 0.08), an(-(cu.fondo + 0.05), 1.02, 0.075)],
        "torso", { tapa0: true, tapa1: true, frente: [1, 0, 0] });
      for (const [x, y] of [[f + 0.05, 1.0], [-(cu.fondo + 0.05), 1.02]]) for (let k = 0; k < 9; k++) pon(Fm.caja(T, [0.006, 0.05, 0.006], [x, y - 0.03, z - 0.068 + 0.017 * k]), k % 3 === 1 ? "blanco" : "rojo", "torso");   // el fleco
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
