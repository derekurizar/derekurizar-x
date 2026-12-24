// Instrumento del teatrino: «regla», una regla de papel que mide un lado del objeto (de un ancla a otra). Con ella la
// cifra de tamaño se VE medida, no solo escrita. Es 2D: se apoya en dos puntos proyectados del objeto.
// Contrato de un instrumento: arma(svg, datos, kit) → { upd(tau, m, visible) }, con m = { ancla(nombre) → [px, py] | null,
// centro: [px, py], radio: px, zoom }.
//   · datos   { de, a: nombres de ancla del objeto; texto: «10 cm»; separa: px por debajo de la arista }
// Entra desplegándose de un extremo al otro y queda quieta.
const NS = "http://www.w3.org/2000/svg";
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sale = (u) => 1 - Math.pow(1 - u, 3);

export default {
  id: "regla",
  arma(svg, datos, kit) {
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "tt-regla");
    g.style.visibility = "hidden";
    const rayas = Array.from({ length: 11 }, (_, i) => `<line class="tt-raya" data-i="${i}" x1="0" y1="0" x2="0" y2="0"/>`).join("");
    g.innerHTML = `<g filter="url(#tt-som-papel)"><rect class="tt-hoja" x="0" y="0" width="0" height="26" rx="3"/></g>${rayas}<text class="tt-rotulo" x="0" y="0">${kit.escapar(datos.texto || "")}</text>`;
    svg.appendChild(g);
    const papel = g.querySelector(".tt-hoja"), marcas = [...g.querySelectorAll(".tt-raya")], rotulo = g.querySelector(".tt-rotulo");
    return {
      upd(tau, m, visible) {
        const a = m.ancla(datos.de), b = m.ancla(datos.a), ok = visible && a && b;
        g.style.visibility = ok ? "visible" : "hidden";
        if (!ok) return;
        const largo = Math.hypot(b[0] - a[0], b[1] - a[1]), giro = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
        const alto = 26 * Math.min(1.6, Math.max(0.7, m.zoom)), sep = (datos.separa || 34) * Math.min(1.6, Math.max(0.7, m.zoom)), k = sale(clamp01(tau / 0.45));
        g.setAttribute("transform", `translate(${a[0].toFixed(2)} ${a[1].toFixed(2)}) rotate(${giro.toFixed(3)}) translate(0 ${sep.toFixed(2)})`);
        papel.setAttribute("width", (largo * k).toFixed(2)); papel.setAttribute("height", alto.toFixed(2));
        marcas.forEach((r, i) => {
          const x = largo * i / 10, puesta = x <= largo * k + 0.5;
          r.style.visibility = puesta ? "inherit" : "hidden";   // «inherit»: se va con su grupo
          r.setAttribute("x1", x.toFixed(2)); r.setAttribute("x2", x.toFixed(2)); r.setAttribute("y2", (alto * (i % 5 ? 0.42 : 0.7)).toFixed(2));
        });
        rotulo.style.opacity = clamp01((tau - 0.35) / 0.2).toFixed(3);
        rotulo.setAttribute("x", (largo + 18).toFixed(2)); rotulo.setAttribute("y", (alto * 0.5 + 14).toFixed(2));
      },
    };
  },
};
