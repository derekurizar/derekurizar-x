// Instrumento del teatrino: «conteo». Una cantidad se ve pieza por pieza: una retícula de discos de papel LISOS (sin
// dibujo ni letras) que se llena de uno en uno, en filas, hasta `n`, y queda quieta con su rótulo. Es 2D y vive en el
// centro del cuadro, entre el titular y los subtítulos.
// Contrato: arma(svg, datos, kit) → { upd(tau, m, visible) }  (m: ver instrumentos/regla.js; usa m.centro y m.radio).
//   · datos   { n: cuántos discos (10–120); valor: «104»; texto: «POR HABITANTE» }
// Los papeles van sobre el objeto, así que la retícula le deja lugar: con el objeto pequeño (radio ≤ 130 px) se alinea
// con él y le abre un hueco cuadrado de casillas enteras, donde cabe también un aro; ningún disco se pierde: los `n` se
// reparten en las demás. Si son pocos, se acomodan en la franja libre más grande a un lado del objeto. Con el objeto
// grande (`heroe`) no hay hueco posible y la retícula lo tapa: úsalo con una pose pequeña. El rótulo de un `aro` cruzaría
// los discos: mejor una pose de 160 a 260 px de diámetro, que no pide aro (TT7).
const NS = "http://www.w3.org/2000/svg";
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sale = (u) => 1 - Math.pow(1 - u, 3);
const LLENA = 2.2, CAE = 0.18;                                // s que tarda en llenarse, s que tarda un disco en caer
const TOPE = 92, DISCO = 0.41, AIRE = 18, CHICO = 130;        // px de casilla, radio/casilla, px libres junto al objeto, radio mayor con hueco

// n casillas dentro de la caja C = [x0, y0, x1, y1]: las columnas que dan el disco más grande con la última fila más llena
function suelta(n, C) {
  let mejor = null;
  for (let c = 1; c <= n; c++) {
    const f = Math.ceil(n / c), s = Math.min((C[2] - C[0]) / c, (C[3] - C[1]) / f, TOPE);
    const nota = s - (8 * (c * f - n)) / c - (f > c * 1.3 ? 20 : 0);
    if (!mejor || nota > mejor.nota) mejor = { c, f, s, nota, x: (C[0] + C[2] - c * s) / 2, y: (C[1] + C[3] - f * s) / 2, k: -1 };
  }
  return mejor;
}

// lo mismo con el objeto (centro o, radio r) en medio de una casilla y un hueco de (2k + 1)² casillas a su alrededor
function conHueco(n, C, o, r) {
  const a = [o[0] - C[0], C[2] - o[0], o[1] - C[1], C[3] - o[1]];   // lo libre a la izquierda, derecha, arriba y abajo
  let mejor = null;
  for (let k = 0; k <= 4; k++) for (let izq = k; izq <= 24; izq++) for (let der = k; der <= 24; der++) {
    const c = izq + der + 1, f = Math.ceil((n + (2 * k + 1) ** 2) / c);
    for (let sube = k; sube <= f - 1 - k; sube++) {
      const s = Math.min(a[0] / (izq + 0.5), a[1] / (der + 0.5), a[2] / (sube + 0.5), a[3] / (f - sube - 0.5), TOPE);
      if (s <= 0 || (k + 1 - DISCO) * s < r + AIRE) continue;       // el primer disco tocaría al objeto (o a su aro)
      const x = o[0] - (izq + 0.5) * s, y = o[1] - (sube + 0.5) * s;
      const corre = Math.hypot(x + (c * s - C[0] - C[2]) / 2, y + (f * s - C[1] - C[3]) / 2);
      const nota = s - (8 * (c * f - n - (2 * k + 1) ** 2)) / c - (f > c * 1.3 ? 20 : 0) - corre * 0.05;
      if (!mejor || nota > mejor.nota) mejor = { c, f, s, nota, x, y, k, i: izq, j: sube };
    }
  }
  return mejor;
}

