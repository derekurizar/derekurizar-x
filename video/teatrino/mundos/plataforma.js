// Mundo del teatrino: «plataforma», una plataforma de lanzamiento de noche: cielo con pocas estrellas, un horizonte bajo,
// una torre de servicio de celosía (genérica: no copia una real) y el piso donde se apoya el objeto. Cuando el cohete se
// va, quedan la torre y el piso. Está hecho para objetos/cohete en su pose `heroe`: el piso cae bajo su ancla `base`.
// Contrato: telones(W, H, kit) → [{ id, fondo, sombra, svg, entra?, gira? }]  (ver mundos/orbita.js).
export default {
  id: "plataforma",
  referencia: "heroe",
  telones(W, H, kit) {
    const s = H / 1920, r = kit.azar(306), n = (v) => v.toFixed(1);
    const X = W * 0.56, Y = kit.zona.centro_y + H * 0.224;   // el ancla `base` del cohete en `heroe`, en los dos formatos
    const estrellas = [];
    for (let i = 0; i < 26; i++) estrellas.push(`<circle cx="${n(r() * W)}" cy="${n(-0.1 * H + r() * H * 1.05)}" r="${(1.5 + r() * 2).toFixed(2)}" opacity="${(0.25 + r() * 0.45).toFixed(2)}"/>`);

    // el horizonte: una franja baja de matorral, casi plana
    const x0 = -3 * W, x1 = 4 * W, hondo = 7 * H, loma = [];
    for (let x = x0; x <= x1; x += 90) loma.push(`${n(x)} ${n(Y - s * (74 + 13 * Math.sin(x / 210) + 9 * Math.sin(x / 83 + 1) + 8 * r()))}`);

    // la torre: una tira de papel calada; cada tramo pierde cuatro triángulos (las cruces de la celosía)
    const ancho = 128 * s, tx = X - 395 * s, alto = 690 * s, tramos = 7, pie = Y + 20 * s, m = 11 * s, g = 6 * s, h = (alto - m) / tramos;
    const tri = (a, b, c) => `M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}L${n(c[0])} ${n(c[1])}Z`;
    let torre = `M${n(tx)} ${n(pie)}V${n(pie - alto)}H${n(tx + ancho)}V${n(pie)}Z`;
    for (let i = 0; i < tramos; i++) {
      const a = tx + m, b = tx + ancho - m, y1 = pie - i * h - m / 2, y0 = y1 - h + m, cx = (a + b) / 2, cy = (y0 + y1) / 2;
      torre += tri([a + g, y0], [b - g, y0], [cx, cy - g]) + tri([a + g, y1], [b - g, y1], [cx, cy + g])
        + tri([a, y0 + g], [a, y1 - g], [cx - g, cy]) + tri([b, y0 + g], [b, y1 - g], [cx + g, cy]);
    }
    const brazo = (y, largo) => {                            // un brazo de servicio hacia el objeto, también calado
      const a = tx + ancho, k = 34 * s; let d = `M${n(a - 4 * s)} ${n(y)}H${n(a + largo)}V${n(y + k)}H${n(a - 4 * s)}Z`;
      for (let x = a + 8 * s; x + 40 * s < a + largo; x += 46 * s) d += tri([x, y + k - 8 * s], [x + 36 * s, y + k - 8 * s], [x + 18 * s, y + 8 * s]);
      return d;
    };
    const techo = pie - alto, eje = tx + ancho / 2;
    const mastil = `M${n(eje - 5 * s)} ${n(techo)}L${n(eje - 2 * s)} ${n(techo - 82 * s)}H${n(eje + 2 * s)}L${n(eje + 5 * s)} ${n(techo)}Z`;
    const focos = [1, 3, 5].map((i) => `<circle cx="${n(tx + ancho - m / 2)}" cy="${n(pie - i * h)}" r="${n(5 * s)}"/>`).join("");
    return [
      { id: "estrellas", fondo: 0.04, sombra: false, svg: `<g class="tt-luces">${estrellas.join("")}</g>` },
      { id: "horizonte", fondo: 0.5, sombra: true, svg: `<path class="tt-telon tt-lejos" d="M${x0} ${hondo}L${loma.join("L")}L${x1} ${hondo}Z"/>` },
      { id: "torre", fondo: 0.94, sombra: true, entra: { de: [-520 * s, 0], dur: 0.9 },
        svg: `<path class="tt-telon tt-cerca" d="${mastil}"/><path class="tt-telon tt-cerca" fill-rule="evenodd" d="${torre}"/>`
          + `<path class="tt-telon tt-cerca" fill-rule="evenodd" d="${brazo(pie - 5.4 * h, 202 * s)}${brazo(pie - 3 * h, 202 * s)}"/>`
          + `<g class="tt-luces">${focos}</g><circle class="tt-brasa" cx="${n(eje)}" cy="${n(techo - 84 * s)}" r="${n(8 * s)}"/>` },
      { id: "piso", fondo: 0.97, sombra: true, svg: `<path class="tt-telon tt-silueta" d="M${x0} ${n(Y - 26 * s)}H${x1}V${hondo}H${x0}Z"/>` },
      { id: "base", fondo: 1, sombra: true,
        svg: `<path class="tt-telon tt-frente" d="M${n(X - 190 * s)} ${n(Y - 14 * s)}H${n(X + 190 * s)}L${n(X + 236 * s)} ${n(Y + 26 * s)}V${n(Y + 58 * s)}H${n(X - 236 * s)}V${n(Y + 26 * s)}Z"/>`
          + `<path class="tt-trazo" stroke-opacity=".4" d="M${n(X - 236 * s)} ${n(Y + 26 * s)}H${n(X + 236 * s)}"/>` },
    ];
  },
};
