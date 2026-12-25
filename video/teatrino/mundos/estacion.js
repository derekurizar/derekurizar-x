// Mundo del teatrino: «estacion». El espacio con el borde de la Tierra, una estación espacial genérica al fondo y, más
// cerca, un brazo robótico articulado que sostiene una caja (el desplegador) con la boca abierta JUNTO al objeto.
// Contrato de un mundo: telones(W, H, kit) → [{ id, fondo, sombra, svg, entra?, gira? }], del más lejano al más cercano
// (ver mundos/orbita.js). `referencia` nombra la pose del objeto en la que los telones están en su sitio.
// La caja está medida para un cubo como quetzal1 en su pose «heroe»: el recorte del brazo se dibuja en píxeles del 9:16
// con el origen en el centro del objeto, y se traslada y escala al centro que le toca en cada formato.
const n1 = (v) => v.toFixed(1);
const caja = (x, y, w, h, rx = 0) => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${rx}"/>`;
const linea = (x1, y1, x2, y2) => `M${n1(x1)} ${n1(y1)}L${n1(x2)} ${n1(y2)}`;
const trazos = (d, opacidad, ancho = 2) => `<path class="tt-trazo" d="${d}" style="stroke-width:${ancho}" opacity="${opacidad}"/>`;

// un ala solar: el paño rectangular, su mástil y su rejilla de celdas
function ala(x, y, w, h) {
  let d = linea(x + w / 2, y, x + w / 2, y + h);
  for (let i = 1; i < 6; i++) d += linea(x, y + (h * i) / 6, x + w, y + (h * i) / 6);
  return `<g class="tt-telon tt-cerca">${caja(x, y, w, h, 2)}</g>` + trazos(d, 0.26, 1.5);
}

// un módulo cilíndrico acostado: cuerpo, tapas y anillos
function modulo(x, y, w, h) {
  const a = h * 0.16;
  return `<g class="tt-telon tt-frente"><path d="M${n1(x + a)} ${n1(y)}H${n1(x + w - a)}L${n1(x + w)} ${n1(y + h * 0.22)}V${n1(y + h * 0.78)}L${n1(x + w - a)} ${n1(y + h)}H${n1(x + a)}L${n1(x)} ${n1(y + h * 0.78)}V${n1(y + h * 0.22)}Z"/></g>`
    + trazos(linea(x + a, y, x + a, y + h) + linea(x + w - a, y, x + w - a, y + h), 0.4, 2)
    + trazos(linea(x + a * 1.8, y + h * 0.24, x + w - a * 1.8, y + h * 0.24), 0.5, 3);
}

function estacion() {
  const largo = 450, m = 13;
  let alas = "", celosia = "";
  for (const x of [-436, -326, 242, 352]) alas += ala(x, -142, 84, 118) + ala(x, 24, 84, 118);
  for (let x = -largo; x < largo; x += 30) celosia += linea(x, m, x + 15, -m) + linea(x + 15, -m, x + 30, m);
  // radiadores: dos paños lisos y angostos, junto al centro
  const radiadores = `<g class="tt-telon tt-lejos">${caja(-206, -92, 34, 80)}${caja(172, -92, 34, 80)}</g>`;
  const mastiles = `<g class="tt-telon tt-silueta">${[-394, -284, 284, 394].map((x) => caja(x - 4, -30, 8, 60)).join("")}</g>`;
  return alas + mastiles + radiadores
    + `<g class="tt-telon tt-cerca">${caja(-largo, -m, largo * 2, m * 2)}</g>` + trazos(celosia, 0.38, 2)
    + modulo(-26, -84, 52, 72)                                                   // el que sube del centro
    + modulo(-176, 18, 112, 52) + modulo(-60, 14, 128, 60) + modulo(72, 18, 104, 52)   // la fila acostada bajo la viga
    + `<g class="tt-brasa tt-tenue"><circle cx="-10" cy="44" r="5"/><circle cx="14" cy="44" r="5"/></g>`;
}

// un tramo del brazo entre dos puntos: tubo con cantos, dos abrazaderas y un cable
function tramo(x1, y1, x2, y2, g) {
  const L = Math.hypot(x2 - x1, y2 - y1), a = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  let bandas = "";
  for (let x = L - 74; x > 40; x -= 190) bandas += caja(x, -g / 2 - 5, 24, g + 10, 3);
  return `<g transform="translate(${n1(x1)} ${n1(y1)}) rotate(${a.toFixed(2)})"><g class="tt-telon tt-frente">${caja(0, -g / 2, L, g, 6)}${bandas}</g>`
    + trazos(linea(8, -g * 0.22, L - 8, -g * 0.22), 0.45, 3) + `</g>`;
}
const junta = (x, y, r) => `<g class="tt-telon tt-cerca"><circle cx="${x}" cy="${y}" r="${r}"/></g>`
  + `<g class="tt-telon tt-silueta"><circle cx="${x}" cy="${y}" r="${n1(r * 0.55)}"/></g><g class="tt-brasa"><circle cx="${x}" cy="${y}" r="${n1(r * 0.2)}"/></g>`;