function reparte(n, C, o, r) {
  let R = suelta(n, C);
  if (o && r <= CHICO && o[0] > C[0] && o[0] < C[2] && o[1] > C[1] && o[1] < C[3]) {
    const d = r + AIRE, lados = [[C[0], o[1] + d, C[2], C[3]], [C[0], C[1], C[2], o[1] - d], [C[0], C[1], o[0] - d, C[3]], [o[0] + d, C[1], C[2], C[3]]];
    const opciones = [conHueco(n, C, o, r), ...lados.filter((l) => l[2] > l[0] && l[3] > l[1]).map((l) => suelta(n, l))].filter(Boolean);
    R = opciones.reduce((a, b) => (b.nota > a.nota ? b : a));
  }
  const sitio = [];
  for (let q = 0; sitio.length < n; q++) {
    const i = q % R.c, j = Math.floor(q / R.c);
    if (R.k < 0 || Math.max(Math.abs(i - R.i), Math.abs(j - R.j)) > R.k) sitio.push([R.x + (i + 0.5) * R.s, R.y + (j + 0.5) * R.s]);
  }
  return { sitio, radio: R.s * DISCO, pie: Math.max(...sitio.map((p) => p[1])) + R.s / 2 };
}

export default {
  id: "conteo",
  arma(svg, datos, kit) {
    const n = Math.min(120, Math.max(10, Math.round(Number(datos.n) || 10))), Z = kit.zona;
    const valor = String(datos.valor || ""), texto = String(datos.texto || ""), hay = !!(valor || texto);
    const altoT = hay ? 86 : 0, techo = Z.tit_y + 2.2 * Z.tit_px, piso = Z.fin_marcas - 10 - altoT - (hay ? 18 : 0);
    const C = [Z.izq, techo, Z.der, piso], cx = (Z.izq + Z.der) / 2;
    const anchoV = valor.length * 33, anchoL = texto.length * 20, anchoT = anchoV + anchoL + (valor && texto ? 18 : 0) + 52;
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "tt-conteo");
    g.style.visibility = "hidden";
    g.innerHTML = `<g filter="url(#tt-som-papel)">${Array.from({ length: n }, () => `<circle class="tt-ficha" cx="0" cy="0" r="1"/>`).join("")}</g>
${hay ? `<g class="tt-tira" data-layout-allow-overlap><g filter="url(#tt-som-papel)"><rect class="tt-hoja" x="${(-anchoT / 2).toFixed(1)}" y="0" width="${anchoT.toFixed(1)}" height="${altoT}" rx="6"/></g>
<text class="tt-letrero" x="0" y="68"><tspan class="tt-valor">${kit.escapar(valor)}</tspan><tspan class="tt-rotulo"${valor ? ' dx="18"' : ""}>${kit.escapar(texto)}</tspan></text></g>` : ""}`;
    svg.appendChild(g);
    const discos = [...g.querySelectorAll(".tt-ficha")], tira = g.querySelector(".tt-tira");
    const cuando = (i) => (LLENA - CAE) * Math.pow(i / (n - 1), 0.85);   // arranca contable y se acelera
    return {
      upd(tau, m, visible) {
        g.style.visibility = visible ? "visible" : "hidden";
        if (!visible) return;
        const { sitio, radio, pie } = reparte(n, C, m.centro, m.radio);
        discos.forEach((d, i) => {
          const u = tau - cuando(i), k = sale(clamp01(u / CAE));
          d.style.visibility = u >= 0 ? "inherit" : "hidden";   // «inherit»: se va con su grupo
          if (u < 0) return;
          const [x, y] = sitio[i];
          d.setAttribute("r", (radio * (1.3 - 0.3 * k)).toFixed(2));
          d.setAttribute("transform", `translate(${x.toFixed(2)} ${(y - 26 * (1 - k)).toFixed(2)})`);
          d.style.opacity = clamp01(u / 0.06).toFixed(3);
        });
        if (!tira) return;
        const bajo = m.centro && m.radio <= CHICO ? m.centro[1] + m.radio + AIRE : 0;   // nunca encima del objeto
        const yT = Math.min(piso + 18, Math.max(pie, bajo) + 18);
        const e = sale(clamp01((tau - LLENA) / 0.3));
        tira.style.visibility = tau >= LLENA ? "inherit" : "hidden";
        tira.setAttribute("transform", `translate(${cx.toFixed(2)} ${(yT + 22 * (1 - e)).toFixed(2)}) rotate(${(-3 + 1.6 * e).toFixed(3)})`);
        tira.style.opacity = e.toFixed(3);
      },
    };
  },
};
