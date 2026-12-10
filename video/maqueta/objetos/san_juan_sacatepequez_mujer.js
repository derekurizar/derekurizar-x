// Objeto «san_juan_sacatepequez_mujer» (ficha: san_juan_sacatepequez_mujer.json): una mujer kaqchikel de San Juan
// Sacatepéquez (Guatemala) con su traje de DIARIO. Personaje de la biblioteca design/personajes/ (grupo pueblo). Lo que
// lleva sale de su traje verificado (design/personajes/trajes/san_juan_sacatepequez_mujer.json): el huipil grande y
// ancho, de rayas verticales anchas amarillas y moradas separadas por líneas rojas finas, con la mitad de arriba cubierta
// de brocado denso en franjas (aves, rombos y zigzag en amarillo, verde y rojo) y el cuello redondo ribeteado de azul; el
// corte envuelto y recto hasta el tobillo, azul casi negro con sus cuadros pequeños de líneas finas claras y una randa
// angosta a media altura; la faja ancha, roja con rayas amarillas y moradas a lo largo; y el collar de varios hilos de
// cuentas rojo coral. Sandalias. NO se dibuja el sobrehuipil ni el tzute doblado en la cabeza (de ceremonia). Solo
// aparece cuando la voz o el lugar son San Juan Sacatepéquez.
(function (MAQ) {
  const fr = (x) => x - Math.floor(x);
  const h2 = (a, b) => { let h = Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; return (h >>> 0) / 4294967296; };
  const TAU = 2 * Math.PI;
  const huipil = (nu) => (C, TL) => { const rayas = TL.rayas([[5, C("amarillo")], [0.5, C("rojo")], [5, C("morado")], [0.5, C("rojo")]], nu), av = [C("rojo"), C("verde"), C("amarillo"), C("naranja"), C("azul")];
    const zig = (y0, c) => TL.zigzag(C("morado"), c, nu * 3, y0, 0.022, 0.4);
    return (u, v, p) => { const y = p[1];
      if (y < 1.16) return rayas(u, v, p);
      if (y < 1.182) return zig(1.16, C("amarillo"))(u, v, p);
      if (y > 1.3 && y < 1.322) return zig(1.3, C("verde"))(u, v, p);
      // las aves y los rombos del brocado: una figura por casilla
      const n2 = nu * 2, a = fr(u * n2) - 0.5, b = fr(y / 0.058) - 0.5, k = Math.floor(h2(Math.floor(u * n2), Math.floor(y / 0.058)) * av.length);
      return Math.abs(a) + Math.abs(b) < 0.4 ? av[k] : Math.abs(a) < 0.06 || Math.abs(b) < 0.06 ? C("amarillo") : C("morado"); }; };
  MAQ.OBJETOS.san_juan_sacatepequez_mujer = MAQ.FIGURA.crear({
    cuerpo: "mujer",
    pelo: { estilo: "trenza", color: "negro" },
    prendas: [
      { tipo: "falda", largo: 0.1, vuelo: 0, color: "azul_marino", celda: [0.006, 0.01],
        motivo: (C, TL) => TL.porAltura([[0.5, 0.53, TL.franjas([[1, C("rosa")], [1, C("blanco")], [1, C("verde")]], 0.03, 0.5)]], TL.cuadros(C("azul_marino").multiplyScalar(0.6), C("celeste"), C("blanco"), 9, 0.042, 0.12)) },
      { tipo: "huipil", largo: 0.9, manga: 1.12, ancho: 0.07, color: "amarillo", color_cuello: "azul", motivo: huipil(9), motivo_manga: huipil(3), celda: 0.0095 },
      { tipo: "faja", ancho: 0.16, y: 0.9, celda: [0.02, 0.005], motivo: (C, TL) => TL.franjas([[3, C("rojo")], [1, C("amarillo")], [1, C("morado")]], 0.053, 0.9) },
      { tipo: "calzado", estilo: "sandalias" },
    ],
    extra(ctx, pon, C, K) {   // el collar: tres hilos de cuentas rojo coral, hasta el pecho
      const { T, Fm, cu } = K, F = MAQ.FIGURA;
      for (const [n, ancho, yb] of [[20, 0.1, 1.34], [22, 0.115, 1.3], [24, 0.125, 1.26]]) for (let k = 0; k < n; k++) {
        const a = TAU * (k + 0.5) / n, baja = (1 - Math.cos(a)) / 2, y = 1.436 - (1.436 - yb) * baja, q = F.entre(F.aTorso(cu, 0.024), y, y + 0.001)[0], rz = q[1];
        const z = Math.max(-rz * 0.93, Math.min(rz * 0.93, Math.sin(a) * ancho)), kk = Math.sqrt(1 - (z / rz) * (z / rz)), atras = Math.cos(a) > 0.25;
        pon(Fm.esfera(T, 0.0085, [(atras ? -q[2][1] : q[2][0]) * kk + (atras ? -1 : 1) * 0.004, y, z], { seg: [6, 4] }), "rojo_vivo", "torso"); }
    },
  });
})(window.MAQ = window.MAQ || { PIEZAS: {}, EVENTOS: {}, OBJETOS: {}, MUNDOS: {} });
