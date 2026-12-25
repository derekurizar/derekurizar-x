// Mundo del teatrino: «atmosfera». El borde de la Tierra de cerca y, sobre él, cuatro capas finas de aire como bandas
// de papel; las de abajo, encendidas. Al abrirse la escena suben una tras otra desde detrás de la Tierra.
// No dibuja fuego en el objeto ni pedazos: cómo se rompió no consta. Contrato de un mundo: ver la cabecera de orbita.js.
export default {
  id: "atmosfera",
  referencia: "heroe",
  telones(W, H, kit) {
    const r = kit.azar(2022), s = H / 1920, f = (n) => n.toFixed(1), estrellas = [];
    for (let i = 0; i < 46; i++) {
      estrellas.push(`<circle cx="${f(r() * W)}" cy="${f(r() * H * 0.46)}" r="${(1.6 + r() * 2.2).toFixed(2)}" opacity="${(0.3 + r() * 0.45).toFixed(2)}"/>`);
    }
    const borde = H * 0.67, cx = W * 0.44, RT = 1700;            // el horizonte, en el tercio de abajo
    const disco = (clase, sube) => `<circle class="${clase}" cx="${f(cx)}" cy="${f(borde + RT)}" r="${f(RT + sube * s)}"/>`;
    // cada banda es un disco más grande que la Tierra: la que sigue la tapa y solo asoma su franja. La de abajo llega primero.
    const capa = (clase, sube, dur) => ({ sombra: true, entra: { de: [0, (sube + 60) * s], dur }, svg: disco(clase, sube) });
    return [
      { id: "estrellas", fondo: 0.04, sombra: false, svg: `<g class="tt-luces">${estrellas.join("")}</g>` },
      { id: "aire-alto", fondo: 0.1, ...capa("tt-telon tt-lejos", 520, 3.0) },
      { id: "aire-medio", fondo: 0.12, ...capa("tt-brasa tt-tenue", 385, 2.4) },
      { id: "aire-bajo", fondo: 0.14, ...capa("tt-brasa tt-tenue", 225, 1.8) },
      { id: "aire-encendido", fondo: 0.16, ...capa("tt-brasa", 80, 1.2) },
      { id: "tierra", fondo: 0.18, sombra: true, svg: disco("tt-telon tt-cerca", 0) },
    ];
  },
};
