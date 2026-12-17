// /reconstruccion · el «Sígueme» animado a mitad del video (el clic: «Seguir» → «Siguiendo» y la campanita) y el cierre
// con la frase palabra por palabra, «Sígueme en» con las redes y el mensaje para anunciantes: los mismos de los videos
// 3D (video/maqueta/capa.js y capa.css; `reconstruccion.py hf` arma window.CAPA, CAPA_HTML y CAPA_CSS desde ellos).
// Función pura de t. El formato lo da window.FMT (9x16, o 4x5 dentro del recorte central de la placa).
(function () {
  const C = window.CAPA, FMT = window.FMT || "9x16";
  const st = document.createElement("style"); st.textContent = window.CAPA_CSS; document.head.appendChild(st);
  document.getElementById("root").insertAdjacentHTML("beforeend", window.CAPA_HTML);
  const capa = document.getElementById("capa"); capa.className = "f" + FMT;
  if (FMT === "4x5") capa.querySelector("#cierre .sigue").classList.add("enfila");
  // el titular de /reconstruccion va más abajo que en /video-3d: el «Sígueme» entra bajo el titular, a la derecha, y en
  // 4:5 el pie de créditos baja bajo el subtítulo
  capa.querySelector(".vseguir").style.top = C.pos[FMT].seguir + "px";
  const pie = document.getElementById("pie");
  pie.style.top = C.pos[FMT].pie + "px";
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const eo = (x) => 1 - Math.pow(1 - clamp(x), 3);
  const vida = (t, a, b, ent = 0.4, sal = 0.3) => [eo((t - a) / ent), clamp((b - t) / sal)];
  const seg = capa.querySelector(".vseguir"), segBt = seg.querySelector(".bt"), segCam = seg.querySelector(".cam");
  const velo = capa.querySelector(".velo"), cie = capa.querySelector("#cierre");
  const FRASE = [...cie.querySelectorAll(".frase span")], sigue = cie.querySelector(".sigue"), cieBt = cie.querySelector(".bt");
  function dibujar(T) {
    { const o = C.seguir, [e, s] = vida(T, o.t, o.t + o.dur, 0.3, 0.3), u = (T - o.t) / o.dur;
      seg.style.opacity = (T >= o.t && T <= o.t + o.dur ? e * s : 0).toFixed(3);
      seg.style.transform = "translateY(" + ((1 - e) * -16).toFixed(2) + "px) scale(" + (1 + 0.05 * Math.max(0, 1 - Math.abs(u - 0.45) / 0.06)).toFixed(4) + ")";
      segBt.classList.toggle("hecho", u >= 0.45);
      const cam = u > 0.5 && u < 0.8 ? Math.sin((u - 0.5) / 0.3 * Math.PI * 4) * 14 * (1 - (u - 0.5) / 0.3) : 0;
      segCam.style.transform = "rotate(" + cam.toFixed(2) + "deg)"; }
    { const o = C.cierre, en = T >= o.t;
      cie.style.display = en ? "block" : "none";
      velo.style.background = "var(--sombra)"; velo.style.opacity = (clamp((T - o.t) / 0.6) * o.velo).toFixed(3);
      FRASE.forEach((s, i) => s.classList.toggle("ya", T >= o.palabras[i]));
      const e = eo((T - o.t_redes) / 0.45);
      sigue.style.opacity = e.toFixed(3); sigue.style.transform = "translateY(" + ((1 - e) * 22).toFixed(2) + "px)";
      cieBt.classList.toggle("hecho", T >= o.t_redes + 1.0);
      pie.style.opacity = en ? "0" : "1"; }
  }
  dibujar(0);
  window.addEventListener("hf-seek", (e) => dibujar(e.detail.time));
})();
