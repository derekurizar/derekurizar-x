// Mundo del teatrino: «orbita». Un mundo es un juego de TELONES: recortes de papel planos que nunca se ven en
// perspectiva; el motor solo los traslada y los escala según la cámara (paralaje).
// Contrato: telones(W, H, kit) → [{ id, fondo, sombra, svg, entra?, gira? }], del más lejano al más cercano.
//   · fondo   0 = infinitamente lejos (no se mueve) … 1 = a la distancia del objeto (se mueve como él);
//   · sombra  el recorte proyecta sombra sobre el de atrás;
//   · svg     marcado SVG en píxeles del cuadro; los colores, por las clases .tt-telon (capas.css); toda clase empieza con «tt-».
//   · entra   opcional: { de: [dx, dy], dur }: al abrirse la escena el recorte se desliza desde ahí hasta su sitio;
//   · gira    opcional: { grados, dur, cx, cy }: gira esos grados sobre ese punto mientras dura y luego queda quieto.
// `referencia` nombra la pose del objeto en la que los telones están en su sitio.
export default {
  id: "orbita",
  referencia: "heroe",
  telones(W, H, kit) {
    const r = kit.azar(2020), estrellas = [];
    for (let i = 0; i < 46; i++) {
      estrellas.push(`<circle cx="${(r() * W).toFixed(1)}" cy="${(r() * H * 0.78).toFixed(1)}" r="${(1.6 + r() * 2.2).toFixed(2)}" opacity="${(0.3 + r() * 0.45).toFixed(2)}"/>`);
    }
    const borde = H * (H > 1500 ? 0.63 : 0.7);              // dónde asoma la Tierra: más abajo en el 4:5
    return [
      { id: "estrellas", fondo: 0.04, sombra: false, svg: `<g class="tt-luces">${estrellas.join("")}</g>` },
      { id: "tierra-lejos", fondo: 0.1, sombra: true, svg: `<circle class="tt-telon tt-lejos" cx="${W * 0.426}" cy="${borde + 1520}" r="1520"/>` },
      { id: "tierra-cerca", fondo: 0.2, sombra: true, svg: `<circle class="tt-telon tt-cerca" cx="${W * 0.63}" cy="${borde + 132 + 1640}" r="1640"/>` },
    ];
  },
};
