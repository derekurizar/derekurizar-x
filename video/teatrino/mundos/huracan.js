// Mundo del teatrino: «huracan». La Tierra desde la órbita y, encima, un huracán de papel recortado: tres hojas de
// brazos en espiral con el ojo al centro. Es una ilustración, no un mapa: sin costas, fronteras ni nombres.
// Hemisferio norte: gira en sentido antihorario (grados negativos en SVG) y cada brazo se rezaga hacia afuera.
// Contrato de un mundo: ver la cabecera de orbita.js.
export default {
  id: "huracan",
  referencia: "heroe",
  telones(W, H, kit) {
    const alto = H > 1500, r = kit.azar(1120), f = (n) => n.toFixed(1);
    const horizonte = H * 0.41, R = alto ? 0.76 : 0.62;   // R: tamaño del huracán en cada formato
    const cx = W * 0.27, cy = H * (alto ? 0.585 : 0.59);  // el ojo: abajo a la izquierda del objeto, a la vista

    const estrellas = [];
    for (let i = 0; i < 40; i++) {
      estrellas.push(`<circle cx="${f(r() * W)}" cy="${f(r() * H * 0.5)}" r="${(1.6 + r() * 2.2).toFixed(2)}" opacity="${(0.3 + r() * 0.45).toFixed(2)}"/>`);
    }

    // un contorno cerrado, siempre en el mismo sentido (así dos piezas de una hoja se suman y no se recortan)
    const cierra = (p, sentido) => {
      let a = 0;
      p.forEach((q, i) => { const s = p[(i + 1) % p.length]; a += q[0] * s[1] - s[0] * q[1]; });
      if (Math.sign(a) !== sentido) p.reverse();
      return "M" + p.map((q) => f(q[0]) + " " + f(q[1])).join("L") + "Z";
    };
    const polar = (rad, a) => [cx + rad * R * Math.cos(a), cy + rad * R * Math.sin(a)];
    // un brazo: nace en r0, sale hasta r1 dando `vuelta` radianes y se afila; el borde de afuera va ondulado como nube
    const brazo = (a0, r0, r1, vuelta, ancho, ondas) => {
      const fuera = [], dentro = [], N = 120;
      for (let i = 0; i <= N; i++) {
        const k = i / N, a = a0 + vuelta * k, rad = r0 * Math.pow(r1 / r0, k);
        const w = ancho * Math.pow(1 - k, 0.75) * (0.55 + 0.45 * Math.min(1, k * 4));
        const onda = Math.abs(Math.sin(k * ondas * Math.PI)) * w * 0.3;
        fuera.push(polar(rad + w * 0.5 + onda, a)); dentro.push(polar(rad - w * 0.5, a));
      }
      return cierra(fuera.concat(dentro.reverse()), 1);
    };
    const anillo = (rad, ojo, ondas) => {
      const a = [], b = [];
      for (let i = 0; i < 180; i++) {
        const t = (i / 180) * 2 * Math.PI;
        a.push(polar(rad + Math.abs(Math.sin(t * ondas / 2)) * rad * 0.09, t)); b.push(polar(ojo, t));
      }
      return cierra(a, 1) + cierra(b, -1);
    };
    const hoja = (n, giro, r0, r1, vuelta, ancho, ondas) =>
      Array.from({ length: n }, (_, i) => brazo(giro + (i * 2 * Math.PI) / n, r0, r1, vuelta, ancho, ondas)).join("");

    // una nube suelta: base recta y copos arriba, en un solo contorno
    const nube = (x, y, a) => `<path class="tt-nube" d="M${f(x - a)} ${f(y)}q${f(-a * 0.1)} ${f(-a * 0.3)} ${f(a * 0.38)} ${f(-a * 0.3)}q${f(a * 0.12)} ${f(-a * 0.42)} ${f(a * 0.62)} ${f(-a * 0.26)}q${f(a * 0.42)} ${f(-a * 0.2)} ${f(a * 0.56)} ${f(a * 0.22)}q${f(a * 0.5)} ${f(-a * 0.02)} ${f(a * 0.44)} ${f(a * 0.34)}z"/>`;

    const gira = (grados, dur) => ({ grados, dur, cx, cy });
    return [
      { id: "estrellas", fondo: 0.04, sombra: false, svg: `<g class="tt-luces">${estrellas.join("")}</g>` },
      { id: "tierra", fondo: 0.12, sombra: true, svg: `<circle class="tt-telon tt-lejos" cx="${f(W * 0.46)}" cy="${f(horizonte + 1500)}" r="1500"/>` },
      { id: "espiral-baja", fondo: 0.16, sombra: true, gira: gira(-26, 4.2), svg: `<path class="tt-telon tt-frente" d="${anillo(215, 30, 14)}${hoja(4, 0.5, 150, 380, 2.3, 120, 9)}"/>` },
      { id: "espiral-media", fondo: 0.18, sombra: true, gira: gira(-33, 4.2), svg: `<path class="tt-nube tt-tenue" d="${anillo(165, 30, 12)}${hoja(4, 0.1, 120, 375, 2.4, 88, 9)}"/>` },
      { id: "espiral-alta", fondo: 0.2, sombra: true, gira: gira(-40, 4.2), svg: `<path class="tt-nube" d="${anillo(98, 30, 10)}${hoja(4, -0.2, 78, 325, 2.6, 50, 8)}"/>` },
      { id: "nubes-lejanas", fondo: 0.22, sombra: true, entra: { de: [300, 0], dur: 3.2 }, svg: nube(W * 0.92, H * 0.545, 58 * R) },
      { id: "nubes-derecha", fondo: 0.24, sombra: true, entra: { de: [260, 0], dur: 2.4 }, svg: nube(W * 0.86, H * 0.645, 92 * R) + nube(W * 0.68, H * 0.685, 60 * R) },
    ];
  },
};
