// Mundo del teatrino: «tienda», el mostrador de una tienda de barrio: estantes con siluetas de productos (sin marca ni
// letras), un foco que cuelga con su cono de luz tenue, una balanza de reloj, un frasco y el mostrador donde se apoya el
// objeto. Sin personas. Está hecho para objetos/moneda1q en su pose `heroe`: su borde de abajo toca la tabla.
// La franja del titular queda sobre la pared lisa (los estantes empiezan debajo) y la de los subtítulos, sobre el frente.
// Los `fondo` van bajos a propósito (como en mundos/estudio.js): así la superficie sigue bajo la moneda al pasar de pose.
// Contrato: telones(W, H, kit) → [{ id, fondo, sombra, svg, entra?, gira? }]  (ver mundos/orbita.js).
export default {
  id: "tienda",
  referencia: "heroe",
  telones(W, H, kit) {
    const s = H / 1920, Z = kit.zona, r = kit.azar(1996), n = (v) => v.toFixed(1);
    const X = W * 0.487, Y = Z.centro_y + H * 0.1927;            // donde la moneda toca la tabla, en los dos formatos
    const x0 = -3 * W, x1 = 4 * W, hondo = 7 * H;
    const p = (clase, d, mas = "") => `<path class="tt-telon ${clase}" d="${d}"${mas}/>`;
    const caja = (clase, x, y, w, h, rx = 0, mas = "") => `<rect class="tt-telon ${clase}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(rx)}"${mas}/>`;
    const disco = (clase, x, y, rad, mas = "") => `<circle class="${clase}" cx="${n(x)}" cy="${n(y)}" r="${n(rad)}"${mas}/>`;
    const raya = (d, mas = "") => `<path class="tt-trazo" d="${d}"${mas}/>`;

    // ── los productos: cada uno, una silueta sobre su tabla (x = centro, y = la tabla, w × h) ─────────────────────────
    const producto = {
      botella(t, x, y, w, h) {
        const a = w / 2, c = w * 0.17;
        return p(t, `M${n(x - a)} ${n(y)}V${n(y - h * 0.5)}C${n(x - a)} ${n(y - h * 0.68)} ${n(x - c)} ${n(y - h * 0.66)} ${n(x - c)} ${n(y - h * 0.8)}V${n(y - h * 0.93)}H${n(x + c)}V${n(y - h * 0.8)}C${n(x + c)} ${n(y - h * 0.66)} ${n(x + a)} ${n(y - h * 0.68)} ${n(x + a)} ${n(y - h * 0.5)}V${n(y)}Z`)
          + caja(t, x - c * 1.35, y - h, c * 2.7, h * 0.08, 2) + caja("tt-silueta", x - a, y - h * 0.42, w, h * 0.24, 0, ' opacity=".75"');
      },
      lata(t, x, y, w, h) {
        return caja(t, x - w / 2, y - h, w, h, 7 * s) + caja("tt-silueta", x - w / 2, y - h * 0.76, w, h * 0.5, 0, ' opacity=".75"')
          + raya(`M${n(x - w * 0.4)} ${n(y - h * 0.9)}H${n(x + w * 0.4)}`, ' opacity=".28"');
      },
      bolsa(t, x, y, w, h) {
        const a = w / 2, k = 6, d = [];
        for (let i = 0; i <= k; i++) d.push(`${n(x - a * 0.86 + (w * 0.86 * i) / k)} ${n(y - h + (i % 2 ? 0 : 7 * s))}`);
        return p(t, `M${n(x - a * 0.84)} ${n(y)}Q${n(x - a * 1.12)} ${n(y - h * 0.45)} ${n(x - a * 0.86)} ${n(y - h * 0.86)}L${d.join("L")}L${n(x + a * 0.86)} ${n(y - h * 0.86)}Q${n(x + a * 1.12)} ${n(y - h * 0.45)} ${n(x + a * 0.84)} ${n(y)}Z`)
          + raya(`M${n(x - a * 0.86)} ${n(y - h * 0.86)}H${n(x + a * 0.86)}`, ' opacity=".28"') + disco("tt-telon tt-silueta", x, y - h * 0.42, w * 0.27, ' opacity=".75"');
      },
      caja(t, x, y, w, h) {
        return caja(t, x - w / 2, y - h, w, h) + caja("tt-silueta", x - w * 0.5, y - h * 0.72, w * 0.74, h * 0.34, 0, ' opacity=".75"')
          + raya(`M${n(x + w * 0.24)} ${n(y - h)}V${n(y)}`, ' opacity=".24"');
      },
      carton(t, x, y, w, h) {
        const a = w / 2;
        return p(t, `M${n(x - a)} ${n(y)}V${n(y - h * 0.74)}L${n(x - a * 0.62)} ${n(y - h * 0.92)}V${n(y - h)}H${n(x + a * 0.62)}V${n(y - h * 0.92)}L${n(x + a)} ${n(y - h * 0.74)}V${n(y)}Z`)
          + raya(`M${n(x - a)} ${n(y - h * 0.74)}H${n(x + a)}M${n(x - a * 0.62)} ${n(y - h * 0.92)}H${n(x + a * 0.62)}`, ' opacity=".26"');
      },
    };
    const medidas = { botella: [46, 0.84], lata: [54, 0.5], bolsa: [82, 0.66], caja: [74, 0.72], carton: [60, 0.7] };   // [ancho, alto en partes del entrepaño]

    // ── los estantes: desde debajo del titular hasta el mostrador ──────────────────────────────────────────────────────
    const cima = Z.tit_y + 2.35 * Z.tit_px, filas = 4, grueso = 15 * s, fin = Y - 40 * s, u = (fin - cima - 26 * s) / filas;
    const e0 = -0.6 * W, e1 = 1.6 * W, tipos = Object.keys(medidas), parales = [-2, -1, 0, 1, 2].map((k) => X + k * 620 * s);
    let mueble = caja("tt-silueta", e0, cima, e1 - e0, fin - cima + 200 * s), cosas = "", tablas = "";
    for (let i = 0; i < filas; i++) {
      const y = cima + 26 * s + (i + 1) * u - grueso;
      let x = e0 + 30 * s, previo = -1;
      while (x < e1 - 120 * s) {
        let q = Math.floor(r() * tipos.length); if (q === previo) q = (q + 1) % tipos.length; previo = q;
        const [w0, alto] = medidas[tipos[q]], w = w0 * s * (0.92 + 0.2 * r()), h = (u - grueso) * alto * (0.9 + 0.16 * r());
        const cuantos = 2 + Math.floor(r() * 3), largo = cuantos * (w + 7 * s), tono = r() < 0.36 ? "tt-frente" : r() < 0.6 ? "tt-cerca" : "tt-lejos";
        const paral = parales.find((q) => x < q + 16 * s && x + largo > q - 16 * s);      // un grupo no queda detrás de un parante
        if (paral !== undefined) x = paral + 20 * s;
        for (let j = 0; j < cuantos; j++) { cosas += producto[tipos[q]](tono, x + w / 2, y, w, h); x += w + 7 * s; }
        x += (16 + 26 * r()) * s;
      }
      tablas += caja("tt-cerca", e0, y, e1 - e0, grueso);
    }
    for (const q of parales) tablas += caja("tt-cerca", q - 10 * s, cima, 20 * s, fin - cima + 200 * s);
    tablas += caja("tt-frente", e0, cima - 12 * s, e1 - e0, 30 * s);

    // ── el foco: cuelga a la derecha, fuera de la columna del titular, y su luz cae sobre el mostrador ─────────────────
    const lx = X + 392 * s, ly = cima + 128 * s, suelo = Y - 40 * s;
    const cono = (a, b, o) => {                                   // sigue detrás del mostrador: al entrar no se le ve el corte de abajo
      const baja = suelo + 840 * s, c = a + ((b - a) * (baja - ly)) / (suelo + 40 * s - ly);
      return `<path class="tt-brasa tt-tenue" opacity="${o}" d="M${n(lx - a * s)} ${n(ly)}H${n(lx + a * s)}L${n(lx + c * s)} ${n(baja)}H${n(lx - c * s)}Z"/>`;
    };
    const luz = cono(74, 330, 0.26) + cono(56, 236, 0.28) + cono(36, 138, 0.3);
    const foco = `<path class="tt-trazo" d="M${n(lx)} ${n(-3 * H)}V${n(ly - 96 * s)}"/>`
      + disco("tt-brasa tt-tenue", lx, ly + 10 * s, 46 * s) + disco("tt-brasa", lx, ly + 8 * s, 25 * s)
      + caja("tt-cerca", lx - 14 * s, ly - 100 * s, 28 * s, 34 * s, 5 * s)
      + p("tt-frente", `M${n(lx - 24 * s)} ${n(ly - 70 * s)}H${n(lx + 24 * s)}C${n(lx + 34 * s)} ${n(ly - 34 * s)} ${n(lx + 84 * s)} ${n(ly - 30 * s)} ${n(lx + 88 * s)} ${n(ly)}H${n(lx - 88 * s)}C${n(lx - 84 * s)} ${n(ly - 30 * s)} ${n(lx - 34 * s)} ${n(ly - 34 * s)} ${n(lx - 24 * s)} ${n(ly - 70 * s)}Z`);

    // ── la balanza de reloj, en la esquina libre de la izquierda; en su platón, tres frutas ───────────────────────────
    const bx = Math.max(128 * s, (X - 262 * s) / 2), by = Y - 14 * s, ry = by - 126 * s, marcas = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI, k = i % 3 ? 0.84 : 0.72;
      marcas.push(`M${n(bx + 58 * s * k * Math.sin(a))} ${n(ry - 58 * s * k * Math.cos(a))}L${n(bx + 58 * s * 0.94 * Math.sin(a))} ${n(ry - 58 * s * 0.94 * Math.cos(a))}`);
    }
    const balanza = [[-52, 34], [6, 40], [60, 32]].map(([dx, k]) => disco("tt-telon tt-cerca", bx + dx * s, by - (262 + k * 0.62) * s, k * s)).join("")
      + caja("tt-cerca", bx - 17 * s, by - 244 * s, 34 * s, 50 * s)
      + p("tt-frente", `M${n(bx - 126 * s)} ${n(by - 272 * s)}H${n(bx + 126 * s)}C${n(bx + 112 * s)} ${n(by - 246 * s)} ${n(bx + 76 * s)} ${n(by - 232 * s)} ${n(bx + 44 * s)} ${n(by - 230 * s)}H${n(bx - 44 * s)}C${n(bx - 76 * s)} ${n(by - 232 * s)} ${n(bx - 112 * s)} ${n(by - 246 * s)} ${n(bx - 126 * s)} ${n(by - 272 * s)}Z`)
      + p("tt-frente", `M${n(bx - 96 * s)} ${n(by - 22 * s)}L${n(bx - 74 * s)} ${n(by - 190 * s)}Q${n(bx - 72 * s)} ${n(by - 206 * s)} ${n(bx - 56 * s)} ${n(by - 206 * s)}H${n(bx + 56 * s)}Q${n(bx + 72 * s)} ${n(by - 206 * s)} ${n(bx + 74 * s)} ${n(by - 190 * s)}L${n(bx + 96 * s)} ${n(by - 22 * s)}Z`)
      + caja("tt-cerca", bx - 112 * s, by - 24 * s, 224 * s, 24 * s, 6 * s)
      + disco("tt-telon tt-silueta", bx, ry, 62 * s) + raya(marcas.join(""), ' opacity=".7"')
      + `<path class="tt-trazo tt-encendido" d="M${n(bx)} ${n(ry)}L${n(bx + 34 * s)} ${n(ry - 26 * s)}"/>` + disco("tt-brasa", bx, ry, 6 * s);

    // ── un frasco de dulces, al otro lado, bajo el foco ───────────────────────────────────────────────────────────────
    const fx = lx + 20 * s, fy = Y - 18 * s, dulces = [];
    for (let f = 0; f < 5; f++) for (let c = 0; c < 4 - (f % 2); c++) dulces.push(disco(r() < 0.45 ? "tt-brasa tt-tenue" : "tt-telon tt-frente", fx + (c * 32 - 48 + (f % 2) * 16) * s, fy - (22 + f * 27) * s, 14.5 * s));
    const frasco = caja("tt-cerca", fx - 70 * s, fy - 184 * s, 140 * s, 184 * s, 24 * s, ' opacity=".8"') + dulces.join("")
      + raya(`M${n(fx - 54 * s)} ${n(fy - 152 * s)}V${n(fy - 40 * s)}`, ' opacity=".35"') + caja("tt-frente", fx - 56 * s, fy - 214 * s, 112 * s, 32 * s, 8 * s)
      + disco("tt-telon tt-frente", fx, fy - 222 * s, 12 * s);

    // ── el mostrador: la tabla donde se apoya la moneda, su canto y el frente de duelas ────────────────────────────────
    const duelas = [];
    for (let k = -14; k <= 14; k++) duelas.push(`M${n(X + (k + 0.5) * 230 * s)} ${n(Y + 60 * s)}V${n(Y + 1500 * s)}`);
    const mostrador = caja("tt-silueta", x0, Y + 40 * s, x1 - x0, hondo) + p("tt-silueta", duelas.join(""), ' opacity=".5"')
      + caja("tt-cerca", x0, Y - 46 * s, x1 - x0, 82 * s) + caja("tt-frente", x0, Y + 36 * s, x1 - x0, 17 * s)
      + `<ellipse class="tt-telon tt-silueta" cx="${n(X + 8 * s)}" cy="${n(Y - 2 * s)}" rx="${n(190 * s)}" ry="${n(20 * s)}" opacity=".7"/>`;
    return [
      { id: "pared", fondo: 0.01, sombra: false, svg: caja("tt-lejos", x0, -3 * H, x1 - x0, 10 * H) },
      { id: "estantes", fondo: 0.02, sombra: true, svg: mueble + cosas + tablas },
      { id: "luz", fondo: 0.03, sombra: false, entra: { de: [0, -760 * s], dur: 0.9 }, svg: luz },
      { id: "foco", fondo: 0.03, sombra: true, entra: { de: [0, -760 * s], dur: 0.9 }, svg: foco },
      { id: "mostrador", fondo: 0.036, sombra: true, svg: mostrador },
      { id: "frasco", fondo: 0.036, sombra: true, svg: frasco },
      { id: "balanza", fondo: 0.036, sombra: true, entra: { de: [-440 * s, 0], dur: 0.8 }, svg: balanza },
    ];
  },
};
