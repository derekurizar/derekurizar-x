// El tablero local (scripts/tablero.py): pinta /api/estado y manda los cambios. Todo texto entra con textContent.
"use strict";

const REDES = { tiktok: ["TikTok", "TT"], instagram: ["Instagram", "IG"], facebook: ["Facebook", "FB"], youtube: ["YouTube", "YT"] };
const LIMITE = { tiktok: 4000, instagram: 2200, youtube: 5000 };          // caracteres de la descripción; el título de YouTube va aparte
const TITULO_YT = 100;
const FLUJOS = { video: "Video de hilo", historia: "Historia", explica: "Explica", sabias: "¿Sabías que…?", congreso: "Congreso", video3d: "Video 3D",
  carrusel: "Carrusel", serie: "Parte de serie", youtube: "YouTube largo", express_historia: "Express", noticias: "Noticiero", express: "Express", departamento: "Departamento" };
const COLUMNAS = [
  ["por_producir", "Por producir", "Nada en la agenda. Corre /agenda para planear la semana."],
  ["produccion", "En producción", "Nada a medias en sesiones/."],
  ["listo", "Listo", "Todo lo entregado ya tiene fecha o está publicado."],
  ["programado", "Programado", "Arrastra aquí un video listo para ponerle día."],
  ["en_parte", "Publicado en parte", "Nada a medias entre redes."],
  ["publicado", "Publicado", "Todavía nada."],
  ["no_publicar", "No se publica", "Arrastra aquí lo que no vas a subir."],
];
const NOMBRE = Object.fromEntries(COLUMNAS.map(([k, n]) => [k, n]));
const TOPE = 40;

