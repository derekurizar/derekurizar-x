// Mundo del teatrino: «palacio», un salón sobrio donde se firma: al fondo una arcada de medio punto con luz tenue detrás,
// una columna a cada lado y, abajo, la mesa larga donde se apoya el documento. Es genérico: no copia un salón concreto,
// y no lleva banderas, escudos ni personas. Está hecho para objetos/acuerdo en su pose `heroe`: el borde de la mesa cae
// justo bajo el documento. La pared queda lisa detrás del titular y el frente de la mesa, liso detrás de los subtítulos.
// Contrato: telones(W, H, kit) → [{ id, fondo, sombra, svg, entra?, gira? }]  (ver mundos/orbita.js).
export default {
  id: "palacio",
  referencia: "heroe",
  telones(W, H, kit) {
    const s = H / 1920, n = (v) => v.toFixed(1), X = W * 0.48, y = (d) => kit.zona.centro_y + d * s;   // d: px del 9:16 desde el centro del objeto
    const x0 = -3 * W, x1 = 4 * W, alto = -4 * H, hondo = 7 * H;
    const FONDO = y(-190), BORDE = y(398);                   // la mesa: su orilla de atrás y la de adelante, bajo el documento

    // la arcada: una pared calada; cada vano sigue hacia abajo, detrás de la mesa
    const paso = 292 * s, vano = 104 * s, arranque = y(-318), pie = y(60);
    const arco = (cx, r, base) => `M${n(cx - r)} ${n(base)}V${n(arranque)}A${n(r)} ${n(r)} 0 0 1 ${n(cx + r)} ${n(arranque)}V${n(base)}`;
    const vanos = [], luz = [], molduras = [], impostas = [];
    for (let i = Math.ceil((x0 - X) / paso - 0.5) + 1; X + (i + 0.5) * paso < x1 - paso; i++) {
      const cx = X + (i + 0.5) * paso;                       // el documento queda delante de un pilar: a cada lado, un vano entero
      vanos.push(arco(cx, vano, pie) + "Z");
      luz.push(arco(cx, vano * 0.7, pie) + "Z", arco(cx, vano * 0.4, pie) + "Z");
      molduras.push(arco(cx, vano + 15 * s, arranque));
      const a = cx + vano - 6 * s, b = cx + paso - vano + 6 * s;
      impostas.push(`M${n(a)} ${n(arranque)}H${n(b)}V${n(arranque + 15 * s)}H${n(a)}Z`);
    }

    // una columna: fuste estriado, collarín, capitel y el pilar que sigue hacia arriba, fuera del cuadro
    const columna = (cx, m) => {
      const t = y(-462), f = m * 0.8, caja = (w, a, b, c) => `<path class="tt-telon ${c}" d="M${n(cx - w)} ${n(a)}H${n(cx + w)}V${n(b)}H${n(cx - w)}Z"/>`;
      const e = [-0.62, -0.32, 0, 0.32, 0.62].map((k) => `M${n(cx + f * k)} ${n(t + 86 * s)}V${n(hondo)}`).join("");
      return caja(f, t, hondo, "tt-cerca") + `<path class="tt-trazo" opacity=".12" d="${e}"/>`
        + caja(m * 0.92, alto, t - 40 * s, "tt-cerca")
        + `<path class="tt-telon tt-frente" d="M${n(cx - m)} ${n(t - 40 * s)}H${n(cx + m)}V${n(t - 14 * s)}C${n(cx + m)} ${n(t + 18 * s)} ${n(cx + f)} ${n(t + 22 * s)} ${n(cx + f)} ${n(t + 44 * s)}H${n(cx - f)}C${n(cx - f)} ${n(t + 22 * s)} ${n(cx - m)} ${n(t + 18 * s)} ${n(cx - m)} ${n(t - 14 * s)}Z"/>`
        + caja(f * 1.06, t + 44 * s, t + 60 * s, "tt-frente");
    };
    const m = 92 * s;                                       // las columnas van pegadas a las orillas: fuera del titular en los dos formatos
    return [
      { id: "luz", fondo: 0.22, sombra: false,
        svg: `<rect class="tt-brasa tt-tenue" opacity=".6" x="${x0}" y="${n(y(-560))}" width="${x1 - x0}" height="${n(pie - y(-560))}"/><path class="tt-brasa tt-tenue" opacity=".8" d="${luz.join("")}"/>` },
      { id: "arcada", fondo: 0.22, sombra: true,
        svg: `<path class="tt-telon tt-lejos" fill-rule="evenodd" d="M${x0} ${n(alto)}H${x1}V${n(hondo)}H${x0}Z${vanos.join("")}"/>`
          + `<path class="tt-trazo" opacity=".2" d="${molduras.join("")}"/><path class="tt-telon tt-cerca" d="${impostas.join("")}"/>` },
      { id: "columna-izquierda", fondo: 0.5, sombra: true, entra: { de: [-300 * s, 0], dur: 0.8 }, svg: columna(-6 * s, m) },
      { id: "columna-derecha", fondo: 0.5, sombra: true, entra: { de: [300 * s, 0], dur: 0.8 }, svg: columna(W + 6 * s, m) },
      { id: "mesa", fondo: 0.97, sombra: true,
        svg: `<path class="tt-telon tt-cerca" d="M${x0} ${n(FONDO)}H${x1}V${n(hondo)}H${x0}Z"/>`
          + `<ellipse class="tt-telon tt-silueta" style="stroke:none;filter:blur(${n(30 * s)}px)" opacity=".6" cx="${n(X + 10 * s)}" cy="${n(y(212))}" rx="${n(400 * s)}" ry="${n(158 * s)}"/>` },
      { id: "borde", fondo: 1, sombra: true,
        svg: `<path class="tt-telon tt-lejos" d="M${x0} ${n(BORDE + 30 * s)}H${x1}V${n(hondo)}H${x0}Z"/>`
          + `<path class="tt-telon tt-frente" d="M${x0} ${n(BORDE)}H${x1}V${n(BORDE + 34 * s)}H${x0}Z"/>` },
    ];
  },
};
