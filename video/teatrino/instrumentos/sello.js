// Instrumento del teatrino: «sello». Un sello de tinta que queda estampado junto al objeto cuando la voz dice el año
// o la palabra: entra de golpe (de grande a su tamaño) y se queda quieto. Es 2D; se coloca respecto al centro
// proyectado del objeto y nunca sale de la zona segura.
// Contrato: arma(svg, datos, kit) → { upd(tau, m, visible) }  (m: ver instrumentos/regla.js).
//   · datos   { texto, sub, lugar: "arriba-der" | "arriba-izq" | "abajo-der" | "abajo-izq" }
const NS = "http://www.w3.org/2000/svg";
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sale = (u) => 1 - Math.pow(1 - u, 3);

export default {
  id: "sello",
  arma(svg, datos, kit) {
    const texto = String(datos.texto || ""), sub = String(datos.sub || ""), Z = kit.zona;
    const ancho = Math.max(210, texto.length * 50 + 70, sub.length * 14.5 + 60), alto = sub ? 168 : 128;
    const lugar = datos.lugar || "abajo-der", sx = lugar.endsWith("izq") ? -1 : 1, sy = lugar.startsWith("arriba") ? -1 : 1;
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "tt-sello");
    g.style.visibility = "hidden";
    g.innerHTML = `<g class="tt-tinta" data-layout-allow-overlap><rect class="tt-marco" x="${-ancho / 2}" y="${-alto / 2}" width="${ancho}" height="${alto}" rx="16"/>
<rect class="tt-filete" x="${-ancho / 2 + 11}" y="${-alto / 2 + 11}" width="${ancho - 22}" height="${alto - 22}" rx="9"/>
<text class="tt-grande" x="0" y="${sub ? 14 : 32}">${kit.escapar(texto)}</text>${sub ? `<text class="tt-chico" x="0" y="54">${kit.escapar(sub)}</text>` : ""}</g>`;
    svg.appendChild(g);
    const tinta = g.querySelector(".tt-tinta");
    return {
      upd(tau, m, visible) {
        g.style.visibility = visible ? "visible" : "hidden";
        if (!visible) return;
        const lejos = m.radio * 0.78 + 40;
        const x = Math.min(Z.der - ancho / 2 - 6, Math.max(Z.izq + ancho / 2 + 6, m.centro[0] + sx * (lejos + ancho * 0.36)));
        const y = Math.min(Z.fin_marcas - alto / 2 - 14, Math.max(Z.tit_y + 0.17 * Z.H + alto / 2, m.centro[1] + sy * (lejos + alto * 0.3)));
        const k = sale(clamp01(tau / 0.18));
        g.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
        tinta.setAttribute("transform", `rotate(${-8 * sx}) scale(${(1.7 - 0.7 * k).toFixed(4)})`);
        tinta.style.opacity = clamp01(tau / 0.1).toFixed(3);
      },
    };
  },
};
