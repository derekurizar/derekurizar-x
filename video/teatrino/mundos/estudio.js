// Mundo del teatrino: «estudio». Ningún lugar: una mesa de papel con su horizonte. Sirve para mostrar el objeto solo,
// sin afirmar dónde está (un mundo con lugar afirma un hecho, y ese hecho se verifica).
// Contrato de un mundo: telones(W, H, kit) → [{ id, fondo, sombra, svg }], del más lejano al más cercano
// (ver mundos/orbita.js). `referencia` nombra la pose del objeto en la que los telones están en su sitio.
export default {
  id: "estudio",
  referencia: "heroe",
  telones(W, H, kit) {
    const y = H * (H > 1500 ? 0.565 : 0.6), ancho = W * 1.6, x0 = -W * 0.3;   // el horizonte de la mesa, bajo el centro del objeto
    return [
      { id: "pared", fondo: 0.03, sombra: false, svg: `<rect class="tt-telon tt-lejos" x="${x0}" y="${-H * 0.2}" width="${ancho}" height="${y + H * 0.2}"/>` },
      { id: "mesa", fondo: 0.12, sombra: true, svg: `<rect class="tt-telon tt-cerca" x="${x0}" y="${y}" width="${ancho}" height="${H}"/>` },
      { id: "canto", fondo: 0.22, sombra: true, svg: `<rect class="tt-telon tt-frente" x="${x0}" y="${y + H * 0.26}" width="${ancho}" height="${H}"/>` },
    ];
  },
};