let E = null;                       // el estado del servidor
let vista = ["hoy", "board", "calendario"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "board";
const filtro = { texto: "", flujo: "", serie: "", red: "" };
const elegidas = new Set();
const abiertas = new Set();         // columnas desplegadas enteras
const capas = { pub: true, prog: true, orden: true, efem: true };
let modoCal = "mes", ancla = null;  // un día dentro del mes o la semana a la vista
let arrastrada = null;
let apretado = false;               // con el botón del ratón abajo no se repinta: se perdería el arrastre que empieza
let ficha = null;                   // {clave, red}

const $ = (s) => document.querySelector(s);
const clave = (p) => p.flujo + ":" + p.id;
const pieza = (k) => E.piezas.find((p) => clave(p) === k);
const llano = (t) => (t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function h(etiqueta, props, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else if (k in e && !k.startsWith("aria") && k !== "list") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...hijos.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
  return e;
}

// ---------- fechas (todas locales, como texto AAAA-MM-DD) ----------
const aFecha = (t) => { const [y, m, d] = t.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
const aTexto = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const mas = (t, n) => { const d = aFecha(t); d.setDate(d.getDate() + n); return aTexto(d); };
const lunes = (t) => mas(t, -((aFecha(t).getDay() + 6) % 7));
const corta = (t) => aFecha(t).toLocaleDateString("es-GT", { day: "numeric", month: "short", ...(t.slice(0, 4) !== E.hoy.slice(0, 4) && { year: "numeric" }) });
const larga = (t) => aFecha(t).toLocaleDateString("es-GT", { weekday: "long", day: "numeric", month: "long" });
const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const dura = (s) => (s ? `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}` : null);
const miles = (n) => Math.round(n).toLocaleString("es-GT");

// ---------- servidor ----------
async function pedir(ruta, cuerpo) {
  const r = await fetch(ruta, cuerpo && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "El tablero no respondió");
  return j;
}

async function cambiar(ruta, cuerpo, mensaje) {
  try {
    const j = await pedir(ruta, cuerpo);
    if (j.estado) E = j.estado;
    pintar();
    if (mensaje) avisar(typeof mensaje === "function" ? mensaje() : mensaje, j.deshacer);
    return true;
  } catch (x) {
    avisar(x instanceof TypeError ? "El tablero está apagado: corre make tablero" : x.message, null, true);
    return false;
  }
}

async function vigilar() {
  try {
    const { version } = await pedir("/api/version");
    const escribiendo = document.activeElement && document.activeElement.matches("#ficha input, #ficha textarea");
    if (E && version !== E.version && !arrastrada && !apretado && !escribiendo && !$("#fecha").open) {
      E = await pedir("/api/estado");
      pintar();
    }
    $("#medido").classList.remove("caido");
    if (E) pintarMedido();
  } catch {
    $("#medido").textContent = "Sin conexión con el tablero: corre make tablero";
  }
  setTimeout(vigilar, 3000);
}

function avisar(texto, token, error) {
  const caja = $("#avisos");
  // dentro de un <dialog> modal solo se ve lo que está en la capa superior: el aviso va adentro
  (document.querySelector("dialog[open]") || document.body).append(caja);
  const a = h("div", { class: "aviso" + (error ? " error" : "") }, h("span", {}, texto),
    token && h("button", { type: "button", onclick: () => { a.remove(); cambiar("/api/deshacer", { token }, "Deshecho"); } }, "Deshacer"));
  caja.append(a);
  while (caja.children.length > 3) caja.firstChild.remove();
  setTimeout(() => a.remove(), token ? 9000 : 5000);
}

async function copiar(texto, que) {
  try {
    await navigator.clipboard.writeText(texto);
    avisar(`${que} copiado`);
  } catch {
    avisar("El navegador no dejó copiar: selecciona el texto", null, true);
  }
}

// ---------- mover ----------
async function mover(claves, a, extra = {}) {
  const ps = claves.map(pieza).filter(Boolean);
  if (!ps.length) return;
  const uno = ps.length === 1 ? `«${ps[0].titulo}»` : `${ps.length} piezas`;
  const ok = await cambiar("/api/mover", { piezas: ps.map((p) => ({ flujo: p.flujo, id: p.id })), a, ...extra }, () => {
    if (a === "programado") {
      const p = pieza(claves[0]);
      return `${uno}: ${corta(p.fecha)} a las ${p.hora}` + (p.estado === "en_parte" ? " (sigue en «Publicado en parte»)" : "");
    }
    return a === "cerrado" ? `${uno}: las redes que faltaban no van` : `${uno} → ${NOMBRE[a]}`;
  });
  if (ok) { elegidas.clear(); pintar(); }
}

function soltarEn(columna, k) {
  const p = pieza(k);
  if (!p || p.estado === columna) return;
  if (columna === "programado") pedirFecha(k);
  else if (columna === "en_parte") { abrirFicha(k); avisar("Marca aquí las redes donde ya la publicaste"); }
  else mover([k], columna);
}

function dialogo(titulo, campos, accion, alEnviar) {
  const d = $("#fecha");
  const f = h("form", { method: "dialog", onsubmit: (ev) => { ev.preventDefault(); d.close(); alEnviar(new FormData(f)); } },
    h("h2", { id: "fecha-titulo" }, titulo), campos,
    h("div", { class: "pie" }, h("button", { type: "button", class: "boton", onclick: () => d.close() }, "Cancelar"),
      h("button", { type: "submit", class: "boton principal" }, accion)));
  document.body.append($("#avisos"));
  d.replaceChildren(f);
  d.showModal();
}

function pedirFecha(k, dia) {
  const p = pieza(k);
  const base = dia || (p.fecha && p.fecha >= E.hoy ? p.fecha : E.hoy);
  dialogo(`¿Cuándo sale «${p.titulo}»?`, h("div", { class: "lado" },
    h("label", {}, "Día", h("input", { type: "date", name: "fecha", required: true, min: E.hoy, value: base })),
    h("label", {}, "Hora", h("input", { type: "time", name: "hora", required: true, value: p.hora || p.hora_usual }))),
  "Programar", (f) => mover([k], "programado", { fecha: f.get("fecha"), hora: f.get("hora") }));
}

function pedirPublicado(claves) {
  const n = claves.length;
  dialogo(n === 1 ? `Marcar «${pieza(claves[0]).titulo}» como publicada` : `Marcar ${n} piezas como publicadas`, [
    h("p", {}, "Las redes pendientes quedan como publicadas. Las que ya están medidas no cambian."),
    h("label", {}, "Día en que se publicó", h("input", { type: "date", name: "fecha", max: E.hoy, value: n === 1 ? E.hoy : "" })),
    h("p", { class: "tema" }, "Déjalo vacío si no te acuerdas: no saldrá en el calendario.")],
  "Marcar publicado", (f) => mover(claves, "publicado", f.get("fecha") ? { fecha: f.get("fecha") } : { sin_fecha: true }));
}

// ---------- piezas comunes ----------
const mini = (p) => h("img", { class: "mini", src: `/mini/${p.flujo}/${encodeURIComponent(p.id)}`, alt: "", loading: "lazy", draggable: false,
  onerror: (ev) => ev.target.removeAttribute("src") });

const chips = (p) => h("div", { class: "redes" }, Object.entries(p.redes).map(([r, v]) => {
  const dice = { publicado: "publicado" + (v.fecha ? " el " + corta(v.fecha) : ""), pendiente: "pendiente", no_va: "no va" }[v.estado];
  return h("span", { class: "red " + v.estado, title: `${REDES[r][0]}: ${dice}`, "aria-label": `${REDES[r][0]}: ${dice}`, role: "img" }, REDES[r][1]);
}));

const ultima = (p) => Object.values(p.redes).filter((v) => v.estado === "publicado" && v.fecha).map((v) => v.fecha).sort().pop() || "";
const vistas = (p) => Object.values(p.redes).reduce((n, v) => n + (v.vistas || 0), 0);
const tarde = (p) => p.estado === "programado" && p.fecha < E.hoy;

function lineaDatos(p) {
  const cuando = p.estado === "programado" ? h("span", { class: tarde(p) ? "tarde" : "" }, `${corta(p.fecha)}, ${p.hora || ""}` + (tarde(p) ? " · atrasado" : ""))
    : ultima(p) ? corta(ultima(p)) : p.entregada ? "entregado " + corta(p.entregada) : null;
  const partes = [p.modo === "express" ? "Express" : FLUJOS[p.flujo] || p.flujo, p.serie && p.serie.parte && `${p.serie.parte} de ${p.serie.de}`, dura(p.duracion_s), cuando,
    vistas(p) > 0 && `${miles(vistas(p))} vistas`].filter(Boolean);
  return h("p", { class: "datos" }, partes.flatMap((x, i) => (i ? [" · ", x] : [x])));
}

function arrastrable(e, k) {
  e.draggable = true;
  e.addEventListener("dragstart", (ev) => { arrastrada = k; ev.dataTransfer.setData("text/plain", k); ev.dataTransfer.effectAllowed = "move"; e.classList.add("arrastrada"); });
  e.addEventListener("dragend", () => { arrastrada = null; e.classList.remove("arrastrada"); document.querySelectorAll(".destino").forEach((x) => x.classList.remove("destino")); });
  return e;
}

function recibe(e, alSoltar) {
  e.addEventListener("dragenter", (ev) => { if (arrastrada) ev.preventDefault(); });   // sin esto, soltar muy rápido se pierde
  e.addEventListener("dragover", (ev) => { if (arrastrada) { ev.preventDefault(); e.classList.add("destino"); } });
  e.addEventListener("dragleave", (ev) => { if (!e.contains(ev.relatedTarget)) e.classList.remove("destino"); });
  e.addEventListener("drop", (ev) => { ev.preventDefault(); e.classList.remove("destino"); const k = arrastrada; arrastrada = null; if (k) alSoltar(k); });
  return e;
}

function tarjeta(p, conCasilla) {
  const k = clave(p);
  return arrastrable(h("article", { class: "tarjeta" + (elegidas.has(k) ? " elegida" : "") }, mini(p),
    h("div", {}, h("h3", {}, h("button", { type: "button", class: "abre", title: p.titulo, onclick: () => abrirFicha(k) }, p.titulo)), lineaDatos(p), chips(p)),
    conCasilla && h("input", { type: "checkbox", class: "elige", checked: elegidas.has(k), "aria-label": `Seleccionar ${p.titulo}`,
      onchange: (ev) => { ev.target.checked ? elegidas.add(k) : elegidas.delete(k); ev.target.closest(".tarjeta").classList.toggle("elegida", ev.target.checked); pintarSeleccion(); } })), k);
}

function pasan(ps) {
  const q = llano(filtro.texto).split(/\s+/).filter(Boolean);
  return ps.filter((p) => (!filtro.flujo || (filtro.flujo === "express" ? p.modo === "express" : p.flujo === filtro.flujo))
    && (!filtro.serie || (p.serie && p.serie.slug === filtro.serie) || (p.flujo === "youtube" && p.slug === filtro.serie))
    && (!filtro.red || (p.redes && p.redes[filtro.red] && p.redes[filtro.red].estado === "pendiente"))
    && q.every((w) => llano([p.titulo, p.tema, p.slug, p.id, p.nota, ...Object.values(p.captions || {})].join(" ")).includes(w)));
}

// ---------- board ----------
function vistaBoard() {
  const orden = { listo: (a, b) => (b.entregada || "").localeCompare(a.entregada || ""), programado: (a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora) };
  const ps = pasan(E.piezas);
  return h("div", { class: "board" + (elegidas.size ? " eligiendo" : "") }, COLUMNAS.map(([k, nombre, vacio]) => {
    let hijos;
    if (k === "por_producir") {
      hijos = pasan(E.por_producir).map((s) => h("article", { class: "tarjeta fija" }, h("div", {}, h("h3", {}, s.tema || "Tema por elegir"),
        h("p", { class: "datos" }, `${FLUJOS[s.flujo] || s.flujo} · sale el ${corta(s.fecha)}` + (s.minutos ? ` · ~${s.minutos} min` : "")),
        s.comando && s.tema && h("button", { type: "button", class: "liso", onclick: () => copiar(s.comando, "Comando") }, "Copiar comando"))));
    } else if (k === "produccion") {
      hijos = pasan(E.produccion).map((s) => h("article", { class: "tarjeta fija" }, h("div", {}, h("h3", {}, s.tema),
        h("p", { class: "datos" }, `${FLUJOS[s.flujo] || s.flujo} · ${s.etapa}` + (s.actividad ? ` · ${corta(s.actividad)}` : "")))));
    } else {
      hijos = ps.filter((p) => p.estado === k).sort(orden[k] || ((a, b) => ultima(b).localeCompare(ultima(a)))).map((p) => tarjeta(p, true));
    }
    const n = hijos.length;
    if (n > TOPE && !abiertas.has(k)) {
      hijos = hijos.slice(0, TOPE);
      hijos.push(h("button", { type: "button", class: "boton", onclick: () => { abiertas.add(k); pintar(); } }, `Ver ${n - TOPE} más`));
    }
    const fija = k === "por_producir" || k === "produccion";
    const col = h("section", { class: "col" + (n ? "" : " vacia"), "aria-label": nombre, "data-col": k },
      h("header", {}, h("h2", {}, nombre), h("span", { class: "cuenta" }, String(n))),
      h("div", { class: "lista" }, n ? hijos : h("p", { class: "vacio" }, filtro.texto || filtro.flujo || filtro.serie || filtro.red ? "Nada con estos filtros." : vacio)));
    return fija ? col : recibe(col, (x) => soltarEn(k, x));
  }));
}

function pintarSeleccion() {
  const b = $("#seleccion");
  b.hidden = !elegidas.size || vista !== "board";
  const tablero = document.querySelector(".board");
  if (tablero) tablero.classList.toggle("eligiendo", elegidas.size > 0);
  if (b.hidden) return;
  const ks = [...elegidas];
  const boton = (t, f, c = "boton") => h("button", { type: "button", class: c, onclick: f }, t);
  b.replaceChildren(h("strong", {}, ks.length === 1 ? "1 pieza" : `${ks.length} piezas`),
    boton("Marcar publicado…", () => pedirPublicado(ks), "boton principal"),
    ks.length === 1 && boton("Programar…", () => pedirFecha(ks[0])) || "",
    boton("Lo que falta no va", () => mover(ks, "cerrado")),
    boton("Volver a Listo", () => mover(ks, "listo")),
    boton("No se publica", () => mover(ks, "no_publicar")),
    boton("Cancelar", () => { elegidas.clear(); pintar(); }, "liso"));
}

// ---------- calendario ----------
function eventosPorDia() {
  const dias = {};
  const pon = (d, e) => (dias[d] = dias[d] || []).push(e);
  for (const p of pasan(E.piezas)) {
    const por = {};
    for (const [r, v] of Object.entries(p.redes)) if (v.estado === "publicado" && v.fecha) (por[v.fecha.slice(0, 10)] = por[v.fecha.slice(0, 10)] || []).push([r, v.fecha.slice(11)]);
    if (capas.pub) for (const [d, rs] of Object.entries(por)) pon(d, { tipo: "pub", p, redes: rs.map((x) => x[0]), hora: rs.map((x) => x[1]).filter(Boolean).sort()[0] || "" });
    if (capas.prog && p.fecha && (p.estado === "programado" || (p.estado === "en_parte" && p.fecha >= E.hoy))) pon(p.fecha, { tipo: "prog", p, hora: p.hora || "" });
  }
  if (capas.orden) for (const s of pasan(E.por_producir)) pon(s.fecha, { tipo: "orden", hora: s.hora || "", texto: `Por producir: ${s.tema || FLUJOS[s.flujo] || s.flujo}` });
  if (capas.efem) for (const e of E.efemerides) pon(e.fecha, { tipo: "efem", hora: "~", texto: e.titulo });
  for (const l of Object.values(dias)) l.sort((a, b) => a.hora.localeCompare(b.hora));
  return dias;
}

function evento(e, semana) {
  if (!e.p) return h("div", { class: "evento " + e.tipo, title: e.texto }, e.texto);
  const k = clave(e.p);
  const redes = e.tipo === "pub" ? e.redes.map((r) => REDES[r][1]).join(" ") : "";
  const b = h("button", { type: "button", class: `evento ${e.tipo}` + (e.tipo === "prog" && e.p.fecha < E.hoy ? " tarde" : ""), onclick: () => abrirFicha(k),
    title: `${e.tipo === "pub" ? "Publicado en " + e.redes.map((r) => REDES[r][0]).join(", ") : "Programado"}: ${e.p.titulo}` },
  semana ? [h("small", {}, [e.hora, redes].filter(Boolean).join(" · ")), e.p.titulo] : `${e.hora} ${e.p.titulo}`.trim());
  return e.tipo === "prog" ? arrastrable(b, k) : b;
}

function vistaCalendario() {
  ancla = ancla || E.hoy;
  const mes = modoCal === "mes";
  const primero = mes ? lunes(ancla.slice(0, 8) + "01") : lunes(ancla);
  const fin = mes ? mas(lunes(aTexto(new Date(aFecha(ancla).getFullYear(), aFecha(ancla).getMonth() + 1, 0))), 6) : mas(primero, 6);
  const dias = eventosPorDia();
  const celdas = [];
  for (let d = primero; d <= fin; d = mas(d, 1)) {
    const es = dias[d] || [];
    const tope = mes && es.length > 4 ? 3 : es.length;
    const dia = h("div", { class: "dia" + (d === E.hoy ? " hoy" : "") + (mes && d.slice(0, 7) !== ancla.slice(0, 7) ? " fuera" : ""), "data-dia": d, "aria-label": larga(d) },
      mes && h("span", { class: "num" }, String(+d.slice(8))), es.slice(0, tope).map((e) => evento(e, !mes)),
      es.length > tope && h("button", { type: "button", class: "mas", onclick: () => { modoCal = "semana"; ancla = d; pintar(); } }, `${es.length - tope} más`));
    celdas.push(recibe(dia, (k) => {
      const p = pieza(k);
      if (d < E.hoy) return avisar("Ese día ya pasó. Para anotar una publicación, abre la ficha y marca la red.", null, true);
      if (p.estado === "programado" && p.fecha !== d) return mover([k], "programado", { fecha: d, hora: p.hora || p.hora_usual });
      if (p.fecha !== d) pedirFecha(k, d);
    }));
  }
  const paso = (n) => () => { const f = aFecha(ancla); ancla = mes ? aTexto(new Date(f.getFullYear(), f.getMonth() + n, 1)) : mas(ancla, 7 * n); pintar(); };
  const titulo = mes ? mayus(aFecha(ancla).toLocaleDateString("es-GT", { month: "long", year: "numeric" })) : `${corta(primero)} al ${corta(fin)}`;
  const listos = pasan(E.piezas).filter((p) => p.estado === "listo").sort((a, b) => (b.entregada || "").localeCompare(a.entregada || ""));
  const capa = (k, t) => h("label", {}, h("input", { type: "checkbox", checked: capas[k], onchange: (ev) => { capas[k] = ev.target.checked; pintar(); } }), t);
  return h("div", { class: "cal" },
    h("div", { class: "cal-cuerpo" },
      h("div", { class: "cal-barra" }, h("h2", {}, titulo),
        h("button", { type: "button", class: "boton", "aria-label": "Anterior", onclick: paso(-1) }, "←"),
        h("button", { type: "button", class: "boton", onclick: () => { ancla = E.hoy; pintar(); } }, "Hoy"),
        h("button", { type: "button", class: "boton", "aria-label": "Siguiente", onclick: paso(1) }, "→"),
        h("div", { class: "segmento" }, [["mes", "Mes"], ["semana", "Semana"]].map(([k, t]) => h("button", { type: "button", "aria-pressed": String(modoCal === k), onclick: () => { modoCal = k; pintar(); } }, t))),
        h("div", { class: "capas" }, capa("pub", "Publicado"), capa("prog", "Programado"), capa("orden", "Por producir"), capa("efem", "Efemérides"))),
      h("div", { class: "dias" + (mes ? "" : " semana") }, [0, 1, 2, 3, 4, 5, 6].map((i) => {
        const d = mas(primero, i);
        return h("div", { class: "cab" }, mayus(aFecha(d).toLocaleDateString("es-GT", mes ? { weekday: "long" } : { weekday: "long", day: "numeric" })) + (!mes && d === E.hoy ? " · hoy" : ""));
      }), celdas)),
    recibe(h("aside", { class: "bandeja", "aria-label": "Listos sin fecha" },
      h("header", {}, h("h2", {}, `Listos sin fecha (${listos.length})`), h("p", {}, "Arrastra uno a su día.")),
      h("div", { class: "lista" }, listos.length ? listos.map((p) => tarjeta(p, false)) : h("p", { class: "vacio" }, "No queda nada sin fecha."))),
    (k) => { if (pieza(k).estado === "programado") mover([k], "listo"); }));
}

// ---------- hoy ----------
function envios(p) {
  return h("ul", { class: "envios" }, Object.entries(p.redes).filter(([, v]) => v.estado !== "no_va").map(([r, v]) => h("li", {}, h("b", {}, REDES[r][0]),
    p.captions[r] && (r === "youtube" ? botonesYouTube(p.captions[r]) : h("button", { type: "button", class: "boton", onclick: () => copiar(p.captions[r], `Caption de ${REDES[r][0]}`) }, "Copiar caption")),
    v.estado === "publicado" ? h("span", { class: "hecho" }, "Publicado")
      : h("button", { type: "button", class: "boton", onclick: () => cambiar("/api/red", { flujo: p.flujo, id: p.id, red: r, estado: "publicado" }, `Publicado en ${REDES[r][0]}`) }, "Marcar publicado"))));
}

function botonesYouTube(texto) {
  const [titulo, ...resto] = texto.split("\n");
  return [h("button", { type: "button", class: "boton", onclick: () => copiar(titulo, "Título") }, "Copiar título"),
    h("button", { type: "button", class: "boton", onclick: () => copiar(resto.join("\n").trim(), "Descripción") }, "Copiar descripción")];
}

const abrirCarpeta = (p) => h("button", { type: "button", class: "boton", onclick: () => cambiar("/api/abrir", { flujo: p.flujo, id: p.id }) }, "Mostrar en Finder");

function fila(p) {
  return h("article", { class: "fila" }, mini(p), h("div", {}, h("h4", {}, h("button", { type: "button", class: "abre", onclick: () => abrirFicha(clave(p)) }, p.titulo)),
    lineaDatos(p), p.corte && h("p", { class: "datos" }, `Datos a las ${p.corte.replace("T", " ")}: revisa si algo cambió`), envios(p), h("div", { class: "campos" }, abrirCarpeta(p),
      h("button", { type: "button", class: "liso", onclick: () => pedirFecha(clave(p)) }, p.fecha ? "Cambiar fecha" : "Programar"))));
}

const breve = (p, cuando, boton) => h("div", { class: "breve" }, h("span", { class: "cuando" }, cuando),
  h("button", { type: "button", class: "abre", onclick: () => abrirFicha(clave(p)) }, p.titulo), chips(p), boton);

function vistaHoy() {
  const ps = pasan(E.piezas);
  const porHora = (a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora);
  const deHoy = ps.filter((p) => p.fecha === E.hoy && ["programado", "en_parte"].includes(p.estado)).sort(porHora);
  const atrasadas = ps.filter(tarde).sort(porHora);
  const prox = ps.filter((p) => p.estado === "programado" && p.fecha > E.hoy && p.fecha <= mas(E.hoy, 7)).sort(porHora);
  const express = ps.filter((p) => p.modo === "express" && p.estado === "listo");
  const listos = ps.filter((p) => p.estado === "listo" && p.modo !== "express").sort((a, b) => (b.entregada || "").localeCompare(a.entregada || "")).slice(0, 5);
  const producir = E.por_producir.filter((s) => s.producir_el && s.producir_el <= E.hoy);
  const seccion = (t, sub, hijos) => hijos.length > 0 && h("section", {}, h("h3", {}, t), sub && h("p", {}, sub), hijos);
  const programar = (p) => h("button", { type: "button", class: "boton", onclick: () => pedirFecha(clave(p)) }, "Programar…");
  return h("div", { class: "vista-hoy" }, h("h2", {}, mayus(larga(E.hoy))),
    h("section", {}, h("h3", {}, "Publicar hoy"), deHoy.length ? deHoy.map(fila) : h("p", { class: "vacio" }, "Hoy no hay nada programado. Elige uno de los listos o arrástralo en el calendario.")),
    seccion("Atrasado", "Su fecha ya pasó y no están marcadas como publicadas.", atrasadas.map(fila)),
    seccion("Producir", null, producir.map((s) => h("div", { class: "breve" }, h("span", { class: "cuando" }, `sale el ${corta(s.fecha)}`), h("code", {}, s.tema ? s.comando : `Elige el tema: /agenda (${s.id})`),
      s.tema && h("button", { type: "button", class: "boton", onclick: () => copiar(s.comando, "Comando") }, "Copiar comando")))),
    seccion("Próximos 7 días", null, prox.map((p) => breve(p, `${corta(p.fecha)}, ${p.hora}`))),
    seccion("Noticias express sin publicar", "Van en cuanto están: revisa que el dato siga vigente.", express.map((p) => breve(p, corta(p.entregada), programar(p)))),
    seccion("Listos más recientes", null, listos.map((p) => breve(p, corta(p.entregada), programar(p)))));
}

// ---------- ficha ----------
function abrirFicha(k) {
  const p = pieza(k);
  if (!p) return;
  const pendiente = Object.keys(p.redes).find((r) => p.redes[r].estado === "pendiente" && p.captions[r]);
  ficha = { clave: k, red: pendiente || Object.keys(p.redes)[0] };
  const base = `/media/${p.flujo}/${encodeURIComponent(p.id)}/`;
  const a = p.archivos;
  const caja = h("div", { class: "medios" });
  if (a.video) {
    const v = h("video", { controls: true, preload: "metadata", playsInline: true, src: base + a.video });
    if (a.portada) v.poster = base + a.portada;
    if (a.video_4x5) {
      const f = [[a.video, p.flujo === "youtube" ? "16:9" : "9:16"], [a.video_4x5, "4:5"]];
      const seg = h("div", { class: "segmento" }, f.map(([n, t], i) => h("button", { type: "button", "aria-pressed": String(i === 0), onclick: (ev) => {
        seg.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === ev.target)));
        const t0 = v.currentTime; v.removeAttribute("poster"); v.src = base + n; v.currentTime = t0;
      } }, t)));
      caja.append(seg);
    }
    caja.append(v);
  } else if (a.laminas.length) caja.append(h("div", { class: "laminas" }, a.laminas.map((n, i) => h("img", { src: base + n, alt: `Lámina ${i + 1}`, loading: "lazy" }))));
  else if (a.portada) caja.append(h("img", { class: "grande", src: base + a.portada, alt: "Portada" }));
  else caja.append(h("p", { class: "vacio" }, "El video no está en este equipo (los mp4 no van a git)."));
  caja.append(h("div", { class: "acciones" }, abrirCarpeta(p), a.portada && h("a", { class: "liso", href: base + a.portada, target: "_blank" }, "Portada"),
    a.fuentes && h("a", { class: "liso", href: base + "fuentes.md", target: "_blank" }, "Fuentes")));
  const d = $("#ficha");
  document.body.append($("#avisos"));
  d.replaceChildren(caja, h("div", { class: "info" }));
  pintarFicha();
  if (!d.open) d.showModal();
  d.append($("#avisos"));   // lo de fuera de un diálogo abierto queda detrás del velo
}

