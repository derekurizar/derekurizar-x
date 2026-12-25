// Mundo del teatrino: «congreso», un hemiciclo visto de frente, desde el estrado: un arco alto al fondo, cinco filas
// curvas de curules vacías en gradería que suben una tras otra, y el estrado donde se apoya el objeto. Genérico: sin
// personas, banderas ni emblemas. Está hecho para objetos/moneda1q en su pose `heroe`: las filas la rodean por los lados.
// La franja del titular queda sobre la pared lisa (el arco cierra debajo) y la de los subtítulos, sobre el piso.
// Los `fondo` van bajos a propósito (como en mundos/estudio.js): así la superficie sigue bajo la moneda al pasar de pose.
// Contrato: telones(W, H, kit) → [{ id, fondo, sombra, svg, entra?, gira? }]  (ver mundos/orbita.js).
export default {
  id: "congreso",
  referencia: "heroe",
  telones(W, H, kit) {
    const s = H / 1920, Z = kit.zona, X = W * 0.487, Y = Z.centro_y + H * 0.1927, n = (v) => v.toFixed(1);   // Y: donde la moneda toca el estrado
    const x0 = -3 * W, x1 = 4 * W, hondo = 7 * H, piso = Y - 34 * s;
    const p = (clase, d, mas = "") => `<path class="tt-telon ${clase}" d="${d}"${mas}/>`;
    const caja = (clase, x, y, w, h, rx = 0, mas = "") => `<rect class="tt-telon ${clase}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(rx)}"${mas}/>`;
    const raya = (d, mas = "") => `<path class="tt-trazo" d="${d}"${mas}/>`;

    // ── el arco: una hoja con su hueco, dovelas, clave e impostas ─────────────────────────────────────────────────────
    const R = W * 0.425, g = 58 * s, clave = Z.tit_y + 2.35 * Z.tit_px, yc = clave + R, en = (k, a) => `${n(X + k * Math.cos(a))} ${n(yc - k * Math.sin(a))}`;
    const medio = (k, y) => `M${n(X - k)} ${n(y)}V${n(yc)}A${n(k)} ${n(k)} 0 0 1 ${n(X + k)} ${n(yc)}V${n(y)}Z`;
    let dovelas = "";
    for (let i = 1; i < 18; i++) dovelas += `M${en(R - g, (i * Math.PI) / 18)}L${en(R, (i * Math.PI) / 18)}`;
    const arco = p("tt-cerca", medio(R, Y + 300 * s)) + raya(dovelas, ' opacity=".3"') + p("tt-silueta", medio(R - g, Y + 300 * s))
      + p("tt-lejos", medio(R - g - 26 * s, Y + 300 * s), ' opacity=".5"')
      + [-1, 1].map((k) => caja("tt-frente", X + k * (R - g / 2) - g * 0.72, yc - 13 * s, g * 1.44, 30 * s, 4 * s)).join("")
      + p("tt-frente", `M${en(R - g - 10 * s, Math.PI / 2 + 0.055)}L${en(R + 12 * s, Math.PI / 2 + 0.075)}L${en(R + 12 * s, Math.PI / 2 - 0.075)}L${en(R - g - 10 * s, Math.PI / 2 - 0.055)}Z`);
    // el resto de la pared: pilastras lisas a los lados, para el 4:5 y para las poses que abren el cuadro
    let pilastras = "";
    for (const k of [-3, -2, -1, 1, 2, 3]) pilastras += caja("tt-cerca", X + k * (R + 150 * s) - 30 * s, clave + 40 * s, 60 * s, 1400 * s, 0, ' opacity=".6"');

    // ── una curul vista de frente: respaldo redondeado, su cojín y los dos brazos ──────────────────────────────────────
    const curul = (x, y, w, giro, tono, cojin) => {
      const a = (w * giro) / 2, h = w * 1.16;
      return p(tono, `M${n(x - a)} ${n(y)}V${n(y - h * 0.62)}Q${n(x - a)} ${n(y - h)} ${n(x)} ${n(y - h)}Q${n(x + a)} ${n(y - h)} ${n(x + a)} ${n(y - h * 0.62)}V${n(y)}Z`)
        + p(cojin, `M${n(x - a * 0.62)} ${n(y)}V${n(y - h * 0.56)}Q${n(x - a * 0.62)} ${n(y - h * 0.82)} ${n(x)} ${n(y - h * 0.82)}Q${n(x + a * 0.62)} ${n(y - h * 0.82)} ${n(x + a * 0.62)} ${n(y - h * 0.56)}V${n(y)}Z`, ' opacity=".8"')
        + [-1, 1].map((k) => caja(tono, x + k * a - w * 0.09, y - h * 0.42, w * 0.18, h * 0.42, w * 0.07)).join("");
    };

    // ── las filas: de la más lejana (arriba, abierta) a la más cercana; cada una es su grada con las curules encima ────
    const filas = [
      { rx: 0.69, ry: 560, w: 44, fondo: 0.018 }, { rx: 0.605, ry: 462, w: 51, fondo: 0.022 }, { rx: 0.52, ry: 364, w: 59, fondo: 0.026 },
      { rx: 0.435, ry: 264, w: 68, fondo: 0.03 }, { rx: 0.35, ry: 160, w: 78, fondo: 0.033 },
    ];
    const telon = filas.map((F, k) => {
      const rx = F.rx * W, ry = F.ry * s, w = F.w * s, paso = w * 1.3, punto = (a) => [X + rx * Math.cos(a), piso - ry * Math.sin(a)];
      const pasillos = [0.62, Math.PI - 0.62, 1.2, Math.PI - 1.2];
      // las curules, a un paso parejo medido sobre la curva, desde el centro hacia los dos lados
      const lado = (sentido) => {
        const L = []; let a = Math.PI / 2, falta = paso / 2, [px, py] = punto(a);
        for (let i = 0; i < 4000 && a > 0.03 && a < Math.PI - 0.03; i++) {
          a += sentido * 0.002; const [qx, qy] = punto(a); falta -= Math.hypot(qx - px, qy - py); [px, py] = [qx, qy];
          if (falta <= 0) { L.push([a, qx, qy]); falta += paso; }
        }
        return L;
      };
      const sillas = [...lado(1), ...lado(-1)].filter(([a]) => pasillos.every((q) => Math.abs(q - a) * rx > w * 0.62)).sort((a, b) => a[2] - b[2]);
      const curules = sillas.map(([a, x, y]) => curul(x, y + w * 0.3, w, 0.94 - 0.24 * Math.abs(Math.cos(a)), k > 2 ? "tt-frente" : "tt-cerca", k > 2 ? "tt-cerca" : "tt-lejos")).join("");
      const curva = (dy, dx = 0) => `M${n(X - rx + dx)} ${n(piso)}V${n(piso + dy)}A${n(rx - dx)} ${n(ry)} 0 0 1 ${n(X + rx - dx)} ${n(piso + dy)}V${n(piso)}`;
      const grada = p(k % 2 ? "tt-silueta" : "tt-lejos", `M${n(X - rx)} ${n(piso + 500 * s)}V${n(piso)}A${n(rx)} ${n(ry)} 0 0 1 ${n(X + rx)} ${n(piso)}V${n(piso + 500 * s)}Z`);
      return { id: `fila-${k + 1}`, fondo: F.fondo, sombra: true, entra: { de: [0, ry + 150 * s], dur: 0.5 + 0.17 * k },
        svg: curules + grada + raya(curva(w * 0.3), ' opacity=".3"') };
    });

    // ── el estrado: la tarima donde se apoya la moneda, con dos micrófonos de cuello, y el piso ────────────────────────
    const micro = (k) => {
      const mx = X + k * 316 * s, my = Y - 8 * s;
      return `<ellipse class="tt-telon tt-frente" cx="${n(mx)}" cy="${n(my)}" rx="${n(30 * s)}" ry="${n(8 * s)}"/>`
        + raya(`M${n(mx)} ${n(my - 4 * s)}C${n(mx)} ${n(my - 74 * s)} ${n(mx + k * 34 * s)} ${n(my - 84 * s)} ${n(mx + k * 18 * s)} ${n(my - 138 * s)}`)
        + `<ellipse class="tt-telon tt-frente" cx="${n(mx + k * 14 * s)}" cy="${n(my - 152 * s)}" rx="${n(11 * s)}" ry="${n(19 * s)}" transform="rotate(${-k * 16} ${n(mx + k * 14 * s)} ${n(my - 152 * s)})"/>`;
    };
    const tarima = p("tt-cerca", `M${n(X - 372 * s)} ${n(Y - 36 * s)}H${n(X + 372 * s)}L${n(X + 420 * s)} ${n(Y + 34 * s)}H${n(X - 420 * s)}Z`)
      + caja("tt-frente", X - 420 * s, Y + 34 * s, 840 * s, 18 * s)
      + `<ellipse class="tt-telon tt-silueta" cx="${n(X + 8 * s)}" cy="${n(Y - 2 * s)}" rx="${n(190 * s)}" ry="${n(20 * s)}" opacity=".7"/>`;
    return [
      { id: "pared", fondo: 0.01, sombra: false, svg: caja("tt-lejos", x0, -3 * H, x1 - x0, 10 * H) + pilastras },
      { id: "arco", fondo: 0.014, sombra: true, svg: arco },
      ...telon,
      { id: "piso", fondo: 0.036, sombra: true, svg: caja("tt-silueta", x0, piso, x1 - x0, hondo) },
      { id: "estrado", fondo: 0.036, sombra: true, svg: tarima + micro(-1) + micro(1) },
    ];
  },
};
