#!/usr/bin/env python3
"""encargo_entregas.py — lo que se le manda al cliente después del guion: el storyboard en PDF, el video con marca de agua y el final.

No es un comando: sus órdenes son las de encargo.py (`cuadros`, `storyboard`, `revision`, `final`). Todo sale de los TRABAJOs del
motor 3D (uno por capítulo) y queda en la carpeta del video, versionado (storyboard-v1, revision-v1…).

  cuadros      tres momentos reales de cada escena (cómo empieza, cómo termina y el principal) y los otros formatos → storyboard/cuadros/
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
CATALOGO = ("video/maqueta", "design/sets3d", "scripts/maqueta_tipos")   # lo que un constructor escribe, y es público


def correr(cmd, que):
    r = subprocess.run([str(x) for x in cmd], capture_output=True, text=True, cwd=RAIZ)
    if r.returncode:
        raise CO.Negado(f"{que}:\n" + "\n".join((r.stdout + r.stderr).strip().splitlines()[-14:]))
    return r.stdout


def trabajos_listos(E):
    """Los TRABAJOs del video, con guion 3D y con el texto que el cliente aprobó."""
    G, TS = EN.guion_aprobado(E), EN.trabajos(E)
    if not TS or len(TS) != len(EN.capitulos_de(G)):
        raise CO.Negado(f"falta preparar el 3D: encargo.py maqueta {E.orden()}")
    for _k, T, st in TS:
        if st["encargo"].get("huella") != EN.huella_guion(G):
            raise CO.Negado(f"{EN.rel(T)} se preparó con otro guion: repite encargo.py maqueta {E.orden()}")
        if not os.path.isfile(os.path.join(T, "guion.json")):
            raise CO.Negado(f"{EN.rel(T)} todavía no tiene guion 3D: corre el Workflow encargo3d")
    return G, TS


def huella_3d(E):
    """Lo que se ve y se oye: el guion 3D de cada capítulo y lo que decidió el encargo. Cambia algo → otra huella."""
    h = hashlib.sha256()
    for _k, T, st in EN.trabajos(E):
        g = EN.leer(os.path.join(T, "guion.json")) if os.path.isfile(os.path.join(T, "guion.json")) else {}
        e = st["encargo"]
        h.update(json.dumps([{k: g.get(k) for k in ("estilo", "mundos", "mundo", "escenas", "pie", "velo_cierre")}, st.get("paleta"), st.get("musica"),
                             e.get("voz"), e.get("marca"), e.get("cierre"), e.get("formatos"), e.get("huella"), e.get("subtitulos")], sort_keys=True, ensure_ascii=False).encode())
    return h.hexdigest()[:16]


def fugas(E):
    """[(archivo, palabra)]: el nombre o los datos del cliente en el catálogo 3D, que es público."""
    c, M = E.P["cliente"], E.P.get("marca") or {}
    pal = {EN3.norm(x) for x in (c.get("nombre"), c.get("empresa"), c.get("aprueba"), M.get("contacto"), M.get("cierre"), E.P["id"][11:].replace("-", " "))}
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
    """Tres segundos de una escena: cómo empieza, cómo termina y el principal (el primero en que ya se lee todo lo que se lee; al
    final la cámara ya va hacia la escena que sigue)."""
    textos = [x for k in ("titulares", "cifras") for x in maq["capa"].get(k) or []] + [m for tr in maq.get("tramos") or [maq] for m in tr.get("marcas") or []]
    fin = max(desde + 0.3, hasta - 0.5)
    ts = [desde + 0.25 * k for k in range(int((fin - desde) / 0.25) + 1)] or [desde]

    def ve(t):
        return sum(x["t"] + 0.7 <= t <= float(x.get("hasta") or maq["duracion_s"]) - 0.3 for x in textos)
    asentado = [t for t in ts if t >= desde + min(1.5, (fin - desde) * 0.3)] or ts
    mas = max(map(ve, asentado))
    lleno = next(t for t in asentado if ve(t) == mas) if mas else (desde + fin) / 2
    return [round(x, 2) for x in (min(desde + 0.4, lleno), fin, lleno)]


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
    G, TS = trabajos_listos(E)
    d = E.ruta("storyboard", "cuadros")
    shutil.rmtree(d, ignore_errors=True)
    os.makedirs(d)
    fmts = E.V["formatos"]
    J = {"formato": fmts[0], "escenas": {}, "otros": {}, "final": None}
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
            pide += list(zip(J["escenas"][str(x["n"])], momentos(maq, lo, min(hi, fin_) if fin_ and fin_ > lo + 1 else hi)))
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
    print(f"OK {len(todos)} cuadros de {len(J['escenas'])} escenas en {EN.rel(d)}/ (míralos juntos: hoja.jpg) · huella {J['huella']}")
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
    out = ["", f"FASE storyboard · huella {J['huella']} · formato {J['formato']}", f"  TODOS JUNTOS {d}/hoja.jpg (una fila por cada dos o tres escenas, en orden: empieza, termina, principal)"]
    out += [f"  E{n}: {d}/{xs[2]} · se mueve: {mov.get(int(n), '—')}" for n, xs in J["escenas"].items()]
    out += [f"  FINAL {d}/{J['final']}"] if J["final"] else []
    return out + [f"  EN {f}: " + ", ".join(f"{d}/{x}" for x in xs) for f, xs in J["otros"].items()]


# ---------------------------------------------------------------- el storyboard en PDF
def movimiento(TS):
    """{escena del cliente: qué se mueve, en palabras del director}."""
    out = {}
    for _k, T, _st in TS:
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


def dl_alto(m, x, ancho):
    return sum(24 + 18.2 * CO._lineas(t, ancho) for t in (m, x.get("en_pantalla")) if t)


def bloques(E, G, J, mov, cambiadas, pre):
    e_, ini, w = CO.esc, [0.0], LADOS[J["formato"]]
    seg = EN.estimar(G)[0]
    for s in seg:
        ini.append(ini[-1] + s)
    ancho = w[0] > w[1]
    alto_img = 250 if ancho else round(122 * w[1] / w[0])
    out, caps = [], EN.capitulos_de(G)
    for n, titulo, ks in caps:
        for k in ks:
            x = G["escenas"][k]
            cap = f'<div class="capitulo">Capítulo {n}. {e_(titulo)}<span>{EN.reloj(ini[ks[0]])} a {EN.reloj(ini[ks[-1] + 1])}</span></div>' if len(caps) > 1 and k == ks[0] else ""
            imgs = "".join(f'<div{"" if ancho else f" style=height:{alto_img}px"}><img src="{pre}{c}" alt=""></div>' for c in (J["escenas"][str(x["n"])] if ancho else [J["escenas"][str(x["n"])][i] for i in (0, 2, 1)]))
            m = mov.get(x["n"], "")
            dl = (f'<dl><dt>Se mueve</dt><dd>{e_(m)}</dd>' if m else "<dl>") + (f'<dt>Se lee</dt><dd class="lee">{e_(x["en_pantalla"])}</dd>' if x.get("en_pantalla") else "") + "</dl>"
            cab = f'<div class="plano-cab"><b>{x["n"]}</b><span>{EN.reloj(ini[k])} a {EN.reloj(ini[k + 1])}</span>{"<span class=nueva>Cambió</span>" if str(x["n"]) in cambiadas else ""}</div>'
            voz = f'<p class="voz">{e_(x["texto"])}</p>'
            if ancho:
                h = f'<div class="plano ancho">{cab}<div class="cuadros">{imgs}</div><div class="dicho">{voz}{dl}</div></div>'
                alto = 62 + alto_img + max(22 * CO._lineas(x["texto"], 58), dl_alto(m, x, 40))
            else:
                h = f'<div class="plano alto">{cab}<div class="cuadros">{imgs}</div><div>{voz}{dl}</div></div>'
                alto = 52 + max(alto_img, 22 * CO._lineas(x["texto"], 38) + 10 + dl_alto(m, x, 42))
            out.append((lambda h=cap + h: h, alto + (52 if cap else 0)))
    return out


def paginas(E, G, TS, J, n, fecha, cambiadas, musica, voz_en):
    P, V, T, e_, st = E.P, E.V, E.T, CO.esc, TS[0][2]
    em, borrador = CO.emisor(E.base)
    D = CO.Doc(T, em, f"Storyboard v{n}", f"{P['nombre']} · {G['titulo']}", borrador)
    enc, g3 = st["encargo"], EN.leer(os.path.join(TS[0][1], "guion.json"))
    CO.portada(D, "Storyboard para aprobación", G["titulo"], G["sinopsis"],
               [("Versión", f"{n}"), ("Fecha", fecha), ("Proyecto", P["nombre"]), ("Video", f"{V['n']} de {len(P['videos'])}"), ("Duración", CO.duracion_texto(V["duracion_s"])),
                ("Formato", ", ".join(V["formatos"])), ("Guion", f"v{V['aprobado']['guion']['v']}, aprobado el {V['aprobado']['guion']['fecha']}")],
               (P["cliente"]["nombre"], P["cliente"].get("aprueba")))
    fase, usadas, pre = CO.fase_def(T, "storyboard"), V["fases"]["storyboard"]["rondas"], "cuadros/"
    tok = json.load(open(os.path.join(RAIZ, "design", "tokens.json"), encoding="utf-8"))["noche"]
    pal = tok["paletas"][st["paleta"]]
    M = P.get("marca") or {}
    acento = enc["marca"].get("acento") or pal["acento"]
    colores = [(acento, "Color principal", "Lo que hay que mirar y los títulos" + (", con su color" if M.get("primario") else "")), (tok["texto"]["principal"] if isinstance(tok["texto"], dict) and "principal" in tok["texto"] else pal["serie"][1], "Textos", "Lo que se lee sobre la imagen"),
               (pal["fondo"], "Tarjeta final", "El fondo de su logo y su contacto" if M.get("logo") else "El fondo de su nombre y su contacto")]
    cuerpo = (D.h1("Cómo se va a ver y a oír") + D.h2("El estilo") + f'<p>{e_((g3.get("estilo") or {}).get("para_cliente"))}</p>'
              + D.h2("Los colores") + '<div class="muestras">' + "".join(f'<div class="muestra"><i style="background:{c}"></i><b>{e_(k)}</b>{e_(v)}</div>' for c, k, v in colores) + "</div>"
              + D.h2("La voz y la música") + '<table class="det ficha">'
              + f'<tr><th>Voz</th><td>{e_(enc["voz"]["nombre"])}. {e_(voz_en)}</td></tr><tr><th>Música</th><td>{e_(musica["ambiente"][:1].upper() + musica["ambiente"][1:].split(":")[0])}. Va {MUESTRA_S} segundos de muestra en el archivo adjunto {e_(musica["muestra"])}; en el video suena baja, debajo de la voz.</td></tr>'
              + f'<tr><th>Subtítulos</th><td>{"Van escritos en el video." if enc.get("subtitulos") else "Se entregan en un archivo aparte (.srt), no van sobre la imagen."}</td></tr></table>')
    if cambiadas:
        una = len(cambiadas) == 1
        cuerpo += (D.h2(f"Qué cambió desde la versión {n - 1}") + f'<p>{"Cambió la escena" if una else "Cambiaron las escenas"} {", ".join(cambiadas)}; {"va marcada" if una else "van marcadas"} con «Cambió».</p>')
    cuerpo += (D.h2("Cómo revisar este storyboard") + '<ol class="numerada"><li>Cada escena trae tres momentos: ' + ("en grande, el principal; en pequeño, cómo empieza y cómo termina" if LADOS[J["formato"]][0] > LADOS[J["formato"]][1] else "cómo empieza, el momento principal y cómo termina") + '. Son cuadros reales del video, no dibujos.</li>'
               '<li>El texto de la voz es el que usted aprobó; aquí se revisa lo que se ve: el lugar, las personas, los objetos, los colores y lo que se lee.</li>'
               f'<li>Reúna todos los comentarios en una sola lista, con el número de escena. Esta fase incluye {fase["rondas"]} rondas de cambios'
               + (f' y ya se {"usó" if usadas == 1 else "usaron"} {usadas}' if usadas else "") + '.</li></ol>')
    D.hoja(cuerpo)
    hojas = [(lambda: D.h1("Escena por escena"), 56)] + bloques(E, G, J, movimiento(TS), cambiadas, pre)
    if J.get("final"):
        w = LADOS[J["formato"]]
        hh = 248 if w[0] > w[1] else 260
        hojas.append((lambda: f'<div class="plano"><div class="plano-cab"><b>Final</b><span>Los últimos segundos, quietos</span></div><img src="{pre}{J["final"]}" alt="" style="height:{hh}px;width:auto"></div>', hh + 66))
    if J["otros"]:
        hojas.append((lambda: D.h1("Los otros formatos") + "<p>Es el mismo video, vuelto a encuadrar para cada forma; no se recorta.</p>"
                      + "".join(D.h2(f) + '<div class="otros">' + "".join(f'<img src="{pre}{c}" alt="">' for c in cs[:3]) + "</div>" for f, cs in J["otros"].items()), 100 + 330 * len(J["otros"])))
    pago = next((p for p in T["pagos"] if p["id"] == "storyboard"), None)
    hojas.append((lambda: D.h1("Aprobación") + '<p>Al aprobar este storyboard queda definido lo siguiente:</p><div class="aprueba"><ul class="vineta">'
                  '<li>El estilo, los colores y lo que se ve en cada escena.</li><li>Lo que se lee en pantalla y la tarjeta final.</li><li>La voz y la música.</li></ul></div>'
                  f'<p>Con esta aprobación{" y el pago del %s %%" % pago["porcentaje"] if pago else ""} empieza la producción: se graba la voz y se anima el video completo. Un cambio de lo que se ve después de este punto '
                  f'usa una de las rondas del video; una ronda adicional de storyboard cuesta {CO.q(T["extras"]["ronda_storyboard"]["precio"])}.</p>' + CO.firmas(P["cliente"], em), 420))
    CO.paginar(D, hojas, 886)
    return D.html()


def muestra_musica(E, d, n):
    """Los primeros segundos de la pista, para que el cliente la oiga."""
    st = EN.trabajos(E)[0][2]
    pista = next(x for x in EN.leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"] if x["id"] == st["musica"])
    out = f"muestra-musica-v{n}.mp3"
    correr(["ffmpeg", "-y", "-v", "error", "-i", os.path.join(RAIZ, "design", "musica", pista["archivo"]), "-t", MUESTRA_S, "-af", f"afade=t=out:st={MUESTRA_S - 2}:d=2", os.path.join(d, out)], "ffmpeg (la muestra de música)")
    return dict(pista, muestra=out)


def cmd_storyboard(a, E):
    EN.exigir_fase(E, "storyboard")
    exigir_reserva(E)
    G, TS = trabajos_listos(E)
    J = cuadros(E)
    p = EN.falta_revisor(E, "storyboard")
    if p:
        raise CO.Negado(p)
    n, fecha, d = EN.version(E, "storyboard"), CO.hoy(a.fecha).isoformat(), E.ruta("storyboard")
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
                                   paginas(E, G, TS, J, n, fecha, cambiadas, musica, "Va una muestra en el archivo adjunto muestra-voz.mp3." if con_voz else "La muestra va en un mensaje aparte."), "storyboard.html"))
    if not a.sin_pdf and not CO.exportar_pdf(base + ".html", base + ".pdf", os.path.join(d, "png")):
        return 1
    CO.escribir_json(base + ".json", {"v": n, "fecha": fecha, "huella": J["huella"], "por_escena": por_escena(E), "archivos": [f"storyboard-v{n}.pdf", musica["muestra"]] + (["muestra-voz.mp3"] if con_voz else [])})
    print(f"OK {EN.rel(base)}.pdf\nMíralo página por página ({EN.rel(os.path.join(d, 'png'))}/). Cuando se lo mandes al cliente: encargo.py enviado {E.orden()} --que storyboard")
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
