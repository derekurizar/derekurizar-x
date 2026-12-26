#!/usr/bin/env python3
"""encargo_entregas.py — lo que se le manda al cliente después del guion: el storyboard en PDF, el video con marca de agua y el final.

No es un comando: sus órdenes son las de encargo.py (`cuadros`, `storyboard`, `revision`, `final`). Todo sale de los TRABAJOs del
motor 3D (uno por capítulo) y queda en la carpeta del video, versionado (storyboard-v1, revision-v1…).

  cuadros      tres momentos reales de cada escena (cómo empieza, cómo va a la mitad y cómo queda) y los otros formatos → storyboard/cuadros/
  storyboard   con el visto bueno del encargo-revisor: storyboard/storyboard-vN.pdf y las muestras de música y de voz
  revision     el video completo (los capítulos unidos) con la marca de agua en todos sus cuadros: revision/…-revision-vN_<formato>.mp4
  final        con el último pago anotado: el MISMO render que aprobó el cliente, sin marca, y su .srt: final/
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import comprados as CO  # noqa: E402
import encargo as EN  # noqa: E402
import encargo3d as EN3  # noqa: E402

V3D, M3D = (os.path.join(RAIZ, "scripts", x) for x in ("video3d.py", "maqueta3d.py"))
LADOS = {"16:9": (16, 9), "9:16": (9, 16), "4:5": (4, 5), "1:1": (1, 1)}
MUESTRA_S = 30
SELLO_AVANCE = "AVANCE · NO ENVIAR"   # un storyboard con solo algunos capítulos: se mira por dentro
MUESTRARIO = os.path.join(RAIZ, "videos-comprados", "muestrario")   # una imagen genérica por tipo de animación (animaciones.json)
ALTO_HOJA = 880   # lo que cabe en el cuerpo de una hoja
CATALOGO = ("video/maqueta", "design/sets3d", "scripts/maqueta_tipos")   # lo que un constructor escribe, y es público


def correr(cmd, que):
    r = subprocess.run([str(x) for x in cmd], capture_output=True, text=True, cwd=RAIZ)
    if r.returncode:
        raise CO.Negado(f"{que}:\n" + "\n".join((r.stdout + r.stderr).strip().splitlines()[-14:]))
    return r.stdout


def trabajos_listos(E, solo=None):
    """Los TRABAJOs del video, con guion 3D y con el texto que el cliente aprobó. `solo`: los capítulos de un avance."""
    G, TS = EN.guion_aprobado(E), EN.trabajos(E)
    if not TS or len(TS) != len(EN.capitulos_de(G)):
        raise CO.Negado(f"falta preparar el 3D: encargo.py maqueta {E.orden()}")
    if solo:
        if not set(solo) <= {k for k, _T, _st in TS}:
            raise CO.Negado(f"--capitulo: este video tiene los capítulos {EN.lista_es([k for k, _T, _st in TS])}")
        TS = [x for x in TS if x[0] in solo]
    for _k, T, st in TS:
        if st["encargo"].get("huella") != EN.huella_guion(G):
            raise CO.Negado(f"{EN.rel(T)} se preparó con otro guion: repite encargo.py maqueta {E.orden()}")
        if not os.path.isfile(os.path.join(T, "guion.json")):
            raise CO.Negado(f"{EN.rel(T)} todavía no tiene guion 3D: corre el Workflow encargo3d")
    propuestas(E, TS)
    return G, TS


def propuestas(E, TS=None):
    """{escena del cliente: sus 2 o 3 propuestas de animación} de todos los capítulos (o de los de TS), ya pasadas por EN4."""
    out = {}
    for _k, T, st in TS or EN.trabajos(E):
        P = EN3.leer_propuestas(T)
        fallas = [f"falta {EN.rel(T)}/propuestas.json"] if P is None else EN3.revisar_propuestas(P, st)[0]
        if fallas:
            raise CO.Negado(f"las propuestas de animación de {EN.rel(T)} no pasan (las escribe el director en el Workflow encargo3d; `encargo3d.py propuestas`):\n  - " + "\n  - ".join(fallas[:6]))
        out.update({x["cliente"]: x for x in P["escenas"]})
    return out


def huella_3d(E):
    """Lo que se ve y se oye: el guion 3D de cada capítulo y lo que decidió el encargo. Cambia algo → otra huella."""
    h = hashlib.sha256()
    for _k, T, st in EN.trabajos(E):
        g = EN.leer(os.path.join(T, "guion.json")) if os.path.isfile(os.path.join(T, "guion.json")) else {}
        e = st["encargo"]
        h.update(json.dumps((EN3.leer_propuestas(T) or {}).get("escenas"), sort_keys=True, ensure_ascii=False).encode())   # el cliente también las lee
        h.update(json.dumps([{k: g.get(k) for k in ("estilo", "mundos", "mundo", "escenas", "pie", "velo_cierre")}, st.get("paleta"), st.get("musica"), st["encargo"].get("musica_alt"),
                             e.get("voz"), e.get("marca"), e.get("cierre"), e.get("formatos"), e.get("huella"), e.get("subtitulos")], sort_keys=True, ensure_ascii=False).encode())
    return h.hexdigest()[:16]


def fugas(E):
    """[(archivo, palabra)]: el nombre o los datos del cliente en el catálogo 3D, que es público."""
    c, M = E.P["cliente"], E.P.get("marca") or {}
    pal = {EN3.norm(x) for x in (c.get("nombre"), c.get("empresa"), c.get("aprueba"), M.get("contacto"), M.get("cierre"), CO.id_real(E.P)[11:].replace("-", " "))}
    pal = {p for p in pal if len(p) >= 5}
    desde, out = os.path.getmtime(os.path.join(E.carpeta, "brief.md")) if os.path.exists(os.path.join(E.carpeta, "brief.md")) else 0, []
    for d in CATALOGO:
        for base, _ds, fs in os.walk(os.path.join(RAIZ, d)):
            for f in fs:
                r = os.path.join(base, f)
                if f.endswith((".js", ".json", ".py", ".css", ".md")) and os.path.getsize(r) < 2_000_000 and os.path.getmtime(r) >= desde:
                    with open(r, encoding="utf-8", errors="ignore") as fh:
                        t = " " + EN3.norm(fh.read()) + " "
                    out += [(EN.rel(r), p) for p in sorted(pal) if f" {p} " in t]
    return out


def exigir_reserva(E):
    ff = fugas(E)
    if ff:
        raise CO.Negado("el catálogo 3D es público y trae algo del cliente; quítalo antes de seguir:\n  - " + "\n  - ".join(f"{r}: «{p}»" for r, p in ff))


# ---------------------------------------------------------------- los cuadros
def momentos(maq, desde, hasta):
    """Tres segundos de una escena, en orden: cómo empieza, cómo va a la mitad y cómo QUEDA, que es el cuadro grande: el último
    instante en que se lee todo lo que se lee, con lo que la escena construye ya construido y antes de que la cámara se vaya a la
    siguiente. (El primer instante con todos los rótulos enseñaba mapas a medio encender y trámites a medio hacer.)"""
    textos = [x for k in ("titulares", "cifras") for x in maq["capa"].get(k) or []] + [m for tr in maq.get("tramos") or [maq] for m in tr.get("marcas") or []]
    fin = max(desde + 0.3, hasta - 0.5)
    ts = [desde + 0.25 * k for k in range(int((fin - desde) / 0.25) + 1)] or [desde]

    def ve(t):
        return sum(x["t"] + 0.7 <= t <= float(x.get("hasta") or maq["duracion_s"]) - 0.3 for x in textos)
    mas = max(map(ve, ts))
    queda = max(t for t in ts if ve(t) == mas) if mas else fin
    empieza = min(desde + 0.4, queda)
    medio = (empieza + queda) / 2 if queda >= (desde + fin) / 2 else fin   # si lo que se lee se va pronto, el otro cuadro es el final
    return [round(x, 2) for x in (empieza, medio, queda)]


def en_paralelo(tareas, n=3):
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(n) as ex:
        return [f.result() for f in [ex.submit(t) for t in tareas]]


def dibujar(T, f, tmp, lote, d):
    """Los cuadros [(archivo, segundo)] de un TRABAJO en un formato, en JPG, en la carpeta d."""
    shutil.rmtree(tmp, ignore_errors=True)
    correr([sys.executable, M3D, "cuadro", os.path.join(T, "maqueta.json"), "--formato", f, "--salida", tmp, "--cache", os.path.join(T, "render3d", f.replace(":", "x"), "cuadros")]
           + [z for _n, t in lote for z in ("--t", "%.2f" % t)], f"no se pudieron dibujar los cuadros de {EN.rel(T)}")
    pngs = {float(re.search(r"_t([\d.]+)\.png$", p).group(1)): os.path.join(tmp, p) for p in os.listdir(tmp) if p.endswith(".png")}
    for nombre, t in lote:
        correr(["ffmpeg", "-y", "-v", "error", "-i", pngs[min(pngs, key=lambda x: abs(x - t))], "-vf", "scale='min(1100,iw)':-2", "-q:v", "3", os.path.join(d, nombre)], "ffmpeg")
    shutil.rmtree(tmp, ignore_errors=True)


def cmd_cuadros(a, E):
    EN.exigir_fase(E, "storyboard")
    exigir_reserva(E)
    solo = sorted({int(x) for x in re.findall(r"\d+", a.capitulo or "")})
    G, TS = trabajos_listos(E, solo)
    d = E.ruta("storyboard", "cuadros")
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    fmts = E.V["formatos"]
    J = {"formato": fmts[0], "escenas": {}, "segundos": {}, "otros": {}, "final": None}
    if solo and len(TS) < len(EN.capitulos_de(G)):   # un avance: se mira por dentro, no se le manda al cliente
        J["capitulos"] = [k for k, _T, _st in TS]
    en_paralelo([lambda T=T: correr([sys.executable, V3D, "guion", T, "--check", "--breve"], f"el guion 3D de {EN.rel(T)} no pasa sus gates") for _k, T, _st in TS])
    tareas = []   # (TRABAJO, formato, carpeta, [(archivo, segundo)])
    for k, T, st in TS:
        maq, tie = EN.leer(os.path.join(T, "maqueta.json")), EN.leer(os.path.join(T, "tiempos.json"))
        off = {x["n"]: (x["off"], x["off"] + x["dur"]) for x in tie["escenas"]}
        fin_ = (maq["capa"].get("cierre") or {}).get("t")
        tomas = EN.leer(os.path.join(T, "guion.json"))["escenas"]
        pide = []
        for x in st["encargo"]["escenas"]:
            ns = [e["n"] for e in tomas if e.get("cliente") == x["n"]]
            lo, hi = off[ns[0]][0], off[ns[-1]][1]
            J["escenas"][str(x["n"])] = [f"escena-{x['n']:02d}-{i}.jpg" for i in (1, 2, 3)]
            J["segundos"][str(x["n"])] = momentos(maq, lo, min(hi, fin_) if fin_ and fin_ > lo + 1 else hi)   # la hoja dice qué rótulos pasan entre un cuadro y otro
            pide += list(zip(J["escenas"][str(x["n"])], J["segundos"][str(x["n"])]))
        principal = pide[2]
        if fin_:
            J["final"] = "final.jpg"
            pide.append(("final.jpg", round(min(maq["duracion_s"] - 0.2, fin_ + 1.6), 2)))
        for f in fmts:
            fx = f.replace(":", "x")
            if f == fmts[0]:
                lote = pide
            else:   # de los otros formatos bastan la primera escena y la tarjeta final
                lote = ([(f"formato-{fx}-1.jpg", principal[1])] if k == TS[0][0] else []) + ([(f"formato-{fx}-2.jpg", pide[-1][1])] if fin_ else [])
                J["otros"].setdefault(f, []).extend(n for n, _t in lote)
            if lote:
                tareas.append((T, f, os.path.join(T, "_tmp", "cuadros_" + fx), lote))
    en_paralelo([lambda x=x: dibujar(*x, d) for x in tareas])
    J["huella"] = huella_3d(E)
    CO.escribir_json(os.path.join(d, "cuadros.json"), J)
    todos = [os.path.join(d, x) for xs in J["escenas"].values() for x in xs] + ([os.path.join(d, "final.jpg")] if J["final"] else [])
    w, h = LADOS[fmts[0]]
    lado = (300, round(300 * h / w)) if w >= h else (round(300 * w / h), 300)
    subprocess.run(["montage", *todos, "-tile", "6x" if w > h else "9x", "-geometry", f"{lado[0]}x{lado[1]}+6+6", os.path.join(d, "hoja.jpg")], capture_output=True, cwd=RAIZ)
    print(f"OK {len(todos)} cuadros de {len(J['escenas'])} escenas en {EN.rel(d)}/ (míralos juntos: hoja.jpg) · huella {J['huella']}"
          + (f"\nAVANCE: {'el capítulo' if len(J['capitulos']) == 1 else 'los capítulos'} {EN.lista_es(J['capitulos'])}: `encargo.py storyboard` arma su PDF sellado; el del cliente lleva todos" if J.get("capitulos") else ""))
    return 0


def cuadros(E):
    r = E.ruta("storyboard", "cuadros", "cuadros.json")
    if not os.path.isfile(r):
        raise CO.Negado(f"faltan los cuadros: encargo.py cuadros {E.orden()}")
    J = EN.leer(r)
    if J["huella"] != huella_3d(E):
        raise CO.Negado(f"el 3D cambió después de sacar los cuadros: encargo.py cuadros {E.orden()}")
    return J


def lineas_revisor(E):
    """Para el digesto del encargo-revisor: qué mira en la fase storyboard y la huella que copia."""
    if E.V["fase"] == "video":
        return lineas_revisor_video(E)
    r = E.ruta("storyboard", "cuadros", "cuadros.json")
    if E.V["fase"] != "storyboard" or not os.path.isfile(r):
        return []
    J, d = EN.leer(r), EN.rel(E.ruta("storyboard", "cuadros"))
    if J["huella"] != huella_3d(E):
        return ["", f"FASE storyboard: los cuadros son de otra versión; que corran `encargo.py cuadros {E.orden()}` antes de revisar"]
    mov = movimiento(EN.trabajos(E))
    out = ["", f"FASE storyboard · huella {J['huella']} · formato {J['formato']}", f"  TODOS JUNTOS {d}/hoja.jpg (una fila por cada dos o tres escenas, en orden: cómo empieza, a la mitad y cómo queda)"]
    T, PR = EN3.tipos(), propuestas(E, [x for x in EN.trabajos(E) if x[0] in J["capitulos"]] if J.get("capitulos") else None)
    if J.get("capitulos"):
        out.append(f"  ES UN AVANCE: solo {'el capítulo' if len(J['capitulos']) == 1 else 'los capítulos'} {EN.lista_es(J['capitulos'])}; revisa lo que hay")
    for n, xs in J["escenas"].items():
        x = PR[int(n)]
        p = EN3.elegida(x)
        out.append(f"  E{n}: {d}/{xs[2]} · se mueve: {mov.get(int(n), '—')}")
        out.append(f"      propuesta {p['id']} ({T[p['tipo']]['nombre']}, {p['encuadre']}): {EN3.llano(p['se_ve'])} · las otras: "
                   + " · ".join(f"{q['id']} {T[q['tipo']]['nombre']}: {EN3.llano(q['se_ve'])}" for q in x["propuestas"] if q is not p))
    out += [f"  FINAL {d}/{J['final']}"] if J["final"] else []
    return out + [f"  EN {f}: " + ", ".join(f"{d}/{x}" for x in xs) for f, xs in J["otros"].items()]


# ---------------------------------------------------------------- el storyboard en PDF
def movimiento(TS):
    """{escena del cliente: qué se mueve, en palabras del director}."""
    out = {}
    for _k, T, _st in TS:
        if not os.path.isfile(os.path.join(T, "guion.json")):   # un avance: ese capítulo todavía no se construye
            continue
        for e in EN.leer(os.path.join(T, "guion.json"))["escenas"]:
            if e.get("movimiento"):
                out.setdefault(e["cliente"], []).append(EN3.llano(e["movimiento"]))
    return {n: " ".join(dict.fromkeys(x)) for n, x in out.items()}


def cambios_3d(E, previo):
    """Las escenas del cliente que se ven distintas que en la última versión enviada."""
    ahora = por_escena(E)
    return [n for n, h in ahora.items() if (previo or {}).get("por_escena", {}).get(n) != h] if previo else []


def por_escena(E):
    """{escena del cliente: huella de sus tomas y de los mundos que usan}."""
    out = {}
    for _k, T, _st in EN.trabajos(E):
        g = EN.leer(os.path.join(T, "guion.json"))
        for e in g["escenas"]:
            mundo = (g.get("mundos") or {}).get(e.get("mundo")) or g.get("mundo")
            out.setdefault(str(e["cliente"]), []).append([{k: v for k, v in e.items() if k != "movimiento"}, mundo])
    return {n: hashlib.sha256(json.dumps(x, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:12] for n, x in out.items()}


def abiertas_por_escena(E, G):
    """{escena: [(número, pregunta) del guion que sigue sin respuesta]}: lo que se ve ahí puede cambiar con lo que conteste el cliente."""
    out = {}
    for x in EN.por_confirmar(E, G, E.ficha()):
        for n in x["escenas"]:
            out.setdefault(n, []).append((x["n"], x["pregunta"] or x["supone"]))
    return out


def tambien_se_lee(TS, J=None):
    """{escena del cliente: ([rótulos que el 3D escribe y el cliente no aprobó como texto], [los que no salen en sus tres cuadros])}:
    también los va a ver, así que su hoja los lista, cada uno una vez y sin repetir lo aprobado. Con los segundos de los cuadros
    (`J["segundos"]`) dice cuáles pasan entre un cuadro y otro."""
    out = {}
    for _k, T, st in TS:
        if not os.path.isfile(os.path.join(T, "guion.json")):
            continue
        aprobado = {x["n"]: EN3.norm(x.get("en_pantalla")) for x in st["encargo"]["escenas"]}
        ventanas = {}   # texto → [(desde, hasta)] en la maqueta ya construida
        rm = os.path.join(T, "maqueta.json")
        if os.path.isfile(rm):
            maq = EN.leer(rm)
            for o in [m for tr in maq.get("tramos") or [maq] for m in tr.get("marcas") or []] + [x for k in ("titulares", "cifras") for x in (maq.get("capa") or {}).get(k) or []]:
                for c in ("texto", "kicker", "valor", "rotulo"):
                    if o.get(c):
                        ventanas.setdefault(EN3.norm(o[c]), []).append((float(o.get("t") or 0), float(o.get("hasta") or maq["duracion_s"])))
        for n, _clase, t in EN3.en_pantalla(EN.leer(os.path.join(T, "guion.json"))["escenas"]):
            a, nt = aprobado.get(n), EN3.norm(t)
            if a is None or not nt or nt == a or a.startswith(nt + " "):   # lo aprobado, o su primera parte (el valor de la cifra)
                continue
            if a and nt.startswith(a + " "):   # lo aprobado con algo más: se lista solo lo que se añadió
                partes = t.split(" · ")
                t = next((" · ".join(partes[i:]) for i in range(1, len(partes)) if EN3.norm(" · ".join(partes[i:])) == nt[len(a) + 1:]), t)
            ve, fuera = out.setdefault(n, ([], []))
            if t in ve or t in fuera:
                continue
            seg = ((J or {}).get("segundos") or {}).get(str(n))
            vs = [w for k, ws in ventanas.items() if k and (k in EN3.norm(t) or EN3.norm(t) in k) for w in ws]
            (fuera if seg and vs and not any(lo + 0.3 <= x <= hi for x in seg for lo, hi in vs) else ve).append(t)
    return out


def muestra(tipo, d):
    """La imagen del muestrario de un tipo de animación, relativa a la carpeta del PDF."""
    r = os.path.join(MUESTRARIO, tipo + ".jpg")
    if not os.path.isfile(r):
        raise CO.Negado(f"falta la imagen de muestra del tipo «{tipo}»: {EN.rel(r)}")
    return os.path.relpath(r, d)


def medidas(formato, alto):
    """(alto de la tira de cuadros, ancho del principal, ancho de los chicos) para que quepa en `alto` sin recortar ningún cuadro."""
    w, h = LADOS[formato]
    if w > h:   # el principal a la derecha y, a su izquierda, cómo empieza y cómo termina
        alto = max(150, min(250, alto, int((672 - 6) / (1.5 * w / h))))
        return alto, round(alto * w / h), round((alto - 6) / 2 * w / h)
    alto = max(150, min(230, alto))
    return alto, round(alto * w / h), round(alto * w / h)


def hoja_escena(E, G, J, x, k, ini, cap, mov, PR, T, cambiadas, abiertas, pre, d, rotulos):
    """El cuerpo de la hoja de UNA escena: sus tres cuadros, la voz aprobada, lo que se lee, sus propuestas con una casilla cada una
    y dónde comentar. Los cuadros se achican lo que haga falta para que todo quepa."""
    e_, n, L = CO.esc, x["n"], CO._lineas
    pr = PR[n]
    rec = EN3.elegida(pr)
    otras = [p for p in pr["propuestas"] if p is not rec]
    m = mov.get(n) or EN3.llano(rec["se_mueve"])
    eligio = bool(pr.get("elegida"))
    dudas = abiertas.get(n) or []
    w, h = LADOS[J["formato"]]
    ancho = w > h
    etiquetas = ('<span class="nueva">Cambió</span>' if str(n) in cambiadas else "") + ('<span class="por-confirmar">Dato por confirmar</span>' if dudas else "")
    cab = f'<div class="plano-cab"><b>{n}</b><span>{e_(cap)}{EN.reloj(ini[k])} a {EN.reloj(ini[k + 1])}</span>{etiquetas}</div>'
    voz = f'<p class="voz">{e_(x["texto"])}</p>'
    ve_, fuera_ = rotulos.get(n) or ([], [])
    mas = " · ".join(ve_) + ((". " if ve_ else "") + "Entre un cuadro y otro: " + " · ".join(fuera_) if fuera_ else "")
    ficha = ('<dl class="ficha-esc">' + (f'<div><dt>Se lee en pantalla</dt><dd class="lee">{e_(x.get("en_pantalla") or "")}</dd>' + (f'<dd>{"Y los rótulos" if x.get("en_pantalla") else "Los rótulos"}: {e_(mas)}</dd>' if mas else "") + '</div>'
                                         if x.get("en_pantalla") or mas else "")
             + f'<div><dt>Paso a la escena que sigue</dt><dd>{e_(EN3.llano(pr["paso"]))}</dd></div></dl>')
    filas = (f'<div class="prop rec"><div class="marca"><span class="caja"></span><b>{rec["id"]}</b></div><div class="txt">'
             f'<p class="tipo">{e_(T[rec["tipo"]]["nombre"])}<span>{e_(rec["encuadre"])} · {"la que usted eligió" if eligio else "recomendada"}: es la de los cuadros</span></p>'
             f'<p>{e_(m)}</p><p class="pq">{e_(EN3.llano(rec["por_que"] if eligio else pr["razon"]))}</p></div></div>')
    alto_props = 34 + 30 + 18 * L(m, 86) + 17 * L(EN3.llano(pr["razon"]), 92)
    for p in otras:
        desc = EN3.llano(p["se_ve"]) + " " + EN3.llano(p["se_mueve"])
        filas += (f'<div class="prop"><div class="marca"><span class="caja"></span><b>{p["id"]}</b></div><img src="{muestra(p["tipo"], d)}" alt="">'
                  f'<div class="txt"><p class="tipo">{e_(T[p["tipo"]]["nombre"])}<span>{e_(p["encuadre"])} · imagen de muestra</span></p>'
                  f'<p>{e_(desc)}</p><p class="pq">{e_(EN3.llano(p["por_que"]))}</p></div></div>')
        alto_props += max(98, 34 + 18 * L(desc, 62) + 17 * L(EN3.llano(p["por_que"]), 66))
    props = f'<h4 class="prop-t">Cómo animar esta escena<span>Marque la opción que prefiere</span></h4>{filas}'
    nota = ""
    if dudas:
        nota = '<p class="duda-esc">Por confirmar: ' + " ".join(f'<b>pregunta {q} del guion</b>, «{e_(t if len(t) <= 130 else t[:127].rsplit(" ", 1)[0] + "…")}»' + (";" if i < len(dudas) - 1 else ".") for i, (q, t) in enumerate(dudas)) + ' Lo que se ve aquí puede cambiar con su respuesta.</p>'
    coment = '<div class="respuesta"><span>Comentarios de esta escena</span></div>'
    fijo = 40 + 21.5 * L(x["texto"], 82 if ancho else 46) + 12 + (22 + 18 * max(L(x.get("en_pantalla") or "", 40), L(EN3.llano(pr["paso"]), 40))) + alto_props + (30 + 18 * len(dudas) if dudas else 0) + 50
    cs = J["escenas"][str(n)]
    if ancho:   # la tira se encoge sola (CSS) si la hoja va llena: los cuadros nunca se recortan ni empujan el pie
        cuadros = (f'<div class="cuadros ancha" style="--r:{w}/{h}"><div class="col"><img src="{pre}{cs[0]}" alt=""><img src="{pre}{cs[1]}" alt=""></div>'
                   f'<img src="{pre}{cs[2]}" alt=""></div>')
        return f'<div class="escena-hoja">{cab}{cuadros}{voz}{ficha}{props}{nota}{coment}</div>'
    alto, wp, _wc = medidas(J["formato"], ALTO_HOJA - (fijo - 21.5 * L(x["texto"], 46)))
    cuadros = '<div class="cuadros">' + "".join(f'<img src="{pre}{c}" alt="" style="width:{wp}px;height:{alto}px">' for c in cs) + "</div>"
    return f'<div class="escena-hoja">{cab}<div class="arriba">{cuadros}{voz}</div>{ficha}{props}{nota}{coment}</div>'


def bloques_vistazo(D, G, J, PR, T, ini, pre, caps):
    """[(fn, alto)]: todo el video en miniaturas, por capítulo, con el número, el minuto y el tipo de animación de cada escena."""
    e_, (w, h) = CO.esc, LADOS[J["formato"]]
    por_fila = 4 if w > h else 6
    ancho = (672 - 10 * (por_fila - 1)) // por_fila
    alto_img = round(ancho * h / w)
    cuenta = {}
    for x in PR.values():
        t = EN3.elegida(x)["tipo"]
        cuenta[t] = cuenta.get(t, 0) + 1
    resumen = " · ".join(f"{T[t]['nombre']} ({c})" for t, c in sorted(cuenta.items(), key=lambda kv: -kv[1]))
    out = [(lambda: D.h1("El video de un vistazo") + f'<p>Las {sum(len(ks) for _n, _t, ks in caps)} escenas en orden, con el cuadro principal de cada una y el tipo de animación que proponemos. '
            f'En total: {e_(resumen)}.</p>', 110)]
    varios = len(EN.capitulos_de(G)) > 1
    for n, titulo, ks in caps:
        for f0 in range(0, len(ks), por_fila):
            cap = f'<div class="capitulo">Capítulo {n}. {e_(titulo)}<span>{EN.reloj(ini[ks[0]])} a {EN.reloj(ini[ks[-1] + 1])}</span></div>' if varios and f0 == 0 else ""
            minis = "".join(f'<div class="mini" style="width:{ancho}px"><img src="{pre}{J["escenas"][str(G["escenas"][k]["n"])][2]}" alt="" style="height:{alto_img}px">'
                            f'<p><b>{G["escenas"][k]["n"]}</b>{EN.reloj(ini[k])}<span>{e_(T[EN3.elegida(PR[G["escenas"][k]["n"]])["tipo"]]["nombre"])}</span></p></div>' for k in ks[f0:f0 + por_fila])
            out.append((lambda h_=cap + f'<div class="vistazo">{minis}</div>': h_, alto_img + 52 + (46 if cap else 0)))
    return out


def bloques_muestrario(D, PR, T, d):
    """[(fn, alto)]: los tipos de animación que aparecen en las propuestas de este video, cada uno con su imagen de muestra."""
    e_ = CO.esc
    usados = [t for t in T if any(p["tipo"] == t for x in PR.values() for p in x["propuestas"])]
    out = [(lambda: D.h1("Los tipos de animación") + '<p>Cada escena trae dos o tres maneras de animarla. Estas son las que aparecen en este storyboard; las imágenes son '
            'muestras, no de su video.</p>', 96)]
    for f0 in range(0, len(usados), 3):
        fichas = "".join(f'<div class="tipo-m"><img src="{muestra(t, d)}" alt=""><b>{e_(T[t]["nombre"])}</b><p>{e_(T[t]["que_es"])}</p><p class="sirve">Sirve para: {e_(T[t]["sirve"][:1].lower() + T[t]["sirve"][1:])}</p></div>'
                         for t in usados[f0:f0 + 3])
        alto = 120 + 42 + max(17 * CO._lineas(T[t]["que_es"], 36) + 17 * CO._lineas("Sirve para: " + T[t]["sirve"], 36) for t in usados[f0:f0 + 3])
        out.append((lambda h_=f'<div class="muestrario">{fichas}</div>': h_, alto))
    return out


def paginas(E, G, TS, J, n, fecha, cambiadas, musica, voz_en, d):
    """Las hojas del storyboard. Con `J["capitulos"]` es un AVANCE: solo esos capítulos, sellado, para mirarlo antes de seguir."""
    P, V, T, e_, st = E.P, E.V, E.T, CO.esc, TS[0][2]
    em, borrador = CO.emisor(E.base)
    todos, avance = EN.capitulos_de(G), J.get("capitulos")
    caps = [c for c in todos if not avance or c[0] in avance]
    D = CO.Doc(T, em, "Storyboard" if avance else f"Storyboard v{n}", f"{P['nombre']} · {G['titulo']}", SELLO_AVANCE if avance else CO.sello(P, borrador))
    enc, g3 = st["encargo"], EN.leer(os.path.join(TS[0][1], "guion.json"))
    PR, TA, abiertas = propuestas(E, TS), EN3.tipos(), abiertas_por_escena(E, G)
    CO.portada(D, "Storyboard para aprobación", G["titulo"], G["sinopsis"],
               [("Avance", f"{'Capítulo' if len(avance) == 1 else 'Capítulos'} {EN.lista_es(avance)} de {len(todos)}") if avance else ("Versión", f"{n}"), ("Fecha", fecha), ("Proyecto", P["nombre"]), ("Video", f"{V['n']} de {len(P['videos'])}"), ("Duración", CO.duracion_texto(V["duracion_s"])),
                ("Formato", ", ".join(V["formatos"])), ("Guion", f"v{V['aprobado']['guion']['v']}, " + ("todavía sin aprobar (ensayo)" if P.get("ensayo") else f"aprobado el {V['aprobado']['guion']['fecha']}"))],
               (P["cliente"]["nombre"], P["cliente"].get("aprueba")))
    fase, usadas, pre = CO.fase_def(T, "storyboard"), V["fases"]["storyboard"]["rondas"], os.path.relpath(E.ruta("storyboard", "cuadros"), d) + "/"
    tok = json.load(open(os.path.join(RAIZ, "design", "tokens.json"), encoding="utf-8"))["noche"]
    pal = tok["paletas"][st["paleta"]]
    M = P.get("marca") or {}
    acento = enc["marca"].get("acento") or pal["acento"]
    colores = [(acento, "Color principal", "Lo que hay que mirar" + (", con su color" if M.get("primario") else "")), (tok["texto"]["principal"] if isinstance(tok["texto"], dict) and "principal" in tok["texto"] else pal["serie"][1], "Textos", "Los títulos y lo que se lee sobre la imagen"),
               (pal["fondo"], "Tarjeta final", "El fondo de su logo y su contacto" if M.get("logo") else "El fondo de su nombre y su contacto")]
    ancho = LADOS[J["formato"]][0] > LADOS[J["formato"]][1]
    comp = comparacion_estilos(E, J, d)[0]
    estilo_ = lambda: D.h1("Cómo se va a ver y a oír") + D.h2("El estilo") + f'<p>{e_((g3.get("estilo") or {}).get("para_cliente"))}</p>' + comp   # noqa: E731
    # cada bloque se arma al colocarlo (D.h2 numera en el orden en que se llama)
    colores_ = lambda: (D.h2("Los colores") + '<div class="muestras">' + "".join(f'<div class="muestra"><i style="background:{c}"></i><b>{e_(k)}</b>{e_(v)}</div>' for c, k, v in colores) + "</div>"   # noqa: E731
                        + (PROVISIONAL_COLOR if not M.get("primario") else ""))
    una = len(cambiadas) == 1
    voz_ = lambda: (D.h2("La voz y la música") + '<table class="det ficha">'   # noqa: E731
                    + f'<tr><th>Voz</th><td>{e_(enc["voz"]["nombre"])}. {e_(voz_en)}</td></tr><tr><th>Música</th><td>{html_musica(musica)}</td></tr>'
                    + f'<tr><th>Subtítulos</th><td>{"Van escritos en el video." if enc.get("subtitulos") else "Se entregan en un archivo aparte (.srt), no van sobre la imagen."}</td></tr></table>'
                    + ((D.h2(f"Qué cambió desde la versión {n - 1}") + f'<p>{"Cambió la escena" if una else "Cambiaron las escenas"} {", ".join(cambiadas)}; {"va marcada" if una else "van marcadas"} con «Cambió».</p>') if cambiadas else ""))
    pend = sorted(k for k in abiertas if k in PR)
    revisar = lambda: (D.h2("Cómo revisar este storyboard") + '<ol class="numerada"><li>Cada escena ocupa una página y trae tres cuadros reales del video, no dibujos: '
               + ("en grande, cómo queda la escena; en pequeño, cómo empieza y cómo va a la mitad" if ancho else "cómo empieza, cómo va a la mitad y cómo queda") + '.</li>'
               '<li>Debajo van dos o tres maneras de animar esa escena. La recomendada es la de los cuadros; si prefiere otra, marque su casilla y la escena se rehace así.</li>'
               '<li>El texto de la voz es el del guion; aquí se revisa lo que se ve: el lugar, las personas, los objetos, los colores y lo que se lee.</li>'
               + (f'<li>{"La escena" if len(pend) == 1 else "Las escenas"} {EN.lista_es(pend)} {"lleva" if len(pend) == 1 else "llevan"} la nota «Dato por confirmar»: {"depende" if len(pend) == 1 else "dependen"} de una pregunta del guion que sigue abierta.</li>' if pend else "")
               + f'<li>Puede contestar en estas páginas o en una sola lista con el número de escena. Esta fase incluye {fase["rondas"]} rondas de cambios'
               + (f' y ya se {"usó" if usadas == 1 else "usaron"} {usadas}' if usadas else "") + '.</li></ol>')
    alto_comp = (240 if ancho else 320) if comp else 0
    CO.paginar(D, [(estilo_, 150 + alto_comp), (colores_, 150 + (90 if not M.get("primario") else 0)), (voz_, 185 + (36 * len(musica) if len(musica) > 1 else 0) + (70 if cambiadas else 0)),
                   (revisar, 250 + (40 if pend else 0))], ALTO_HOJA)
    seg, ini = EN.estimar(G)[0], [0.0]
    for s_ in seg:
        ini.append(ini[-1] + s_)
    CO.paginar(D, bloques_vistazo(D, G, J, PR, TA, ini, pre, caps), ALTO_HOJA)
    CO.paginar(D, bloques_muestrario(D, PR, TA, d), ALTO_HOJA)
    mov, rotulos = movimiento(TS), tambien_se_lee(TS, J)
    D.secciones.append(("", "Escena por escena", len(D.paginas) + 1))   # sin título ni número en la hoja (cada escena llena la suya): los títulos numerados no saltan
    D.n2 = 0
    for nc, titulo, ks in caps:
        for k in ks:
            D.hoja(hoja_escena(E, G, J, G["escenas"][k], k, ini, f"Capítulo {nc}. {titulo} · " if len(todos) > 1 else "", mov, PR, TA, cambiadas, abiertas, pre, d, rotulos))
    hojas = []
    if J.get("final"):
        w = LADOS[J["formato"]]
        hh = 248 if w[0] > w[1] else 260
        hojas.append((lambda: D.h1("El final") + f'<div class="plano"><div class="plano-cab"><b>Final</b><span>Los últimos segundos, quietos</span></div><img src="{pre}{J["final"]}" alt="" style="height:{hh}px;width:auto"></div>', hh + 122))
    if J["otros"]:
        hojas.append((lambda: D.h1("Los otros formatos") + "<p>Es el mismo video, vuelto a encuadrar para cada forma; no se recorta.</p>"
                      + "".join(D.h2(f) + '<div class="otros">' + "".join(f'<img src="{pre}{c}" alt="">' for c in cs[:3]) + "</div>" for f, cs in J["otros"].items()), 100 + 330 * len(J["otros"])))
    pago = next((p for p in T["pagos"] if p["id"] == "storyboard"), None)
    hojas.append((lambda: D.h1("Aprobación") + '<p>Al aprobar este storyboard queda definido lo siguiente:</p><div class="aprueba"><ul class="vineta">'
                  '<li>El estilo, los colores y cómo se anima cada escena.</li><li>Lo que se lee en pantalla y la tarjeta final.</li><li>La voz y la música.</li></ul></div>'
                  f'<p>Con esta aprobación{" y el pago del %s %%" % pago["porcentaje"] if pago else ""} empieza la producción: se graba la voz y se anima el video completo. Un cambio de lo que se ve después de este punto '
                  f'usa una de las rondas del video; una ronda adicional de storyboard cuesta {CO.q(T["extras"]["ronda_storyboard"]["precio"])}.</p>' + CO.firmas(P["cliente"], em), 420))
    CO.paginar(D, hojas, ALTO_HOJA)
    return D.html()


PROVISIONAL_COLOR = ('<div class="decide"><p>Todavía no tenemos los colores de su marca: estos son provisionales.</p><ul class="opciones">'
                     '<li><span class="caja"></span><span>Están bien así</span></li><li><span class="caja"></span><span>Usar los colores de nuestra marca (nos envían su manual o sus colores)</span></li></ul></div>')


def pistas(E):
    """La música del video y sus alternativas (`maqueta --musica-alt`), en orden: la primera es la recomendada."""
    st = EN.trabajos(E)[0][2]
    cat = {x["id"]: x for x in EN.leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"]}
    return [cat[i] for i in dict.fromkeys([st["musica"]] + list(st["encargo"].get("musica_alt") or []))]


def muestra_musica(E, d, n, grabar=True):
    """Los primeros segundos de cada pista propuesta, para que el cliente las oiga → [pista + {muestra, letra}]."""
    ps, out = pistas(E), []
    for k, pista in enumerate(ps):
        letra = "ABC"[k] if len(ps) > 1 else ""
        nombre = f"muestra-musica{'-v%d' % n if n else ''}{'-' + letra if letra else ''}.mp3"
        if grabar:
            correr(["ffmpeg", "-y", "-v", "error", "-i", os.path.join(RAIZ, "design", "musica", pista["archivo"]), "-t", MUESTRA_S, "-af", f"afade=t=out:st={MUESTRA_S - 2}:d=2", os.path.join(d, nombre)], "ffmpeg (la muestra de música)")
        out.append(dict(pista, muestra=nombre, letra=letra))
    return out


def html_musica(ms):
    """Una pista: su ambiente y su muestra. Dos o tres: una casilla por cada una; la primera es la recomendada."""
    e_ = CO.esc

    def ambiente(m):
        return m["ambiente"][:1].upper() + m["ambiente"][1:].split(":")[0]
    if len(ms) == 1:
        return f'{e_(ambiente(ms[0]))}. Va {MUESTRA_S} segundos de muestra en el archivo adjunto {e_(ms[0]["muestra"])}; en el video suena baja, debajo de la voz.'
    return (f'Van {MUESTRA_S} segundos de muestra de cada opción; en el video suena baja, debajo de la voz. Marque la que prefiere.<ul class="opciones">'
            + "".join(f'<li><span class="caja"></span><span><b>{m["letra"]}</b> · {e_(ambiente(m))}{" (recomendada)" if k == 0 else ""}<span class="de">{e_(m["muestra"])}</span></span></li>' for k, m in enumerate(ms)) + "</ul>")


def cmd_storyboard(a, E):
    EN.exigir_fase(E, "storyboard")
    exigir_reserva(E)
    rj = E.ruta("storyboard", "cuadros", "cuadros.json")
    G, TS = trabajos_listos(E, EN.leer(rj).get("capitulos") if os.path.isfile(rj) else None)
    J = cuadros(E)
    if J.get("capitulos"):
        return avance(a, E, G, TS, J)
    p = EN.falta_revisor(E, "storyboard")
    if p:
        raise CO.Negado(p)
    n, fecha, d = EN.version(E, "storyboard"), CO.hoy(a.fecha).isoformat(), E.ruta("storyboard")
    aviso = comparacion_estilos(E, J, d)[1]
    if aviso:
        print("AVISO " + aviso)
    previo = EN.anterior(E, "storyboard")
    if previo and previo.get("huella") == J["huella"]:
        raise CO.Negado(f"se ve igual que la v{n - 1}, que ya se le mandó al cliente")
    voz = os.path.join(d, "muestra-voz.mp3")
    if not os.path.isfile(voz) and not a.sin_muestra:
        raise CO.Negado(f"falta la muestra de voz ({EN.rel(voz)}): graba la primera oración del guion con la voz del encargo (fases/storyboard.md), o usa --sin-muestra")
    con_voz = os.path.isfile(voz)
    musica = muestra_musica(E, d, n)
    base = os.path.join(d, f"storyboard-v{n}")
    cambiadas = cambios_3d(E, previo)
    with open(base + ".html", "w", encoding="utf-8") as f:
        f.write(CO.armar_documento(E.base, f"Storyboard v{n} · {G['titulo']}",
                                   paginas(E, G, TS, J, n, fecha, cambiadas, musica, "Va una muestra en el archivo adjunto muestra-voz.mp3." if con_voz else "La muestra va en un mensaje aparte.", d), "storyboard.html"))
    if not a.sin_pdf and not CO.exportar_pdf(base + ".html", base + ".pdf", os.path.join(d, "png")):
        return 1
    CO.escribir_json(base + ".json", {"v": n, "fecha": fecha, "huella": J["huella"], "por_escena": por_escena(E), "archivos": [f"storyboard-v{n}.pdf"] + [m["muestra"] for m in musica] + (["muestra-voz.mp3"] if con_voz else [])})
    print(f"OK {EN.rel(base)}.pdf\nMíralo página por página ({EN.rel(os.path.join(d, 'png'))}/). Cuando se lo mandes al cliente: encargo.py enviado {E.orden()} --que storyboard")
    return 0


def avance(a, E, G, TS, J):
    """El PDF de los capítulos que ya están, sellado: para mirar el camino antes de construir el resto. No es una versión: no pide
    revisor ni muestra de voz, y `enviado` no lo encuentra."""
    d = E.ruta("storyboard", "avance")
    os.makedirs(d, exist_ok=True)
    base = os.path.join(d, "avance-c" + "-".join(map(str, J["capitulos"])))
    aviso = comparacion_estilos(E, J, d)[1]
    if aviso:
        print("AVISO " + aviso)
    musica = muestra_musica(E, d, 0)
    with open(base + ".html", "w", encoding="utf-8") as f:
        f.write(CO.armar_documento(E.base, f"Avance del storyboard · {G['titulo']}", paginas(E, G, TS, J, 0, CO.hoy(a.fecha).isoformat(), [], musica, "La muestra va con el storyboard completo.", d), "storyboard.html"))
    if not a.sin_pdf and not CO.exportar_pdf(base + ".html", base + ".pdf", os.path.join(d, "png")):
        return 1
    print(f"OK {EN.rel(base)}.pdf · {SELLO_AVANCE.lower()}\nMíralo página por página ({EN.rel(os.path.join(d, 'png'))}/). El del cliente sale con todos los capítulos: `encargo.py cuadros {E.orden()}` sin --capitulo.")
    return 0


def cmd_elegir(a, E):
    """El cliente marcó en su storyboard otra propuesta para una o varias escenas: queda como `elegida` en propuestas.json del
    capítulo y se imprimen los args del Workflow (`desde: "ronda"`) de cada capítulo que hay que rehacer."""
    EN.exigir_fase(E, "storyboard")
    pares, TA = {}, EN3.tipos()
    for x in a.eleccion:
        m = re.fullmatch(r"(\d+)=([A-Ca-c])", x)
        if not m:
            raise CO.Negado(f"«{x}»: cada elección va como ESCENA=LETRA (por ejemplo 7=B)")
        pares[int(m.group(1))] = m.group(2).upper()
    propuestas(E)
    cambios = []   # (TRABAJO, propuestas.json nuevo, notas)
    for _k, T, _st in EN.trabajos(E):
        P, notas, toca = EN3.leer_propuestas(T), [], False
        for x in P["escenas"]:
            letra = pares.pop(x["cliente"], None)
            if letra is None:
                continue
            p = next((q for q in x["propuestas"] if q["id"] == letra), None)
            if not p:
                raise CO.Negado(f"la escena {x['cliente']} no tiene propuesta {letra} (tiene {', '.join(q['id'] for q in x['propuestas'])})")
            if EN3.elegida(x) is not p:
                notas.append(f"Escena {x['cliente']}: el cliente eligió la propuesta {letra} ({TA[p['tipo']]['nombre']}, {p['encuadre']}): {EN3.llano(p['se_ve'])} {EN3.llano(p['se_mueve'])}")
            toca = toca or x.get("elegida") != letra
            x["elegida"] = letra
        if toca:
            cambios.append((T, P, notas))
    if pares:
        raise CO.Negado(f"no hay escena {EN.lista_es(sorted(pares))} en este video")
    for T, P, _n in cambios:
        CO.escribir_json(os.path.join(T, "propuestas.json"), P)
    rehacer = [(T, n) for T, _P, n in cambios if n]
    print(f"OK video {E.V['n']}: {len(a.eleccion)} elección(es) anotada(s)" + ("" if rehacer else "; todas eran la propuesta que ya está construida: no hay nada que rehacer"))
    if rehacer:
        print('Workflow encargo3d con `desde: "ronda"`, un capítulo a la vez; después `cuadros`, el revisor y `storyboard`:')
        for T, notas in rehacer:
            print("  " + json.dumps({"trabajo": EN.rel(T), "formatos": E.V["formatos"], "desde": "ronda", "notas": " ".join(notas)}, ensure_ascii=False))
    return 0


# ---------------------------------------------------------------- el mismo cuadro en dos o tres estilos
def estilos_cliente():
    """{id: {nombre, es}} de videos-comprados/estilos.json: los estilos que se le pueden enseñar a un cliente, con sus palabras."""
    with open(os.path.join(RAIZ, "videos-comprados", "estilos.json"), encoding="utf-8") as fh:
        return {x["id"]: x for x in json.load(fh)["estilos"]}


def cmd_estilos(a, E):
    """Saca el cuadro en que queda UNA escena en su estilo y en uno o dos más, para que el cliente compare con su propio video y no con
    una descripción: storyboard/estilos/<id>.jpg y estilos.json. Solo cambia el estilo del mundo de esa escena, en una copia."""
    EN.exigir_fase(E, "storyboard")
    exigir_reserva(E)
    G, TS = trabajos_listos(E, sorted({k for k, _T, _st in EN.trabajos(E) if os.path.isfile(os.path.join(_T, "guion.json"))}) or None)
    EC = estilos_cliente()
    pedidos = [x for x in re.split(r"[,\s]+", a.estilos or "") if x]
    if not 1 <= len(pedidos) <= 2 or set(pedidos) - set(EC) or len(set(pedidos)) < len(pedidos):
        raise CO.Negado(f"--estilos: uno o dos, distintos, de {', '.join(EC)} (videos-comprados/estilos.json); el del video va solo")
    donde = next(((T, st, x) for _k, T, st in TS for x in st["encargo"]["escenas"] if a.escena in (None, x["n"])), None)
    if not donde:
        raise CO.Negado(f"--escena {a.escena}: no está entre las escenas ya construidas de este video")
    T, st, x = donde
    g = EN.leer(os.path.join(T, "guion.json"))
    tomas = [e for e in g["escenas"] if e.get("cliente") == x["n"]]
    ge = g.get("estilo")
    actual = ((g.get("mundos") or {}).get(tomas[-1].get("mundo")) or {}).get("estilo") or (ge.get("id") if isinstance(ge, dict) else ge)
    if actual not in EC:
        raise CO.Negado(f"la escena {x['n']} va en el estilo «{actual}», que no se compara de cerca: elige otra con --escena (un lugar, no un mapa)")
    if actual in pedidos:
        raise CO.Negado(f"«{actual}» ya es el estilo de la escena {x['n']}: en --estilos van los otros")
    if not all(os.path.isfile(os.path.join(T, z)) for z in ("maqueta.json", "tiempos.json")):
        raise CO.Negado(f"{EN.rel(T)} todavía no tiene su maqueta: saca primero los cuadros (encargo.py cuadros {E.orden()})")
    maq, tie = EN.leer(os.path.join(T, "maqueta.json")), EN.leer(os.path.join(T, "tiempos.json"))
    off = {z["n"]: (z["off"], z["off"] + z["dur"]) for z in tie["escenas"]}
    t = momentos(maq, off[tomas[0]["n"]][0], off[tomas[-1]["n"]][1])[2]
    mid = next((tr.get("mundo") for tr in maq.get("tramos") or [] if tr["desde"] <= t < tr["hasta"]), None)
    d, f = E.ruta("storyboard", "estilos"), E.V["formatos"][0]
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)

    def uno(est):
        v = json.loads(json.dumps(maq))
        if est != actual:   # solo el mundo de esa escena cambia de estilo; la hora es del estilo de día
            w = v["mundos"][mid] if mid else v
            w["estilo"] = est
            w.pop("hora", None)
            if not mid:
                v["estilo"] = est
        tmp = os.path.join(T, "_tmp", "estilo-" + est)
        shutil.rmtree(tmp, ignore_errors=True)
        os.makedirs(tmp)
        CO.escribir_json(os.path.join(tmp, "maqueta.json"), v)
        correr([sys.executable, M3D, "cuadro", os.path.join(tmp, "maqueta.json"), "--formato", f, "--salida", os.path.join(tmp, "c"), "--t", "%.2f" % t], f"la escena {x['n']} no se puede dibujar en «{est}»")
        png = next(os.path.join(tmp, "c", p) for p in sorted(os.listdir(os.path.join(tmp, "c"))) if p.endswith(".png"))
        correr(["ffmpeg", "-y", "-v", "error", "-i", png, "-vf", "scale='min(900,iw)':-2", "-q:v", "3", os.path.join(d, est + ".jpg")], "ffmpeg")
        shutil.rmtree(tmp, ignore_errors=True)
    en_paralelo([lambda est=est: uno(est) for est in [actual] + pedidos], 2)
    CO.escribir_json(os.path.join(d, "estilos.json"), {"escena": x["n"], "t": t, "actual": actual, "estilos": [actual] + pedidos, "formato": f, "huella": huella_3d(E)})
    print(f"OK la escena {x['n']} en {len(pedidos) + 1} estilos ({', '.join(EC[k]['nombre'] for k in [actual] + pedidos)}) en {EN.rel(d)}/. Míralos: si uno no se entiende, no lo ofrezcas."
          f"\nEl storyboard los enseña con una casilla. Si el cliente marca otro, es una ronda: el Workflow con `desde: \"ronda\"` y esa nota.")
    return 0


def comparacion_estilos(E, J, d):
    """El bloque «El mismo cuadro en otro estilo» de la primera hoja, o "" si no se sacó (`encargo.py estilos`) o es de otra versión del 3D."""
    r = E.ruta("storyboard", "estilos", "estilos.json")
    if not os.path.isfile(r):
        return "", None
    X, EC = EN.leer(r), estilos_cliente()
    if X.get("huella") != J["huella"]:
        return "", f"la comparación de estilos es de otra versión del 3D y no entra: repite `encargo.py estilos {E.orden()} --estilos {','.join(X['estilos'][1:])}`"
    pre = os.path.relpath(E.ruta("storyboard", "estilos"), d) + "/"
    w, h = LADOS[X["formato"]]
    alto = 112 if w >= h else 190
    celdas = "".join(f'<div class="estilo-m"><img src="{pre}{k}.jpg" alt="" style="height:{alto}px"><p><span class="caja"></span> <b>{CO.esc(EC[k]["nombre"])}</b>'
                     f'{" (el de este storyboard)" if k == X["actual"] else ""}<span class="de">{CO.esc(EC[k]["es"])}</span></p></div>' for k in X["estilos"])
    return (f'<div class="decide estilos"><p>La escena {X["escena"]} en {"dos" if len(X["estilos"]) == 2 else "tres"} estilos. Todo el video va en el que marque; si no marca, seguimos con el primero.</p>'
            f'<div class="estilos-fila">{celdas}</div></div>'), None


COSTO_CAPITULO = (2_200_000, 33)   # tokens y minutos de agentes de un capítulo de ≈ 1 min con 5 piezas nuevas: lo medido en el primer encargo


def costo_capitulo(E):
    """(tokens, minutos, de dónde sale) de construir un capítulo: la media de lo apuntado en este proyecto o, si no hay, la referencia."""
    cs = [c for c in E.P.get("costos") or [] if c.get("fase") == "storyboard" and c.get("capitulo")]
    if cs:
        return sum(c["tokens"] for c in cs) / len(cs), sum(c["minutos"] for c in cs) / len(cs), f"lo medido en {len(cs)} capítulo(s) de este proyecto"
    return (*COSTO_CAPITULO, "la referencia de la casa: aún no hay capítulos apuntados con `comprados.py costo --capitulo`")


def cmd_propuestas(a, E):
    """Las propuestas de TODO el video juntas, antes de construir: qué se recomienda en cada escena, dónde se repite un tipo de un
    capítulo al siguiente, qué piezas nuevas piden y lo que costaría construirlas. Para que el usuario diga «constrúyelo» sabiendo cuánto."""
    EN.exigir_fase(E, "storyboard")
    TS, TA = EN.trabajos(E), EN3.tipos()
    if not TS:
        raise CO.Negado(f"falta preparar el 3D: encargo.py maqueta {E.orden()}")
    rec, faltan, piezas, sin_construir, out = [], [], [], [], []
    for k, T, st in TS:
        P = EN3.leer_propuestas(T)
        fallas = ["sin propuestas"] if P is None else EN3.revisar_propuestas(P, st)[0]
        hecho = os.path.isfile(os.path.join(T, "guion.json"))
        if fallas:
            faltan.append(k)
            continue
        rv = os.path.join(T, "revision_propuestas.json")
        R = EN.leer(rv) if os.path.isfile(rv) else None
        leidas = "sin leer por el crítico" if R is None else ("el crítico las pasó" if R.get("veredicto") == "pasa" else "el crítico BLOQUEA: " + "; ".join(
            f"escena {x.get('escena')} {x.get('propuesta') or ''}: {x.get('que')}" for x in R.get("faltas") or [] if x.get("gravedad") == "bloquea"))
        out.append(f"\nCapítulo {k} · {'ya construido' if hecho else 'sin construir'} · {leidas}")
        for x in P["escenas"]:
            p = EN3.elegida(x)
            otras = [f"{q['id']} {TA[q['tipo']]['nombre']}" for q in x["propuestas"] if q is not p]
            out.append(f"  escena {x['cliente']:>2} · {p['id']} {TA[p['tipo']]['nombre']} ({p['encuadre']}){' · ELEGIDA por el cliente' if x.get('elegida') else ''}: {EN3.llano(p['se_ve'])}")
            out.append(f"             otras: {' · '.join(otras)}")
            rec.append((x["cliente"], p["tipo"]))
        if not hecho:
            sin_construir.append(k)
            piezas += [(k, b) for b in EN3.briefs_de(T)]
    print(f"Video {E.V['n']} · propuestas de {len(TS) - len(faltan)} de {len(TS)} capítulo(s)"
          + (f" · sin propuestas: {EN.lista_es(faltan)} (Workflow encargo3d con `hasta: \"propuestas\"`)" if faltan else ""))
    print("\n".join(out))
    if rec:
        cuenta = {}
        for _n, t in rec:
            cuenta[t] = cuenta.get(t, 0) + 1
        print("\nTipos recomendados: " + " · ".join(f"{TA[t]['nombre']} {c}" for t, c in sorted(cuenta.items(), key=lambda kv: -kv[1])))
        sin_usar = [TA[t]["nombre"] for t in TA if t not in cuenta]
        if sin_usar and len(rec) >= len(TA):
            print("  sin usar en todo el video: " + ", ".join(sin_usar))
        racha = []
        for n, t in rec:   # la racha de EN4, pero a través de los capítulos
            racha = racha + [n] if racha and t == ultimo else [n]
            ultimo = t
            if len(racha) == EN3.RACHA + 1:
                print(f"  AVISO las escenas {', '.join(map(str, racha))}… van todas con «{TA[t]['nombre']}»: mira si otra propuesta le da aire al video")
    tk, mn, de_donde = costo_capitulo(E)
    if sin_construir:
        print(f"\nFalta construir {len(sin_construir)} capítulo(s) ({EN.lista_es(sin_construir)}): ≈ {tk * len(sin_construir):,.0f} tokens y {mn * len(sin_construir):.0f} min de agentes, uno tras otro ({de_donde}).")
        if piezas:
            print(f"  {len(piezas)} pieza(s) nueva(s), {EN3.costo_piezas(len(piezas))} (es la mayor parte de ese costo):")
            vistos = {}
            for k, b in piezas:
                clave = EN3.norm(b.get("tipo_sugerido") or b.get("id"))
                rep = f" · YA LA PIDE el capítulo {vistos[clave]}: se construye una vez" if clave in vistos else ""
                vistos.setdefault(clave, k)
                print(f"   - cap. {k} · `{b.get('tipo_sugerido') or b.get('id')}`: {EN3.llano(b.get('que_se_ve'))}{rep}")
    elif not faltan:
        print("\nTodo construido: sigue con `cuadros`.")
    return 0


# ---------------------------------------------------------------- el video: con marca de agua y final
def sha(ruta):
    h = hashlib.sha256()
    with open(ruta, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def piezas(T, f):
    """(imagen muda, mezcla de audio) de un TRABAJO en un formato: lo que dejaron `render` y `montar`."""
    return os.path.join(T, "render3d", f.replace(":", "x"), "video.mp4"), os.path.join(T, "segs", "mezcla_final.wav")


def producidos(E, sin_voz=False):
    """(guion, TRABAJOs) con el render y la mezcla al día en todos los formatos contratados, y con la voz de verdad."""
    import producir as PD
    G, TS = trabajos_listos(E)
    a = argparse.Namespace(desde=None, todo=False, sin_escucha=True, borrador=False, solo=None, render=False)
    for _k, T, _st in TS:
        orden = f"python3 scripts/video3d.py producir {EN.rel(T)}"
        if not PD.voz_real(T) and not sin_voz:
            raise CO.Negado(f"{EN.rel(T)} no tiene la voz grabada (fases/video.md); para verlo tú con una voz de prueba, --sin-voz")
        clase, s3 = PD.clase_de(T)
        ruta = os.path.join(T, PD.ESTADO)
        pasos = PD.cadena(clase, s3, T, a)
        k = PD.desde_donde(pasos, EN.leer(ruta) if os.path.isfile(ruta) else {}, PD.huellas(clase, T), a)
        if k < len(pasos):
            raise CO.Negado(f"{EN.rel(T)}: falta «{pasos[k]['id']}» o cambió algo desde entonces: {orden}")
        faltan = [EN.rel(x) for f in E.V["formatos"] for x in piezas(T, f) if not os.path.isfile(x)]
        if faltan:
            raise CO.Negado(f"falta {', '.join(faltan)}: {orden} --desde render")
    return G, TS


def huella_video(E):
    """El video exacto: la imagen y el sonido de cada capítulo en cada formato. Otro render → otra huella."""
    h = hashlib.sha256(huella_3d(E).encode())
    for _k, T, _st in EN.trabajos(E):
        for f in E.V["formatos"]:
            for r in piezas(T, f):
                h.update(sha(r).encode() if os.path.isfile(r) else b"falta")
    return h.hexdigest()[:16]


def ffprobe(ruta):
    j = json.loads(correr(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height,avg_frame_rate:format=duration", "-of", "json", ruta], "ffprobe"))
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    n, d = v["avg_frame_rate"].split("/")
    return {"w": v["width"], "h": v["height"], "fps": float(n) / float(d), "dur": float(j["format"]["duration"]), "audio": any(s["codec_type"] == "audio" for s in j["streams"])}


def exportar(TS, f, salida, tmp, marca=None):
    """Une los capítulos en un MP4. Sin `marca`, la imagen se copia tal cual del render (ni un cuadro cambia); con ella se vuelve a
    codificar con el PNG encima de TODO el video. → (duración, dónde empieza cada capítulo)."""
    import video as VD
    import video3d as V3
    os.makedirs(tmp, exist_ok=True)
    mudos, mezclas = zip(*(piezas(T, f) for _k, T, _st in TS))
    durs = [ffprobe(m)["dur"] for m in mudos]
    lista = os.path.join(tmp, f"lista_{f.replace(':', 'x')}.txt")
    with open(lista, "w", encoding="utf-8") as fh:
        fh.write("".join("file '%s'\n" % os.path.abspath(m).replace("'", "'\\''") for m in mudos))
    ins = ["-f", "concat", "-safe", "0", "-i", lista] + [x for m in mezclas for x in ("-i", m)]
    n = len(mezclas)
    fil = [f"[{i + 1}:a]aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur={d:.4f},atrim=0:{d:.4f},asetpts=N/SR/TB[a{i}]" for i, d in enumerate(durs)]
    fil.append("".join(f"[a{i}]" for i in range(n)) + f"concat=n={n}:v=0:a=1[a]")
    if marca:
        ins += ["-i", marca]
        fil.append(f"[0:v][{n + 1}:v]overlay=0:0:eof_action=repeat,format=yuv420p[v]")
        video = ["-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21"]
    else:
        video = ["-map", "0:v", "-c:v", "copy"]
    correr(["ffmpeg", "-y", "-v", "error", *ins, "-filter_complex", ";".join(fil), *video, "-map", "[a]", "-c:a", "aac", "-b:a", "192k", "-map_metadata", "-1", "-map_chapters", "-1",
            "-movflags", "+faststart", salida], f"no se pudo armar {EN.rel(salida)}")
    p, total = ffprobe(salida), sum(durs)
    lados = V3.FORMATOS[f][2]
    if (p["w"], p["h"]) != lados or abs(p["fps"] - 30) > 0.05 or not p["audio"] or abs(p["dur"] - total) > 0.15:
        raise CO.Negado(f"{EN.rel(salida)} salió mal: {p['w']}×{p['h']}, {p['fps']:.2f} cuadros/s, {p['dur']:.2f} s (se esperaba {lados[0]}×{lados[1]}, 30 y {total:.2f})")
    m = VD.medir(salida)
    if abs(m["input_i"] - VD.LUFS) > VD.LUFS_TOL or m["input_tp"] > VD.TP_MAX:
        raise CO.Negado(f"{EN.rel(salida)}: el sonido quedó en {m['input_i']:.1f} LUFS y {m['input_tp']:.1f} dBTP")
    return total, [sum(durs[:i]) for i in range(n)]


def texto_subtitulos(TS, inicios):
    import video as VD
    import video3d as V3
    escenas, offs = [], []
    for (_k, T, _st), ini in zip(TS, inicios):
        e, o = V3.escenas_srt(EN.leer(os.path.join(T, "maqueta.json")), EN.leer(os.path.join(T, "tiempos.json")))
        escenas += e
        offs += [ini + x for x in o]
    return VD.texto_srt([dict(e, n=i) for i, e in enumerate(escenas, 1)], offs)


MARCA_HTML = """<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:A;src:url(file://%(fuente)s);font-weight:100 900}
*{margin:0;box-sizing:border-box}body{width:%(w)dpx;height:%(h)dpx;overflow:hidden;font-family:A;color:white;background:transparent}
.g{position:absolute;left:50%%;top:50%%;width:%(lado)dpx;height:%(lado)dpx;transform:translate(-50%%,-50%%) rotate(-24deg);display:flex;flex-direction:column;justify-content:space-around}
.f{display:flex;justify-content:space-around;white-space:nowrap;font-size:%(px)dpx;font-weight:700;opacity:.26;text-shadow:0 0 3px black,0 1px 6px black}
.f:nth-child(even){transform:translateX(%(px)dpx)}
.p{position:absolute;right:%(margen)dpx;%(donde)s;padding:.45em .8em;border-radius:.3em;font-size:%(chico)dpx;font-weight:600;background:rgb(0 0 0 / .62)}
</style></head><body><div class="g">%(filas)s</div><div class="p">%(pie)s</div></body></html>"""


def marca_de_agua(E, f, n, png, prueba=False):
    """El PNG transparente que va encima de todo el video: «Solo para revisión» repetido en diagonal y, en una esquina, qué es."""
    import video3d as V3
    w, h = V3.FORMATOS[f][2]
    px, lado = round(min(w, h) * 0.040), round((w * w + h * h) ** 0.5)
    fila = '<div class="f">' + "<span>SOLO PARA REVISIÓN</span>" * max(3, round(lado / (px * 17))) + "</div>"
    pie = f"{E.P['nombre']} · video {E.V['n']} · v{n}" + (" · voz de prueba" if prueba else "")
    # en vertical la esquina de arriba es del titular: la placa va al pie
    d = dict(w=w, h=h, lado=lado, px=px, chico=round(min(w, h) * 0.022), margen=round(w * 0.025), donde=f"bottom:{round(h * 0.02)}px",
             filas=fila * max(5, round(lado / (px * 7))), pie=CO.esc(pie), fuente=os.path.join(RAIZ, "design", "fonts", "archivo-var.woff2"))
    html = png[:-4] + ".html"
    with open(html, "w", encoding="utf-8") as fh:
        fh.write(MARCA_HTML % d)
    js = ("const {chromium}=require('playwright');const [,html,png,w,h]=process.argv;(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:+w,height:+h}});"
          "await p.goto('file://'+html);await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:png,omitBackground:true});await b.close();})()")
    correr(["node", "-e", js, html, png, w, h], "la marca de agua")
    os.remove(html)
    return png


def nombre_archivo(E):
    return E.V["slug"]


def segundos_principales(E, TS, inicios):
    """{escena del cliente: el segundo del video completo en que se lee todo lo suyo}."""
    out = {}
    for (_k, T, st), ini in zip(TS, inicios):
        maq, tie = EN.leer(os.path.join(T, "maqueta.json")), EN.leer(os.path.join(T, "tiempos.json"))
        off = {x["n"]: (x["off"], x["off"] + x["dur"]) for x in tie["escenas"]}
        fin_ = (maq["capa"].get("cierre") or {}).get("t")
        tomas = EN.leer(os.path.join(T, "guion.json"))["escenas"]
        for x in st["encargo"]["escenas"]:
            ns = [e["n"] for e in tomas if e.get("cliente") == x["n"]]
            lo, hi = off[ns[0]][0], off[ns[-1]][1]
            out[x["n"]] = round(ini + momentos(maq, lo, min(hi, fin_) if fin_ and fin_ > lo + 1 else hi)[2], 2)
    return out


def cuadros_revision(E, video, f, seg, total, d):
    """Lo que mira el revisor: por escena, el cuadro que aprobó el cliente junto al del video; y el primero y el último."""
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    pide = {f"escena-{n:02d}.jpg": t for n, t in seg.items()}
    pide.update({"primero.jpg": 0.0, "ultimo.jpg": max(0.0, total - 0.15)})
    en_paralelo([lambda x=x, t=t: correr(["ffmpeg", "-y", "-v", "error", "-ss", "%.2f" % t, "-i", video, "-frames:v", "1", "-vf", "scale='min(1100,iw)':-2:out_range=pc,format=yuvj420p", "-q:v", "3", os.path.join(d, x)], "ffmpeg")
                 for x, t in pide.items()], 4)
    pares = []
    for n in seg:
        previo = E.ruta("storyboard", "cuadros", f"escena-{n:02d}-3.jpg")
        pares += [previo if os.path.isfile(previo) else "null:", os.path.join(d, f"escena-{n:02d}.jpg")]
    w, h = LADOS[f]
    lado = (380, round(380 * h / w)) if w >= h else (round(420 * w / h), 420)
    subprocess.run(["montage", *pares, "-tile", "4x" if w > h else "8x", "-geometry", f"{lado[0]}x{lado[1]}+6+6", os.path.join(d, "hoja.jpg")], capture_output=True, cwd=RAIZ)


def cmd_revision(a, E):
    EN.exigir_fase(E, "revision")
    exigir_reserva(E)
    G, TS = producidos(E, a.sin_voz)
    n, fecha, d = EN.version(E, "revision"), CO.hoy(a.fecha).isoformat(), E.ruta("revision")
    H, previo = huella_video(E), EN.anterior(E, "revision")
    if previo and previo.get("huella") == H:
        raise CO.Negado(f"es el mismo video que la v{n - 1}, que ya se le mandó al cliente")
    os.makedirs(d, exist_ok=True)
    tmp, archivos, fmts = os.path.join(TS[0][1], "_tmp", "revision"), [], E.V["formatos"]
    shutil.rmtree(tmp, ignore_errors=True)
    os.makedirs(tmp)

    def uno(f):
        fx = f.replace(":", "x")
        out = f"{nombre_archivo(E)}-revision-v{n}_{fx}.mp4"
        return out, exportar(TS, f, os.path.join(d, out), tmp, marca_de_agua(E, f, n, os.path.join(tmp, f"marca_{fx}.png"), a.sin_voz))
    hechos = en_paralelo([lambda f=f: uno(f) for f in fmts], 2)
    archivos = [x for x, _y in hechos]
    total, inicios = hechos[0][1]
    seg = segundos_principales(E, TS, inicios)
    cuadros_revision(E, os.path.join(d, archivos[0]), fmts[0], seg, total, os.path.join(d, "cuadros"))
    shutil.rmtree(tmp, ignore_errors=True)
    ahora = por_escena(E)
    r = E.ruta("storyboard", f"storyboard-v{E.V['aprobado']['storyboard']['v']}.json")
    base = EN.leer(r).get("por_escena", {}) if os.path.isfile(r) else ahora
    otras = [k for k, h in ahora.items() if base.get(k) != h]
    tras = [k for k, h in ahora.items() if previo and previo.get("por_escena", {}).get(k) != h]
    CO.escribir_json(os.path.join(d, f"revision-v{n}.json"), {"v": n, "fecha": fecha, "huella": H, "duracion_s": round(total, 2), "por_escena": ahora, "distintas_del_storyboard": otras,
                                                            "cambio": tras, "segundos": seg, "archivos": archivos, **({"prueba": True} if a.sin_voz else {})})
    print("OK " + "\n   ".join(EN.rel(os.path.join(d, x)) for x in archivos) + f"\n{total:.1f} s · {len(TS)} capítulo(s) · marca de agua en todo el video · huella {H}")
    if otras:
        print(f"AVISO se ven distintas que en el storyboard aprobado: escena(s) {', '.join(otras)}. Si no las pidió el cliente, díselo al mandarlo")
    if abs(total - E.V["duracion_s"]) > 0.10 * E.V["duracion_s"]:
        print(f"AVISO se contrataron {CO.duracion_texto(E.V['duracion_s'])} y dura {total:.0f} s: pasa del 10 % que permiten los términos")
    if a.sin_voz:
        print("AVISO lleva la voz de prueba: es para verlo tú; no se puede anotar como enviado")
    print(f"Míralo entero, y que lo lea el encargo-revisor (fase video): {EN.rel(os.path.join(d, 'cuadros', 'hoja.jpg'))}")
    return 0


def lineas_revisor_video(E):
    r = E.ruta("revision", f"revision-v{EN.version(E, 'revision')}.json")
    if not os.path.isfile(r):
        return []
    J, d = EN.leer(r), E.ruta("revision")
    if J["huella"] != huella_video(E):
        return ["", f"FASE video: el video cambió después de armar la revisión; que corran `encargo.py revision {E.orden()}` antes de revisar"]
    out = ["", f"FASE video · huella {J['huella']} · {J['duracion_s']} s", "  VIDEO " + ", ".join(EN.rel(os.path.join(d, x)) for x in J["archivos"]),
           f"  LADO A LADO {EN.rel(os.path.join(d, 'cuadros', 'hoja.jpg'))} (por escena: a la izquierda el cuadro que aprobó el cliente, a la derecha el del video)",
           f"  PRIMERO Y ÚLTIMO CUADRO {EN.rel(os.path.join(d, 'cuadros'))}/primero.jpg y ultimo.jpg"]
    for k, T, _st in EN.trabajos(E):
        dirs = sorted(x for x in os.listdir(T) if x.startswith("revision") and os.path.isfile(os.path.join(T, x, "tiras.json")))
        for x in dirs:
            tt = [t for t in EN.leer(os.path.join(T, x, "tiras.json")) if t.get("archivo")]
            out.append(f"  TIRAS DE MOVIMIENTO del capítulo {k or 1}: {EN.rel(os.path.join(T, x))}/tira_01.jpg a tira_{len(tt):02d}.jpg ({len(tt)}; cada una, unos segundos en orden)")
    if J["distintas_del_storyboard"]:
        out.append(f"  SE VEN DISTINTAS QUE EN EL STORYBOARD APROBADO: escenas {', '.join(J['distintas_del_storyboard'])} (¿lo pidió el cliente?)")
    return out


def cmd_final(a, E):
    correccion = E.V["fase"] == "garantia" and a.correccion
    if not correccion:
        if a.correccion:
            raise CO.Negado(f"video {E.V['n']}: --correccion es para un error técnico durante la garantía; está en «{E.V['fase']}»")
        EN.exigir_fase(E, "final")
    if not E.V["pagos"].get("final"):
        raise CO.Negado(f"video {E.V['n']}: no hay final sin el último pago anotado (comprados.py avanzar … --pago final)")
    exigir_reserva(E)
    _G, TS = producidos(E)
    H, apr = huella_video(E), E.V["aprobado"].get("video") or {}
    if H != apr.get("huella") and not correccion:
        raise CO.Negado(f"el video ya no es el que aprobó el cliente (v{apr.get('v')} del {apr.get('fecha')}): el final sale del mismo render. Recupera ese render, "
                        "o manda una revisión nueva (comprados.py avanzar … --volver video --extra-cobrada)")
    n, fecha, d = EN.version(E, "final"), CO.hoy(a.fecha).isoformat(), E.ruta("final")
    os.makedirs(d, exist_ok=True)
    tmp = os.path.join(TS[0][1], "_tmp", "final")
    v = f"-v{n}" if n > 1 else ""
    archivos, total, inicios = [], 0, []
    for f in E.V["formatos"]:
        out = f"{nombre_archivo(E)}{v}_{f.replace(':', 'x')}.mp4"
        total, inicios = exportar(TS, f, os.path.join(d, out), tmp)
        archivos.append(out)
    shutil.rmtree(tmp, ignore_errors=True)
    srt = f"{nombre_archivo(E)}{v}.srt"
    with open(os.path.join(d, srt), "w", encoding="utf-8") as fh:
        fh.write(texto_subtitulos(TS, inicios))
    CO.escribir_json(os.path.join(d, f"final-v{n}.json"), {"v": n, "fecha": fecha, "huella": H, "duracion_s": round(total, 2), "archivos": archivos + [srt], **({"correccion": a.correccion} if correccion else {})})
    print("OK sin marca de agua:\n   " + "\n   ".join(EN.rel(os.path.join(d, x)) for x in archivos + [srt]) + f"\n{total:.1f} s · "
          + ("con la corrección: " + a.correccion if correccion else f"el mismo render que aprobó el cliente (v{apr['v']})"))
    print(f"Cuando le mandes el enlace: encargo.py enviado {E.orden()} --que final")
    return 0
