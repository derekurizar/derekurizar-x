// Mundo del teatrino: «taller», donde se acuña: una prensa vertical vista de frente (dos columnas, la platina con el cuño
// de arriba, que cae y se queda apenas sobre la moneda, y la bancada con el cuño de abajo donde se apoya), engranes que
// giran unos grados y tubos al fondo, y una pila de discos lisos. Genérica: ni nombre, ni edificio, ni personas.
// Está hecho para objetos/moneda1q en su pose `heroe`. El titular cae sobre la platina, lisa a propósito.
// Los `fondo` van bajos a propósito (como en mundos/estudio.js): así la superficie sigue bajo la moneda al pasar de pose.
// Contrato: telones(W, H, kit) → [{ id, fondo, sombra, svg, entra?, gira? }]  (ver mundos/orbita.js).
export default {
  id: "taller",
  referencia: "heroe",
  telones(W, H, kit) {
    const s = H / 1920, cy = kit.zona.centro_y, X = W * 0.487, n = (v) => v.toFixed(1);
    const x0 = -3 * W, x1 = 4 * W, hondo = 7 * H;
    // todo se escribe en unidades de la moneda (su radio, 389) desde su centro: (0, 371) es donde toca el cuño de abajo
    const px = (x) => n(X + x * s), py = (y) => n(cy + y * s);
    const caja = (clase, x, y, w, h, rx = 0, mas = "") => `<rect class="tt-telon ${clase}" x="${px(x)}" y="${py(y)}" width="${n(w * s)}" height="${n(h * s)}" rx="${n(rx * s)}"${mas}/>`;
    const disco = (clase, x, y, rad, mas = "") => `<circle class="${clase}" cx="${px(x)}" cy="${py(y)}" r="${n(rad * s)}"${mas}/>`;
    const oval = (clase, x, y, rx, ry, mas = "") => `<ellipse class="${clase}" cx="${px(x)}" cy="${py(y)}" rx="${n(rx * s)}" ry="${n(ry * s)}"${mas}/>`;
    const raya = (d, mas = "") => `<path class="tt-trazo" d="${d}"${mas}/>`;
    const perno = (x, y, k = 9) => disco("tt-telon tt-cerca", x, y, k) + raya(`M${px(x - k * 0.5)} ${py(y)}H${px(x + k * 0.5)}`, ' opacity=".5"');

    // ── un engrane: dientes de trapecio, cinco ventanas y su cubo, de una sola hoja calada ─────────────────────────────
    const engrane = (x, y, rad, dientes, tono) => {
      const paso = (2 * Math.PI) / dientes, hoja = [], en = (k, a) => `${px(x + k * Math.sin(a))} ${py(y - k * Math.cos(a))}`, d = rad * 0.86;
      for (let i = 0; i < dientes; i++) {
        const a = i * paso;
        hoja.push(en(d, a - paso * 0.3), en(rad, a - paso * 0.17), en(rad, a + paso * 0.17), en(d, a + paso * 0.3));
      }
      const hueco = (hx, hy, k) => `M${px(hx - k)} ${py(hy)}a${n(k * s)} ${n(k * s)} 0 1 0 ${n(2 * k * s)} 0a${n(k * s)} ${n(k * s)} 0 1 0 ${n(-2 * k * s)} 0Z`;
      let calado = hueco(x, y, rad * 0.12);
      for (let i = 0; i < 5; i++) calado += hueco(x + rad * 0.5 * Math.sin((i * 2 * Math.PI) / 5), y - rad * 0.5 * Math.cos((i * 2 * Math.PI) / 5), rad * 0.17);
      return `<path class="tt-telon ${tono}" fill-rule="evenodd" d="M${hoja.join("L")}Z${calado}"/>` + `<circle class="tt-trazo" cx="${px(x)}" cy="${py(y)}" r="${n(rad * 0.74 * s)}" opacity=".22"/>`;
    };
    const eje = (x, y) => ({ cx: X + x * s, cy: cy + y * s });

    // ── los tubos del fondo, con sus bridas, un codo y un manómetro ────────────────────────────────────────────────────
    const brida = (x, y, alto, ancho) => caja("tt-lejos", x - ancho / 2, y - alto / 2, ancho, alto, 4);
    const tubo = (x, y, w, h) => caja("tt-lejos", x, y, w, h) + raya(w > h ? `M${px(x)} ${py(y + h * 0.28)}H${px(x + w)}` : `M${px(x + w * 0.28)} ${py(y)}V${py(y + h)}`, ' opacity=".16"');
    const tubos = tubo(-1900, -404, 2170, 46) + tubo(296, -330, 46, 1200)
      + `<path class="tt-telon tt-lejos" d="M${px(262)} ${py(-404)}H${px(270)}Q${px(342)} ${py(-404)} ${px(342)} ${py(-326)}V${py(-318)}H${px(296)}V${py(-326)}Q${px(296)} ${py(-358)} ${px(270)} ${py(-358)}H${px(262)}Z"/>`
      + brida(262, -381, 66, 18) + brida(319, -312, 18, 66) + brida(-170, -381, 66, 18) + brida(319, 90, 18, 66)
      + tubo(610, -1500, 40, 2400) + tubo(674, -1500, 26, 2400) + brida(630, -300, 20, 62) + brida(630, 150, 20, 62) + brida(687, -90, 18, 44)
      + tubo(-740, -1500, 34, 2400) + brida(-723, -220, 18, 54)
      + disco("tt-telon tt-lejos", 319, -232, 48) + disco("tt-telon tt-silueta", 319, -232, 37)
      + raya([-120, -60, 0, 60, 120].map((g) => { const a = (g * Math.PI) / 180; return `M${px(319 + 26 * Math.sin(a))} ${py(-232 - 26 * Math.cos(a))}L${px(319 + 33 * Math.sin(a))} ${py(-232 - 33 * Math.cos(a))}`; }).join(""), ' opacity=".55"')
      + `<path class="tt-trazo tt-encendido" d="M${px(319)} ${py(-232)}L${px(336)} ${py(-248)}"/>`;

    // ── las columnas de la prensa: guías torneadas con sus anillos, su zapata y el cabezal de arriba ───────────────────
    const columna = (c) => caja("tt-cerca", c - 46, -1420, 92, 1790) + caja("tt-frente", c - 24, -1420, 20, 1790, 0, ' opacity=".75"')
      + [-150, 40, 230].map((y) => caja("tt-frente", c - 56, y, 112, 26, 5)).join("")
      + caja("tt-cerca", c - 72, 322, 144, 62, 6) + perno(c - 50, 354) + perno(c + 50, 354);
    const columnas = columna(-433) + columna(433) + caja("tt-frente", -560, -1560, 1120, 190, 10) + caja("tt-cerca", -520, -1524, 1040, 118, 6);

    // ── la bancada y el cuño de abajo ─────────────────────────────────────────────────────────────────────────────────
    let remaches = "";
    for (let k = -14; k <= 14; k++) remaches += perno(k * 150 + 75, 488, 7);
    const bancada = `<rect class="tt-telon tt-silueta" x="${n(x0)}" y="${py(440)}" width="${n(x1 - x0)}" height="${n(hondo)}"/>`
      + `<rect class="tt-telon tt-cerca" x="${n(x0)}" y="${py(342)}" width="${n(x1 - x0)}" height="${n(94 * s)}"/>`
      + `<rect class="tt-telon tt-frente" x="${n(x0)}" y="${py(436)}" width="${n(x1 - x0)}" height="${n(20 * s)}"/><g opacity=".7">${remaches}</g>`;
    const tambor = (rx, ry, y, h, tono, cara) => `<path class="tt-telon ${tono}" d="M${px(-rx)} ${py(y)}V${py(y + h)}A${n(rx * s)} ${n(ry * s)} 0 0 0 ${px(rx)} ${py(y + h)}V${py(y)}Z"/>` + oval(`tt-telon ${cara}`, 0, y, rx, ry);
    const abajo = tambor(232, 29, 392, 20, "tt-cerca", "tt-cerca") + tambor(184, 24, 366, 30, "tt-frente", "tt-cerca")
      + oval("tt-telon tt-silueta", 8, 367, 140, 16, ' opacity=".7"')
      + raya([-104, -52, 52, 104].map((x) => `M${px(x)} ${py(392 + 8 * Math.cos(x / 100))}V${py(402 + 8 * Math.cos(x / 100))}`).join(""), ' opacity=".4"');

    // ── los discos lisos que esperan su turno ─────────────────────────────────────────────────────────────────────────
    const pila = (x, y, cuantos, rx) => {
      let o = "";
      for (let i = 0; i < cuantos; i++) {
        const dx = [0, 4, -3, 2, -5, 3][i % 6], a = y - i * 14;
        o += `<path class="tt-telon tt-frente" d="M${px(x + dx - rx)} ${py(a - 12)}V${py(a)}A${n(rx * s)} ${n(rx * 0.2 * s)} 0 0 0 ${px(x + dx + rx)} ${py(a)}V${py(a - 12)}Z"/>` + oval("tt-telon tt-cerca", x + dx, a - 12, rx, rx * 0.2);
      }
      return o + oval("tt-brasa tt-tenue", x + [0, 4, -3, 2, -5, 3][(cuantos - 1) % 6], y - (cuantos - 1) * 14 - 12, rx * 0.86, rx * 0.16);
    };
    const discos = pila(-344, 388, 9, 58) + pila(-296, 412, 4, 58);

    // ── la platina con el cuño de arriba: cae entera, abrazada a las columnas ─────────────────────────────────────────
    const manguito = (c) => caja("tt-frente", c - 66, -560, 132, 128, 10) + caja("tt-cerca", c - 78, -452, 156, 26, 6) + perno(c - 44, -486) + perno(c + 44, -486);
    const platina = caja("tt-cerca", -92, -1700, 184, 720) + caja("tt-frente", -120, -1090, 240, 60, 8)
      + caja("tt-cerca", -500, -1040, 1000, 584, 8) + manguito(-433) + manguito(433)
      + `<path class="tt-telon tt-frente" d="M${px(-214)} ${py(-456)}H${px(214)}L${px(188)} ${py(-430)}H${px(-188)}Z"/>` + perno(-160, -443, 7) + perno(160, -443, 7)
      + caja("tt-frente", -146, -430, 292, 25, 3) + `<path class="tt-trazo tt-encendido" d="M${px(-138)} ${py(-406)}H${px(138)}" opacity=".7"/>`;
    return [
      { id: "muro", fondo: 0.01, sombra: false, svg: `<rect class="tt-telon tt-silueta" x="${n(x0)}" y="${n(-3 * H)}" width="${n(x1 - x0)}" height="${n(10 * H)}"/>` },
      { id: "engrane-lado", fondo: 0.018, sombra: true, gira: { grados: 40, dur: 1.4, ...eje(-640, 20) }, svg: engrane(-640, 20, 176, 20, "tt-lejos") },
      { id: "engrane-bajo", fondo: 0.018, sombra: true, gira: { grados: -52, dur: 1.4, ...eje(318, 262) }, svg: engrane(318, 262, 132, 16, "tt-lejos") },
      { id: "tubos", fondo: 0.022, sombra: true, svg: tubos },
      { id: "engrane-alto", fondo: 0.026, sombra: true, gira: { grados: 64, dur: 1.4, ...eje(-292, -318) }, svg: engrane(-292, -318, 104, 14, "tt-lejos") },
      { id: "columnas", fondo: 0.036, sombra: true, svg: columnas },
      { id: "bancada", fondo: 0.036, sombra: true, svg: bancada },
      { id: "cuno-abajo", fondo: 0.036, sombra: true, svg: abajo },
      { id: "discos", fondo: 0.036, sombra: true, svg: discos },
      { id: "cuno-arriba", fondo: 0.036, sombra: true, entra: { de: [0, -760 * s], dur: 0.6 }, svg: platina },
    ];
  },
};