function brazo() {
  const codo = [-212, -366], muneca = [-352, -226];
  const x0 = -462, x1 = -268, boca = -226, y0 = -166, y1 = 186;      // la caja; la boca mira al objeto y no lo toca
  const desplegador =
    `<g class="tt-telon tt-cerca"><path d="M${boca} ${y1 - 14}l26 12l-34 128l-26 -12Z"/></g>`                       // la tapa, abierta hacia abajo
    + `<g class="tt-telon tt-silueta"><path d="M${x1} ${y0}L${boca} ${y0 + 26}V${y1 - 26}L${x1} ${y1}Z"/></g>`      // la boca: el hueco oscuro
    + trazos(`M${x1 + 10} ${y0 + 34}L${boca} ${y0 + 44}M${x1 + 10} ${y1 - 34}L${boca} ${y1 - 44}`, 0.45, 3)         // los rieles por donde salió
    + `<g class="tt-telon tt-frente">${caja(x0, y0, x1 - x0, y1 - y0, 6)}</g>`
    + `<g class="tt-telon tt-cerca">${caja(x0 + 24, y0 + 28, x1 - x0 - 48, 130, 4)}${caja(x0 + 24, y0 + 194, x1 - x0 - 48, 130, 4)}</g>`
    + trazos(`M${boca} ${y0 + 26}V${y1 - 26}`, 0.75, 4)
    + `<g class="tt-luces">${[[x0 + 12, y0 + 13], [x1 - 12, y0 + 13], [x0 + 12, y1 - 13], [x1 - 12, y1 - 13]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" opacity=".55"/>`).join("")}</g>`;
  const mano = `<g class="tt-telon tt-cerca">${caja(muneca[0] - 24, muneca[1], 48, 50, 4)}${caja(muneca[0] - 46, y0 - 16, 92, 22, 4)}</g>`;
  // el primer tramo sigue muy afuera del cuadro: al alejarse la cámara el recorte se encoge y su punta no debe verse
  return desplegador + mano + tramo(-1900, 90, codo[0], codo[1], 46) + tramo(codo[0], codo[1], muneca[0], muneca[1], 38)
    + junta(codo[0], codo[1], 38) + junta(muneca[0], muneca[1], 29);
}

export default {
  id: "estacion",
  referencia: "heroe",
  telones(W, H, kit) {
    const alto = H > 1500, r = kit.azar(428), estrellas = [];
    for (let i = 0; i < 30; i++) {
      estrellas.push(`<circle cx="${n1(r() * W)}" cy="${n1(r() * H * 0.72)}" r="${(1.6 + r() * 2.2).toFixed(2)}" opacity="${(0.3 + r() * 0.45).toFixed(2)}"/>`);
    }
    const borde = H * (alto ? 0.63 : 0.7), k = H / 1920;
    const cx = W * 0.537, cy = kit.zona.centro_y + 33 * k;                 // el centro del objeto en «heroe»
    const ey = cy - (alto ? 318 : 262), ek = alto ? 0.86 : 0.8;            // la estación, entre el titular y el objeto
    return [
      { id: "estrellas", fondo: 0.04, sombra: false, svg: `<g class="tt-luces">${estrellas.join("")}</g>` },
      { id: "tierra-lejos", fondo: 0.08, sombra: true, svg: `<circle class="tt-telon tt-lejos" cx="${W * 0.426}" cy="${borde + 1520}" r="1520"/>` },
      { id: "tierra-cerca", fondo: 0.12, sombra: true, svg: `<circle class="tt-telon tt-cerca" cx="${W * 0.63}" cy="${borde + 132 + 1640}" r="1640"/>` },
      { id: "estacion", fondo: 0.15, sombra: true, svg: `<g transform="translate(${n1(W * (alto ? 0.61 : 0.63))} ${n1(ey)}) rotate(-7) scale(${ek})">${estacion()}</g>` },
      { id: "brazo", fondo: 0.45, sombra: true, entra: { de: [-620, 60], dur: 0.8 }, svg: `<g transform="translate(${n1(cx)} ${n1(cy)}) scale(${k.toFixed(4)})">${brazo()}</g>` },
    ];
  },
};
