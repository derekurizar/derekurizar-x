// Instrumento del teatrino: «iman». La prueba del imán: una herradura de papel recortado, con las puntas hacia abajo, que
// baja sobre el objeto, se detiene y queda quieta. Es 2D: se coloca con puntos proyectados del objeto y su tamaño sigue
// al del objeto, con tope.
// Contrato: arma(svg, datos, kit) → { upd(tau, m, visible) }  (m: ver instrumentos/regla.js; usa m.ancla, m.centro y m.radio).
//   · datos   { ancla: el borde de arriba del objeto; modo: "atrae" | "nada"; texto: la etiqueta que le cuelga }
//   · atrae   se detiene donde llega el borde del objeto cuando ya saltó (su ancla `pegada`; sin ella, a 0.45 radios): el
//             salto lo hace el objeto con su acción (en moneda1q, `pegar`), y el contacto cae en las dos puntas
//   · nada    baja hasta casi tocar el objeto quieto, tiembla un instante y ya: no pasó nada
const NS = "http://www.w3.org/2000/svg";
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sale = (u) => 1 - Math.pow(1 - u, 3);
const BAJA = 0.55, DESDE = 110, ESPERA = 0.15, TIEMBLA = 0.6;  // s que tarda en bajar, px desde donde baja, s quieto antes de temblar, s que tiembla
const FUERA = 100, DENTRO = 44, BRAZO = 122, PUNTA = 42;      // la herradura, en px con el objeto de 214 px de radio
const CUELGA = [84, -176], OJAL = [152, -164];         // de dónde sale el hilo y dónde está el ojal de la etiqueta
const herradura = `M${-FUERA} 0V${-BRAZO}A${FUERA} ${FUERA} 0 0 1 ${FUERA} ${-BRAZO}V0H${DENTRO}V${-BRAZO}A${DENTRO} ${DENTRO} 0 0 0 ${-DENTRO} ${-BRAZO}V0Z`;
const lomo = (FUERA + DENTRO) / 2 + 13;                       // el doblez claro del papel, por fuera del centro del brazo

// el texto en uno o dos renglones, los más parejos
function renglones(texto) {
  const p = texto.split(/\s+/).filter(Boolean);
  let mejor = [p.join(" ")];
  for (let i = 1; i < p.length; i++) {
    const dos = [p.slice(0, i).join(" "), p.slice(i).join(" ")];
    if (Math.max(...dos.map((x) => x.length)) < Math.max(...mejor.map((x) => x.length))) mejor = dos;
  }
  return mejor;
}

export default {
  id: "iman",
  arma(svg, datos, kit) {
    const atrae = datos.modo !== "nada", lineas = renglones(String(datos.texto || "").slice(0, 18)), hay = !!lineas[0], Z = kit.zona;
    const ancho = Math.max(...lineas.map((x) => x.length)) * 21 + 44, alto = lineas.length * 46 + 46;
    const campo = [-1, 1].map((s) => [48, 76, 104].map((grados) => {   // el campo: tres rayas cortas que salen de cada punta
      const a = grados * Math.PI / 180, x = s * (FUERA + DENTRO) / 2, dx = s * Math.sin(a), dy = Math.cos(a), r0 = 40, r1 = atrae ? 66 : 56;
      return `<line x1="${(x + dx * r0).toFixed(2)}" y1="${(dy * r0 - 8).toFixed(2)}" x2="${(x + dx * r1).toFixed(2)}" y2="${(dy * r1 - 8).toFixed(2)}"/>`;
    }).join("")).join("");
    const fuerza = atrae ? "tt-iman-fuerte" : "tt-iman-debil";
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "tt-iman");
    g.style.visibility = "hidden";
    g.innerHTML = `<g class="tt-iman-campo ${fuerza}">${campo}</g>
<path class="tt-iman-sombra" transform="translate(7 9)" d="${herradura}"/>
<path class="tt-iman-cuerpo" d="${herradura}"/>
<path class="tt-iman-doblez" d="M${-lomo} ${-PUNTA - 10}V${-BRAZO}A${lomo} ${lomo} 0 0 1 ${lomo} ${-BRAZO}V${-PUNTA - 10}"/>
<path class="tt-iman-punta" d="M${-FUERA} 0V${-PUNTA}H${-DENTRO}V0ZM${DENTRO} 0V${-PUNTA}H${FUERA}V0Z"/>
${hay ? `<g class="tt-iman-cuelga" data-layout-allow-overlap><path class="tt-iman-hilo" d="M${CUELGA[0]} ${CUELGA[1]}Q${CUELGA[0] + 26} ${CUELGA[1] - 6} ${OJAL[0]} ${OJAL[1]}"/>
<g class="tt-iman-etiqueta"><path class="tt-iman-hoja" d="M-22 -16H${ancho - 40}V${alto - 16}H-40V2Z"/><circle class="tt-iman-ojal" cx="0" cy="0" r="6"/>
${lineas.map((x, i) => `<text x="${ancho / 2 - 40}" y="${42 + i * 46}">${kit.escapar(x)}</text>`).join("")}</g></g>` : ""}`;
    svg.appendChild(g);
    const cuelga = g.querySelector(".tt-iman-cuelga"), etiqueta = g.querySelector(".tt-iman-etiqueta"), rayas = g.querySelector(".tt-iman-campo");
    return {
      upd(tau, m, visible) {
        const p = visible ? m.ancla(datos.ancla) : null;
        g.style.visibility = p ? "visible" : "hidden";
        if (!p) return;
        const k = Math.min(1.35, Math.max(0.6, m.radio / 214)), q = atrae ? m.ancla("pegada") || [p[0], p[1] - 0.45 * m.radio] : p;
        const e = sale(clamp01(tau / BAJA)), v = clamp01((tau - BAJA - ESPERA) / TIEMBLA);
        const tiembla = atrae || v >= 1 ? 0 : Math.sin(v * Math.PI * 8) * Math.sin(v * Math.PI) * 3.5;
        // las puntas quedan un poco por debajo del filo (lo redondo entra entre ellas y toca las dos); con `nada`, un poco por encima
        const y = q[1] + (atrae ? 7 : -13) * k - DESDE * k * (1 - e);
        // el punto más alto de algo redondo está sobre su centro, aunque la cámara lo ladee y corra su ancla
        const x = q[0] - (p[0] - m.centro[0]);
        g.setAttribute("transform", `translate(${(x + tiembla).toFixed(2)} ${y.toFixed(2)}) rotate(${(tiembla * 0.35).toFixed(3)}) scale(${k.toFixed(4)})`);
        g.style.opacity = clamp01(tau / 0.15).toFixed(3);
        rayas.style.opacity = clamp01((tau - BAJA + 0.1) / 0.25).toFixed(3);
        if (!cuelga) return;
        // la etiqueta no baja de un tamaño que se lea ni se sale de la zona; al frenar el imán se mece y se asienta
        const kt = Math.max(1, 0.86 / k), sobra = Math.max(0, x + (OJAL[0] + (ancho - 40) * kt) * k - Z.der) / k, w = clamp01((tau - 0.3) / 1);
        const mece = 4 + 11 * Math.sin(w * Math.PI * 3) * (1 - w) * (1 - w);
        etiqueta.setAttribute("transform", `translate(${(OJAL[0] - sobra).toFixed(2)} ${OJAL[1]}) rotate(${mece.toFixed(3)}) scale(${kt.toFixed(4)})`);
      },
    };
  },
};
