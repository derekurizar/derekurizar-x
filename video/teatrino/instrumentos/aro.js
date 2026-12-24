// Instrumento del teatrino: «aro», el aro de foco. Cuando el objeto queda diminuto frente a su mundo, el aro dice dónde
// está; lleva una guía y un rótulo corto. Es 2D y sigue al centro proyectado del objeto.
// Contrato: arma(svg, datos, kit) → { upd(tau, m, visible) }  (m: ver instrumentos/regla.js).
//   · datos   { texto: rótulo; margen: px entre el objeto y el aro; lado: "izq" | "der" }
// Entra trazándose y queda quieto.
const NS = "http://www.w3.org/2000/svg";
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sale = (u) => 1 - Math.pow(1 - u, 3);

export default {
  id: "aro",
  arma(svg, datos, kit) {
    const g = document.createElementNS(NS, "g"), izq = (datos.lado || "izq") === "izq";
    g.setAttribute("class", izq ? "tt-aro" : "tt-aro tt-der");
    g.style.visibility = "hidden";
    g.innerHTML = `<circle cx="0" cy="0" r="0"/><line x1="0" y1="0" x2="0" y2="0"/><text x="0" y="0">${kit.escapar(datos.texto || "")}</text>`;
    svg.appendChild(g);
    const aro = g.querySelector("circle"), guia = g.querySelector("line"), rotulo = g.querySelector("text");
    return {
      upd(tau, m, visible) {
        g.style.visibility = visible ? "visible" : "hidden";
        if (!visible) return;
        const r = Math.max(46, m.radio + (datos.margen || 18)), largo = 2 * Math.PI * r, k = sale(clamp01(tau / 0.4)), s = izq ? -1 : 1;
        g.setAttribute("transform", `translate(${m.centro[0].toFixed(2)} ${m.centro[1].toFixed(2)})`);
        aro.setAttribute("r", r.toFixed(2));
        aro.setAttribute("stroke-dasharray", `${(largo * k).toFixed(2)} ${largo.toFixed(2)}`);
        aro.setAttribute("transform", "rotate(-90)");
        const x0 = s * r * 0.94, y0 = r * 0.34, x1 = s * (r + 96), y1 = r * 0.34 + 34, q = clamp01((tau - 0.3) / 0.3);
        guia.setAttribute("x1", x0.toFixed(2)); guia.setAttribute("y1", y0.toFixed(2));
        guia.setAttribute("x2", (x0 + (x1 - x0) * q).toFixed(2)); guia.setAttribute("y2", (y0 + (y1 - y0) * q).toFixed(2));
        rotulo.style.opacity = clamp01((tau - 0.5) / 0.2).toFixed(3);
        rotulo.setAttribute("x", (x1 + s * 14).toFixed(2)); rotulo.setAttribute("y", (y1 + 8).toFixed(2));
      },
    };
  },
};
