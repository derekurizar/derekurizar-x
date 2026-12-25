// Instrumento del teatrino: «filtros». Un carrusel de papel con ventanas redondas, cada una de un tono distinto, que
// entra junto al lente del objeto, gira por pasos (una ventana tras otra delante del lente) y queda quieto. Es 2D; se
// coloca con el punto proyectado del lente y su tamaño sigue al zoom, con tope.
// Contrato: arma(svg, datos, kit) → { upd(tau, m, visible) }  (m: ver instrumentos/regla.js; usa m.ancla y m.zoom).
//   · datos   { ancla: el lente en el objeto; n: ventanas (2–4); texto: rótulo; lado: "izq" | "der" }
// Las ventanas son huecos de verdad en el papel: el lente se ve a través del tono que le toca.
const NS = "http://www.w3.org/2000/svg";
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sale = (u) => 1 - Math.pow(1 - u, 3);
const suave = (u) => u * u * (3 - 2 * u);
const ENTRA = 0.45, GIRO = 0.4, PAUSA = 0.25;                 // n = 4: 0.45 + 4 × 0.4 + 3 × 0.25 = 2.8 s
const R = 152, ORBITA = 88, VENTANA = 47;                     // px con zoom 1
const redonda = (x, y, r) => `M${(x - r).toFixed(2)} ${y.toFixed(2)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

export default {
  id: "filtros",
  arma(svg, datos, kit) {
    const n = Math.min(4, Math.max(2, Math.round(datos.n || 4))), s = datos.lado === "izq" ? -1 : 1, Z = kit.zona;
    const texto = String(datos.texto || ""), anchoT = texto.length * 19 + 44, paso = 360 / n;
    const talla = Math.sqrt(Z.H / 1920);                      // en 4:5 el objeto se ve más chico: el disco también
    // el disco va abajo y a un lado del lente: la ventana activa mira hacia el lente (arriba-izquierda si el disco va a la derecha)
    const mira = Math.atan2(-1, -s), ux = Math.cos(mira), uy = Math.sin(mira);
    const v = Array.from({ length: n }, (_, i) => { const a = mira - (i * 2 * Math.PI) / n; return [ORBITA * Math.cos(a), ORBITA * Math.sin(a)]; });
    const papel = redonda(0, 0, R) + v.map(([x, y]) => redonda(x, y, VENTANA)).join("");
    const muescas = Array.from({ length: 4 * n }, (_, i) => {
      const a = mira + ((i + 0.5) * Math.PI) / (2 * n), c = Math.cos(a), e = Math.sin(a);
      return `<line class="tt-muesca" x1="${(c * (R - 13)).toFixed(2)}" y1="${(e * (R - 13)).toFixed(2)}" x2="${(c * (R - 5)).toFixed(2)}" y2="${(e * (R - 5)).toFixed(2)}"/>`;
    }).join("");
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "tt-filtros");
    g.style.visibility = "hidden";
    g.innerHTML = `<g class="tt-carrusel" data-layout-allow-overlap><g class="tt-gira">
${v.map(([x, y], i) => `<circle class="tt-vidrio tt-v${i + 1}" cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${VENTANA + 1}"/>`).join("")}
<path class="tt-disco" fill-rule="evenodd" d="${papel}"/>${muescas}
<circle class="tt-eje" cx="0" cy="0" r="11"/></g>
<circle class="tt-activa" cx="${(ORBITA * ux).toFixed(2)}" cy="${(ORBITA * uy).toFixed(2)}" r="${VENTANA + 3}"/></g>
${texto ? `<g class="tt-tira" data-layout-allow-overlap><rect x="${-anchoT / 2}" y="-27" width="${anchoT}" height="54" rx="5"/><text x="0" y="14">${kit.escapar(texto)}</text></g>` : ""}`;
    svg.appendChild(g);
    const carrusel = g.querySelector(".tt-carrusel"), gira = g.querySelector(".tt-gira"), tira = g.querySelector(".tt-tira");
    return {
      upd(tau, m, visible) {
        const p = visible ? m.ancla(datos.ancla) : null;
        g.style.visibility = p ? "visible" : "hidden";
        if (!p) return;
        const k = Math.min(1.6, Math.max(0.7, m.zoom * talla)), e = sale(clamp01(tau / ENTRA));
        const x = p[0] - ORBITA * ux * k, y = p[1] - ORBITA * uy * k;        // el centro del disco
        let giro = 0;
        for (let i = 0; i < n; i++) giro += paso * suave(clamp01((tau - ENTRA - i * (GIRO + PAUSA)) / GIRO));
        carrusel.setAttribute("transform", `translate(${(x + s * 130 * (1 - e)).toFixed(2)} ${(y + 90 * (1 - e)).toFixed(2)}) scale(${(k * (0.7 + 0.3 * e)).toFixed(4)})`);
        carrusel.style.opacity = clamp01(tau / 0.15).toFixed(3);
        gira.setAttribute("transform", `rotate(${giro.toFixed(3)})`);
        if (!tira) return;
        const q = sale(clamp01((tau - 0.3) / 0.3));
        const tx = Math.min(Z.der - anchoT / 2 - 6, Math.max(Z.izq + anchoT / 2 + 6, x));
        const ty = Math.min(Z.fin_marcas - 40, y + R * k + 24);
        tira.setAttribute("transform", `translate(${tx.toFixed(2)} ${(ty + 18 * (1 - q)).toFixed(2)}) rotate(${-2 * s})`);
        tira.style.opacity = q.toFixed(3);
      },
    };
  },
};
