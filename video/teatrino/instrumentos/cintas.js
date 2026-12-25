// Instrumento del teatrino: «cintas». Dos o tres duraciones (o largos) son dos o tres tiras de papel a la MISMA escala,
// todas desde el mismo cero: cada una se desenrolla cuando la voz dice su palabra y lleva su nombre a la izquierda y su
// valor en la punta. La corta queda cortísima junto a la larga: ese contraste es la idea. Es 2D y no sigue al objeto:
// vive en la franja de abajo (≤ 176 px sobre el borde de la zona, lo mismo que `casillas`).
// Contrato: arma(svg, datos, kit) → { upd(tau, m, visible) }  (m: ver instrumentos/regla.js).
//   · datos   { items: [{ texto, valor, rotulo }], tiempos: [segundos desde que entra el instrumento, uno por tira] }
//             (los tiempos los resuelve scripts/teatrino.py con el `dice` de cada tira)
// Las rayitas del borde son la misma unidad en todas las tiras (1, 2, 5, 10…: la primera que deje ≥ 16 px entre rayas).
// Una tira cuyo rótulo dice «más de…» no se corta: termina en una punta de flecha que empieza justo en su valor.
const NS = "http://www.w3.org/2000/svg";
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sale = (u) => 1 - Math.pow(1 - u, 3);
const suave = (u) => u * u * (3 - 2 * u);
const EM = 0.5;                                               // ancho medio de una letra (Archivo 900 angosta), con holgura
const abierta = (r) => /^\s*(m[aá]s\s+de|\+|>)/i.test(String(r || ""));

function paso(max, px) {                                      // cada cuántas unidades va una raya
  for (let k = 1; ; k *= 10) for (const p of [1, 2, 5]) if ((p * k * px) / max >= 16) return p * k;
}

export default {
  id: "cintas",
  arma(svg, datos, kit) {
    const items = (datos.items || []).slice(0, 3), n = Math.max(1, items.length), Z = kit.zona;
    const tres = n > 2, alto = tres ? 46 : 64, hueco = tres ? 12 : 20, letra = tres ? 32 : 40, punta = tres ? 24 : 32;
    const total = alto * n + hueco * (n - 1), y0 = Z.fin_marcas - 10 - total;
    const nombre = Math.max(...items.map((it) => String(it.texto || "").length), 1) * letra * EM;
    const x0 = Z.izq + nombre + 20;                           // el cero común
    const valores = items.map((it) => Math.max(0, Number(it.valor) || 0)), max = Math.max(...valores, 1e-6);
    const largoMax = Z.der - x0 - (items.some((it) => abierta(it.rotulo)) ? punta : 0) - 4;
    const cada = paso(max, largoMax);
    const tiras = items.map((it, i) => {
      const L = (valores[i] / max) * largoMax, tip = abierta(it.rotulo) ? punta : 0;
      const ancho = String(it.rotulo || "").length * letra * EM, dentro = x0 + L + tip + 16 + ancho > Z.der;
      const rayas = [];
      for (let v = cada; v < valores[i] - 1e-6; v += cada) rayas.push((v / max) * largoMax);
      return { L, tip, dentro, rayas, y: y0 + i * (alto + hueco), dur: 0.3 + 0.8 * (L / largoMax) };
    });
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "tt-cintas" + (tres ? " tt-tres" : ""));
    g.style.visibility = "hidden";
    const base = alto / 2 + letra * 0.35;
    g.innerHTML = tiras.map((t, i) => `<g class="tt-cinta" transform="translate(${x0.toFixed(1)} ${t.y.toFixed(1)})">
<g filter="url(#tt-som-papel)"><rect class="tt-hoja" x="0" y="0" width="0" height="${alto}"/><path class="tt-punta" d=""/></g>
${t.rayas.map((x) => `<line class="tt-grado" x1="${x.toFixed(2)}" y1="${alto}" x2="${x.toFixed(2)}" y2="${alto - (tres ? 9 : 13)}"/>`).join("")}
<rect class="tt-rollo" y="-4" height="${alto + 8}" rx="6"/>
<text class="tt-nombre" y="${base.toFixed(1)}">${kit.escapar(items[i].texto || "")}</text>
<text class="tt-valor" y="${base.toFixed(1)}">${kit.escapar(items[i].rotulo || "")}</text></g>`).join("")
      + `<line class="tt-cero" x1="${x0.toFixed(1)}" x2="${x0.toFixed(1)}" y1="${(y0 - 8).toFixed(1)}" y2="${(y0 - 8).toFixed(1)}"/>`;
    svg.appendChild(g);
    const q = (c, s) => c.querySelector(s), cero = q(g, ".tt-cero");
    const partes = [...g.querySelectorAll(".tt-cinta")].map((c) => ({ c, papel: q(c, ".tt-hoja"), punta: q(c, ".tt-punta"), rollo: q(c, ".tt-rollo"),
      grados: [...c.querySelectorAll(".tt-grado")], nombre: q(c, ".tt-nombre"), valor: q(c, ".tt-valor") }));
    partes.forEach((p, i) => p.valor.classList.add(tiras[i].dentro ? "tt-dentro" : "tt-suelto"));   // en la tira si afuera no cabe
    const tiempos = datos.tiempos || items.map((_, i) => i * 0.9), primero = Math.min(...tiempos);
    return {
      upd(tau, m, visible) {
        g.style.visibility = visible ? "visible" : "hidden";
        if (!visible) return;
        const c0 = sale(clamp01((tau - primero) / 0.25));
        cero.style.visibility = tau >= primero ? "inherit" : "hidden";
        cero.setAttribute("y2", (y0 - 8 + (total + 16) * c0).toFixed(2));
        partes.forEach((p, i) => {
          const t = tiras[i], u = tau - tiempos[i], k = suave(clamp01(u / t.dur)), w = t.L * k;
          p.c.style.visibility = u >= 0 ? "inherit" : "hidden";   // «inherit»: se va con su grupo
          if (u < 0) return;
          p.papel.setAttribute("width", w.toFixed(2));
          p.grados.forEach((r, j) => { r.style.visibility = t.rayas[j] <= w - 2 ? "inherit" : "hidden"; });
          const e = t.tip * sale(clamp01((u - t.dur) / 0.2));
          p.punta.setAttribute("d", e > 0 ? `M${(t.L - 0.5).toFixed(2)} 0L${(t.L + e).toFixed(2)} ${alto / 2}L${(t.L - 0.5).toFixed(2)} ${alto}Z` : "");
          const r = 13 * Math.sqrt(1 - k);                    // el rollo se gasta mientras la tira se tiende
          p.rollo.setAttribute("x", (w - r).toFixed(2));
          p.rollo.setAttribute("width", (2 * r).toFixed(2));
          const a = sale(clamp01(u / 0.25)), b = sale(clamp01((u - t.dur) / 0.22));
          p.nombre.setAttribute("x", (-20 - 16 * (1 - a)).toFixed(2));
          p.nombre.style.opacity = a.toFixed(3);
          p.valor.setAttribute("x", (t.dentro ? t.L - 14 : t.L + t.tip + 16 - 12 * (1 - b)).toFixed(2));
          p.valor.style.opacity = b.toFixed(3);
        });
      },
    };
  },
};