function pintarFicha() {
  const p = ficha && pieza(ficha.clave);
  const info = $("#ficha .info");
  if (!p || !info) return;
  const k = ficha.clave;
  const opciones = [["listo", "Listo"], ["programado", "Programado…"], ["publicado", "Publicado…"], ["no_publicar", "No se publica"]];
  if (p.estado === "en_parte") opciones.splice(2, 0, ["en_parte", "Publicado en parte"]);
  const estado = h("select", { onchange: (ev) => {
    const a = ev.target.value;
    ev.target.value = p.estado;
    if (a === "programado") pedirFecha(k); else if (a === "publicado") pedirPublicado([k]); else if (a !== "en_parte") mover([k], a);
  } }, opciones.map(([v, t]) => h("option", { value: v }, v === p.estado ? t.replace("…", "") : t)));
  estado.value = p.estado;
  const nota = h("textarea", { rows: 2, maxLength: 2000, value: p.nota, placeholder: "Solo para ti", onchange: (ev) => cambiar("/api/nota", { flujo: p.flujo, id: p.id, nota: ev.target.value }, "Nota guardada") });
  info.replaceChildren(
    h("div", { class: "cabeza" }, h("h2", { id: "ficha-titulo" }, p.titulo), h("button", { type: "button", class: "boton", onclick: () => $("#ficha").close() }, "Cerrar")),
    p.tema && p.tema !== p.titulo ? h("p", { class: "tema" }, p.tema) : "",
    lineaDatos(p),
    ...p.avisos.map((x) => h("p", { class: "avisado" }, x.replace(/^(tiktok|instagram|facebook|youtube)/, (r) => REDES[r][0]))),
    h("div", { class: "campos" }, h("label", {}, "Estado", estado),
      h("button", { type: "button", class: "boton", onclick: () => pedirFecha(k), disabled: p.estado === "publicado" }, p.fecha && p.estado !== "publicado" ? `${corta(p.fecha)}, ${p.hora} · cambiar` : "Programar…"),
      p.estado === "en_parte" ? h("button", { type: "button", class: "boton", onclick: () => mover([k], "cerrado") }, "Lo que falta no va") : ""),
    h("div", { class: "pestanas", role: "tablist", "aria-label": "Redes" }, Object.entries(p.redes).map(([r, v]) => h("button", { type: "button", role: "tab", "aria-selected": String(r === ficha.red),
      class: v.estado === "publicado" ? "hecha" : "", onclick: () => { ficha.red = r; pintarFicha(); $("#ficha [aria-selected=true]").focus(); },
      onkeydown: (ev) => {
        const rs = Object.keys(p.redes), i = rs.indexOf(r) + { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
        if (rs[i]) { ficha.red = rs[i]; pintarFicha(); $("#ficha [aria-selected=true]").focus(); }
      } }, REDES[r][0]))),
    panelRed(p, ficha.red),
    h("div", { class: "campos" }, h("label", { class: "ancho" }, "Nota", nota)));
}

function bloque(titulo, texto, limite) {
  const n = [...texto].length;
  return h("div", { class: "texto" }, h("header", {}, h("strong", {}, titulo), h("span", { class: limite && n > limite ? "pasa" : "" }, limite ? `${miles(n)} de ${miles(limite)}` : `${miles(n)} caracteres`),
    h("button", { type: "button", class: "boton principal", onclick: () => copiar(texto, titulo) }, "Copiar")), h("pre", {}, texto));
}

function panelRed(p, r) {
  const v = p.redes[r], t = p.captions[r];
  const manda = (x) => cambiar("/api/red", { flujo: p.flujo, id: p.id, red: r, ...x }, `${REDES[r][0]}: guardado`);
  let textos = h("p", { class: "vacio" }, `caption.md no trae texto para ${REDES[r][0]}.`);
  if (t && r === "youtube") {
    const [titulo, ...resto] = t.split("\n");
    textos = [bloque("Título", titulo, TITULO_YT), bloque("Descripción", resto.join("\n").trim(), LIMITE.youtube)];
  } else if (t) textos = bloque("Caption", t, LIMITE[r]);
  let control;
  if (v.fuente === "medido") {
    control = h("p", {}, `Publicado${v.fecha ? " el " + corta(v.fecha) + (v.fecha.slice(11) ? " a las " + v.fecha.slice(11) : "") : ""}` + (v.vistas != null ? ` · ${miles(v.vistas)} vistas` : "") + (v.n > 1 ? ` · subido ${v.n} veces` : "") + " (medido) ",
      v.url && /^https?:/.test(v.url) ? h("a", { class: "liso", href: v.url, target: "_blank", rel: "noreferrer" }, "Abrir publicación") : "");
  } else {
    const fecha = h("input", { type: "datetime-local", value: v.fecha ? (v.fecha.length === 10 ? v.fecha + "T00:00" : v.fecha) : "", max: E.hoy + "T23:59" });
    const url = h("input", { type: "url", value: v.url || "", placeholder: "https://…" });
    const guarda = () => manda({ estado: "publicado", url: url.value.trim() || null, ...(fecha.value ? { fecha: fecha.value.replace(/T00:00$/, "") } : { sin_fecha: true }) });
    control = [h("div", { class: "segmento", role: "group", "aria-label": `Estado en ${REDES[r][0]}` }, [["pendiente", "Pendiente"], ["publicado", "Publicado"], ["no_va", "No va"]].map(([e, n]) =>
      h("button", { type: "button", "aria-pressed": String(v.estado === e), onclick: () => v.estado !== e && manda({ estado: e }) }, n))),
    v.estado === "publicado" && v.fuente === "manual" ? h("div", { class: "campos" }, h("label", {}, "Cuándo", fecha), h("label", { class: "ancho" }, "Enlace", url),
      h("button", { type: "button", class: "boton", onclick: guarda }, "Guardar"),
      v.url ? h("a", { class: "liso", href: v.url, target: "_blank", rel: "noreferrer" }, "Abrir") : "") : ""];
  }
  const ojo = r === "youtube" ? "En YouTube Studio → Audiencia responde «No, no está hecho para niños»." : p.archivos.video_4x5 && r !== "tiktok" ? "Reels: video.mp4 (9:16). Feed: video_4x5.mp4." : null;
  return h("div", { class: "panel-red", role: "tabpanel", "aria-label": REDES[r][0] }, control, textos, ojo && h("p", { class: "tema" }, ojo));
}

// ---------- pintar ----------
function pintarMedido() {
  const f = Object.values(E.medido_hasta).filter(Boolean).sort()[0];
  $("#medido").textContent = f ? `Métricas al ${corta(f)}` : "Sin métricas todavía";
}

function pintarFiltros() {
  const llena = (s, todos, ops) => { const v = s.value; s.replaceChildren(h("option", { value: "" }, todos), ...ops.map(([k, t]) => h("option", { value: k }, t))); s.value = ops.some(([k]) => k === v) ? v : ""; };
  const flujos = [...new Set(E.piezas.map((p) => p.flujo))].filter((f) => f !== "express_historia").map((f) => [f, FLUJOS[f] || f]);
  if (E.piezas.some((p) => p.modo === "express")) flujos.push(["express", "Express"]);
  llena($("#f-flujo"), "Todos los tipos", flujos.sort((a, b) => a[1].localeCompare(b[1])));
  llena($("#f-serie"), "Todas las series", [...new Set(E.piezas.map((p) => p.serie && p.serie.slug).filter(Boolean))].sort().map((s) => [s, mayus(s.replace(/-/g, " "))]));
  $("#limpiar").hidden = !Object.values(filtro).some(Boolean);
}

function pintar() {
  const main = $("#vista");
  const rollos = [...main.querySelectorAll(".lista, .dias")].map((x) => x.scrollTop);
  const [x0, y0, antes] = [main.scrollLeft, main.scrollTop, main.dataset.vista];
  for (const k of elegidas) if (!pieza(k)) elegidas.delete(k);
  pintarFiltros();
  pintarMedido();
  document.querySelectorAll(".vistas button").forEach((b) => (b.dataset.vista === vista ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  main.replaceChildren({ hoy: vistaHoy, board: vistaBoard, calendario: vistaCalendario }[vista]());
  main.dataset.vista = vista;
  if (antes === vista) {
    [...main.querySelectorAll(".lista, .dias")].forEach((x, i) => { x.scrollTop = rollos[i] || 0; });
    main.scrollTo(x0, y0);
  } else main.scrollTo(0, 0);
  pintarSeleccion();
  if ($("#ficha").open) pintarFicha();
}

for (const [t, v] of [["pointerdown", true], ["pointerup", false], ["pointercancel", false], ["dragend", false], ["drop", false]]) document.addEventListener(t, () => { apretado = v; }, true);

document.addEventListener("DOMContentLoaded", async () => {
  document.querySelectorAll(".vistas button").forEach((b) => b.addEventListener("click", () => { vista = b.dataset.vista; history.replaceState(null, "", "#" + vista); if (E) pintar(); }));
  $("#buscar").addEventListener("input", (ev) => { filtro.texto = ev.target.value; if (E) pintar(); });
  for (const k of ["flujo", "serie", "red"]) $("#f-" + k).addEventListener("change", (ev) => { filtro[k] = ev.target.value; pintar(); });
  $("#limpiar").addEventListener("click", () => { for (const k in filtro) filtro[k] = ""; $("#buscar").value = ""; for (const k of ["flujo", "serie", "red"]) $("#f-" + k).value = ""; pintar(); });
  $("#ficha").addEventListener("close", () => { ficha = null; document.body.append($("#avisos")); $("#ficha").replaceChildren(); });
  $("#fecha").addEventListener("close", () => ($("#ficha").open ? $("#ficha") : document.body).append($("#avisos")));
  $("#ficha").addEventListener("click", (ev) => { if (ev.target === $("#ficha")) $("#ficha").close(); });
  try {
    E = await pedir("/api/estado");
    pintar();
  } catch (x) {
    $("#vista").replaceChildren(h("p", { class: "vacio" }, `No se pudieron leer los registros: ${x.message}`));
  }
  vigilar();
});
