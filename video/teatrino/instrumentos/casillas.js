// Instrumento del teatrino: «casillas». Una lista de N cosas son N casillas de papel en fila, bajo el objeto: cada una
// cae y se marca cuando la voz dice su palabra, y se queda. Es 2D y no sigue al objeto: vive en la franja libre entre
// el objeto y los subtítulos (dentro de la zona segura).
// Contrato: arma(svg, datos, kit) → { upd(tau, m, visible) }  (m: ver instrumentos/regla.js).
//   · datos   { items: [{ texto }], tiempos: [segundos desde que entra el instrumento, uno por casilla] }
//             (los tiempos los resuelve scripts/teatrino.py con el `dice` de cada casilla)
const NS = "http://www.w3.org/2000/svg";
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sale = (u) => 1 - Math.pow(1 - u, 3);

function renglones(texto, max) {                             // a lo más dos renglones, cortando entre palabras
  const out = [""];
  for (const w of String(texto).split(/\s+/)) {
    const k = out.length - 1;
    if (!out[k] || (out[k] + " " + w).length <= max) out[k] = out[k] ? out[k] + " " + w : w;
    else if (out.length < 2) out.push(w);
    else out[k] += " " + w;
  }
  return out;
}

export default {
  id: "casillas",
  arma(svg, datos, kit) {
    const items = datos.items || [], n = Math.max(1, items.length), Z = kit.zona;
    const hueco = 18, ancho = Math.min(250, (Z.der - Z.izq - hueco * (n - 1)) / n), alto = 156;
    const total = ancho * n + hueco * (n - 1), x0 = (Z.izq + Z.der) / 2 - total / 2, y0 = Z.fin_marcas - alto - 10;
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "tt-casillas");
    g.style.visibility = "hidden";
    g.innerHTML = items.map((it, i) => {
      const lineas = renglones(it.texto || "", Math.max(6, Math.floor(ancho / 13.5)));
      const y1 = lineas.length === 2 ? 104 : 118;
      return `<g class="tt-casilla" data-i="${i}"><g filter="url(#tt-som-papel)"><rect class="tt-hoja" x="0" y="0" width="${ancho.toFixed(1)}" height="${alto}" rx="6"/></g>
<rect class="tt-cuadro" x="${(ancho / 2 - 21).toFixed(1)}" y="20" width="42" height="42" rx="5"/>
<path class="tt-marca" d="M${(ancho / 2 - 12).toFixed(1)} 42 l9 10 l17 -22" pathLength="1"/>
${lineas.map((l, k) => `<text class="tt-rotulo" x="${(ancho / 2).toFixed(1)}" y="${y1 + k * 34}">${kit.escapar(l)}</text>`).join("")}</g>`;
    }).join("");
    svg.appendChild(g);
    const cajas = [...g.querySelectorAll(".tt-casilla")], marcas = cajas.map((c) => c.querySelector(".tt-marca"));
    const tiempos = datos.tiempos || items.map((_, i) => i * 0.5);
    return {
      upd(tau, m, visible) {
        g.style.visibility = visible ? "visible" : "hidden";
        if (!visible) return;
        cajas.forEach((c, i) => {
          const u = tau - tiempos[i], k = sale(clamp01(u / 0.32));
          c.style.visibility = u >= 0 ? "inherit" : "hidden";   // «inherit»: se va con su grupo
          c.setAttribute("transform", `translate(${(x0 + i * (ancho + hueco)).toFixed(2)} ${(y0 - (1 - k) * 46).toFixed(2)}) rotate(${((1 - k) * (i % 2 ? 5 : -5)).toFixed(3)} ${(ancho / 2).toFixed(1)} ${alto / 2})`);
          marcas[i].setAttribute("stroke-dasharray", `${clamp01((u - 0.22) / 0.2).toFixed(3)} 1`);
        });
      },
    };
  },
};
