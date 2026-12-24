// Papel del teatrino: «etiqueta», la etiqueta de archivo que cuelga del objeto con un hilo. Es 2D: siempre de frente,
// solo se traslada, gira y escala. El nombre de un objeto real va aquí, en papel, nunca pintado sobre el objeto.
// Contrato de un papel: arma(svg, datos, kit) → { upd(tau, ancla, zoom, visible) }.
//   · datos   { lineas: [kicker, nombre, pie], hilo: px }  (cualquiera de las tres líneas puede faltar)
//   · tau     segundos desde que entra; ancla = [px, py] del punto del objeto en este cuadro; zoom = cuánto más grande
//             se ve el objeto que en la pose de referencia.
// Entra de un corte en su ancla, cae con el hilo y se mece como un péndulo amortiguado hasta quedar quieta.
const NS = "http://www.w3.org/2000/svg";
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sale = (u) => 1 - Math.pow(1 - u, 3);
const suave = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };

export default {
  id: "etiqueta",
  arma(svg, datos, kit) {
    const [kicker, nombre, pie] = datos.lineas || [], esc = kit.escapar;
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "tt-etiqueta");
    g.style.visibility = "hidden";
    g.innerHTML = `<line class="tt-hilo" x1="0" y1="0" x2="0" y2="0"/>
<g class="tt-tarjeta" data-layout-allow-overlap>
<g filter="url(#tt-som-papel)"><path class="tt-hoja" d="M-132 8 L-100 -24 H100 L132 8 V168 H-132 Z"/></g>
<circle class="tt-ojal" cx="0" cy="4" r="10"/><circle class="tt-ojal-aro" cx="0" cy="4" r="15"/>
${kicker ? `<text class="tt-mono" x="0" y="54">${esc(kicker)}</text>` : ""}
${nombre ? `<text class="tt-nombre" x="0" y="${kicker ? 115 : 100}">${esc(nombre)}</text>` : ""}
${pie ? `<text class="tt-mono" x="0" y="149">${esc(pie)}</text>` : ""}
</g>`;
    svg.appendChild(g);
    const hilo = g.querySelector(".tt-hilo"), tarjeta = g.querySelector(".tt-tarjeta"), largoHilo = datos.hilo || 130;
    return {
      upd(tau, ancla, zoom, visible) {
        g.style.visibility = visible && ancla ? "visible" : "hidden";
        if (!visible || !ancla) return;
        const largo = largoHilo * zoom * sale(clamp01(tau / 0.5));
        const amplitud = 34 * Math.exp(-1.7 * tau) * (1 - suave(1.9, 2.7, tau)), fase = 2 * Math.PI * 0.9 * tau;
        g.setAttribute("transform", `translate(${ancla[0].toFixed(2)} ${ancla[1].toFixed(2)}) rotate(${(amplitud * Math.cos(fase)).toFixed(3)})`);
        hilo.setAttribute("y2", largo.toFixed(2));
        tarjeta.setAttribute("transform", `translate(0 ${largo.toFixed(2)}) rotate(${(-5 + 0.4 * amplitud * Math.cos(fase - 0.9)).toFixed(3)}) scale(${zoom.toFixed(4)})`);
      },
    };
  },
};
