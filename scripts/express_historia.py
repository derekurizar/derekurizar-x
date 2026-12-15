#!/usr/bin/env python3
"""express_historia.py — /noticia-express-historia: UN hecho que acaba de pasar, validado, en 2D y en ≤ 60 s.

El hermano en mesa de archivo de /noticia-express (que es 100 % 3D y solo sale si hay una plantilla de escenario de su
tipo): la misma verdad (scripts/express.py: `evento.json`, las copias fechadas, NX1–NX7 y NX9) y el lenguaje de /historia
(foto, recortes de prensa, documentos, fichas, mapa, cifras), sin construir ningún mundo. Guía:
referencias/flujo-express-historia.md. Decisiones del usuario (2026-12-08): cualquier hecho verificable de las últimas
48 h; foto siempre en el cuadro 0, en cascada (oficial → medio con su crédito → de referencia con su crédito; nunca un
icono); carpeta y registro propios, con `modo: express` (extra en /agenda). De /noticia-express hereda: una sola parada
(gancho y cierre juntos), sin promesa, sin anuncio y la meta de ≤ 45 min.

Se monta sobre video.py como /congreso y /sabias (`registrar_duracion` + `registrar_flujo`); historia.py es solo la
biblioteca de las escenas `foto` y `cita`. El dibujo es de la mesa (paso Plano, `video-realizador`).

Archivos del TRABAJO (sesiones/express-<slug>/):
  video.json             tipo express_historia · modo express · realizacion mesa
  evento.json, verificacion_nx.json, fuentes/   los de express.py (el hecho, lo verificado, las copias fechadas)
  fotos/                 las que baja `historia.py foto` (la del cuadro 0: --protagonista o --referencia)
  base/datos.json        las cifras verificadas (`datos --sumar`): el respaldo de cada número de la voz (V2)
  guion.json             escenas gancho | golpe | foto | cita con sus anclas: `hechos` [ids] y `cifra` {id, texto, etiqueta,
                         fuente, otras [ids]}; `aviso` (el rótulo fijo «Preliminar · datos a las HH:MM») y `corte_dice` si
                         hay preliminares

Gates propios (XH; los corre `guion --check` junto a V1–V5, V9, F1–F9, R1–R15 de video.py y NX1–NX7, NX9 de express.py):
  XH1 estructura   4–6 escenas más el cierre de una pantalla; sin promesa; el gancho ancla el hecho central (qué pasó)
  XH2 cuadro 0     el gancho abre con una foto de fotos/ con su crédito, marcada protagonista (la del hecho) o de
                   referencia; nunca un icono ni un mapa. Toda escena foto o cita usa lo que hay en el TRABAJO
  XH3 anclas       cada escena ancla lo que dice en `hechos` o en su `cifra`, con ids publicables de verificacion_nx.json
  XH4 rótulo       `aviso` cabe en el rótulo fijo (≤ 44 caracteres); con datos preliminares lo exige NX3
  XH5 sin anuncio  una noticia express dura menos de un minuto: nunca lleva anuncio
  NX7              el estimado lo mide V4 con el rango de express.DURACION_S; con la voz real, `tiempos` (≤ 60 s)

Subcomandos:
  preparar SLUG --tema "…" --musica-tema TEMA [--paleta P] [--trabajo DIR] [--semilla DIR] [--fixture]
  datos TRABAJO --sumar verificacion_nx.json [--refrescar]    las cifras verificadas → base/datos.json
  fotos TRABAJO [--check]            las fotos del TRABAJO y si alguna sirve para el cuadro 0 (XH2)
  digesto TRABAJO                    lo que el guionista necesita: lo que se puede decir, fotos, fuentes, estructura
  ganchos TRABAJO --check | --opciones | --usar ID [--por usuario|critico|propio]
  cierres TRABAJO --check | --opciones | --usar ID | --propio "…"     (los de video.py, con el gate de este flujo)
  guion TRABAJO --check              XH1–XH5 + NX + los de video.py → locucion.json
  tiempos TRABAJO                    los de video.py + NX7 con la voz real + el rótulo a escenas.json
  entregar TRABAJO [--salida DIR]    → express-historia/<fecha>-<slug>/ (cierra el reloj, lleva evento.json y fuentes.md)
  probar | aplicar TRABAJO --cambios '[{"escena": N, "texto": "…"}]'    un arreglo de texto, primero en una copia (el crítico)
  voz · voz-falsa · descargar · escuchar · plano · grabar · montar · revisar · producir    los de video.py
Salida: 0 ok · 1 falla · 2 uso incorrecto (· 3 pausa por el plano en `producir`)
"""
import argparse
import contextlib
import glob
import io
import json
import os
import re
import shutil
import subprocess
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import express as NX  # noqa: E402
import video as VD  # noqa: E402

FLUJO = NX.TIPO_MESA                       # video.json → tipo; la clave de la duración y del registro
MODO = "express"                           # registro → modo: /agenda lo trata como extra (agenda.EXTRAS)
ENTREGAS = "express-historia"              # la carpeta de entrega: express-historia/<fecha>-<slug>/
REGISTRO = os.path.join(RAIZ, "memoria", "express_historia.json")
# NX7: el mismo rango que el 3D (una sola fuente: express.DURACION_S); V4 lo mide como objetivo ± tolerancia
OBJETIVO_S = sum(NX.DURACION_S) / 2.0
TOL = (NX.DURACION_S[1] - NX.DURACION_S[0]) / float(sum(NX.DURACION_S))
ESCENAS = (4, 6)                           # XH1: gancho … (más el cierre)
VD.registrar_duracion(FLUJO, {"s": OBJETIVO_S, "tarjetas": (0, 0), "golpes": (0, ESCENAS[1] - 1), "tol": TOL})
TIPOS_PROPIOS = ("foto", "cita")
TIPOS_ESCENA = ("golpe", "foto", "cita")   # después del gancho
# la voz de cada escena lleva un hecho entero con su fuente: el golpe de /video (≤ 110) se queda corto para una noticia
CARACTERES = {"golpe": (20, 180), "foto": (30, 210), "cita": (30, 210)}
GANCHO_ORACION_S = 6.0                     # qué pasó, dónde y cuándo en UNA oración (la voz del gancho, ≤ 6 s)
AVISO_CARACTERES = 44                      # XH4: lo que cabe en el rótulo fijo de la mesa (video_hf.py)
ORIGENES = ("oficial", "medio", "empresa", "commons")   # de dónde viene una foto (historia.py foto)
PUBLICABLES = ("confirmado", "una_fuente")
ORIGINALES = {}
TRABAJO_ACTUAL = None


def leer(p, defecto=None):
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        if defecto is None:
            raise
        return defecto


def escribir(p, obj):
    os.makedirs(os.path.dirname(os.path.abspath(p)), exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, indent=2)
        f.write("\n")


def falla(msg):
    print("ERROR: " + msg, file=sys.stderr)
    return 1


# ---------- lo verificado ----------
def publicables(trabajo):
    """{id: hecho o cifra} de las verificaciones que el video puede decir (confirmado | una_fuente)."""
    return {i: x for i, x in NX.items(trabajo).items() if x.get("estado") in PUBLICABLES}


def citas(trabajo):
    """Las citas textuales verificadas ({id, autor, cargo, cuando, texto}) de las verificaciones."""
    out = []
    for _, d in NX.verificaciones(trabajo):
        out += [q for q in d.get("citas") or [] if isinstance(q, dict) and q.get("id") and q.get("estado", "confirmado") in PUBLICABLES]
    return out


def foto_de_portada(r):
    """¿Esa ficha de fotos/ puede abrir el cuadro 0 (XH2)? → (bool, por qué no)."""
    if not (r.get("credito") or "").strip():
        return False, "sin crédito"
    if r.get("solo_ficha"):
        return False, "es un retrato chico (solo para una ficha)"
    if r.get("origen") not in ORIGENES:
        return False, "origen «%s» (%s)" % (r.get("origen"), "|".join(ORIGENES))
    if not (r.get("muestra") == "protagonista" or r.get("referencia")):
        return False, "no dice qué es: bájala con --protagonista (es del hecho) o --referencia (el lugar o la institución)"
    return True, None


# ---------- memoria: lo ya entregado ----------
def registrados(slug_actual=None):
    regs = leer(REGISTRO, {}).get(FLUJO, []) if os.path.exists(REGISTRO) else []
    return sorted([r for r in regs if r.get("slug") != slug_actual], key=lambda r: (r.get("fecha", ""), r.get("id", "")))


def recientes(slug):
    """R9 y F7 contra el feed entero (video.piezas_feed: todos los flujos): la familia de las últimas 2 piezas (el visual
    no rota: es la foto del hecho) y el cierre."""
    piezas = VD.piezas_feed(slug)
    return VD.ganchos_recientes(slug, 2, 0, piezas), VD.cierres_recientes(slug, piezas)


# ---------- preparar ----------
SEMILLA = ("evento.json", "verificacion_nx.json", "fotos", "guion.json", "ganchos.json", "cierres.json")


def cmd_preparar(a):
    slug = a.slug.strip().lower()
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug):
        print("ERROR: el slug va en minúsculas, sin tildes, con guiones y sin fecha («renuncia-ministro-salud»)", file=sys.stderr)
        return 2
    if a.musica_tema not in VD.MUSICA_TEMAS:
        print("ERROR: --musica-tema: uno de %s (la música va por tema, H8m)" % ", ".join(VD.MUSICA_TEMAS), file=sys.stderr)
        return 2
    pista = VD.elegir_musica_tema(a.musica_tema, slug)
    if not pista:
        return falla("no hay música del tema «%s» en design/musica/catalogo.json" % a.musica_tema)
    paletas = list(leer(os.path.join(RAIZ, "design", "tokens.json"))["noche"]["paletas"])
    paleta = a.paleta or pista.get("paleta") or paletas[0]
    if paleta not in paletas:
        print("ERROR: --paleta: una de %s" % ", ".join(paletas), file=sys.stderr)
        return 2
    trabajo = os.path.abspath(a.trabajo or os.path.join(RAIZ, "sesiones", "express-" + slug))
    if os.path.exists(os.path.join(trabajo, "video3d.json")):
        return falla("%s es un TRABAJO de /video-3d: /noticia-express-historia usa el suyo (sesiones/express-<slug>)" % VD.rel(trabajo))
    os.makedirs(trabajo, exist_ok=True)
    if a.semilla:   # la maqueta: el hecho, lo verificado, las fotos y el guion ya armados (sintéticos; sin web)
        for x in SEMILLA:
            src = os.path.join(a.semilla, x)
            if os.path.isdir(src):
                shutil.copytree(src, os.path.join(trabajo, x), dirs_exist_ok=True)
            elif os.path.exists(src):
                shutil.copyfile(src, os.path.join(trabajo, x))
    fecha = NX.ahora().date().isoformat()
    base = os.path.join(trabajo, "base")
    previos = leer(os.path.join(base, "datos.json"), {}).get("cifras") or []   # volver a preparar no pierde lo verificado
    escribir(os.path.join(base, "datos.json"), {"slug": slug, "cifras": previos})
    escribir(os.path.join(base, "hilo.json"), {"slug": slug, "fecha": fecha, "tema": a.tema.strip(), "tesis": a.tema.strip(),
                                               "paleta": paleta, "estado": "listo", "modo": MODO, "hook_tipo": None,
                                               "no_afirma": [], "tuits": []})
    with contextlib.redirect_stdout(io.StringIO()):
        rc = VD.cmd_preparar(argparse.Namespace(hilo=base, duracion=FLUJO, musica=pista["id"], trabajo=trabajo,
                                                permitir_borrador=True, sin_rotacion=a.fixture))
    if rc:
        return rc
    rec_g, rec_c = ({"familias": [], "visuales": []}, {"tipos": [], "formas": [], "mecanismos": []}) if a.fixture else recientes(slug)
    st = VD.estado(trabajo)
    st.update({"tipo": FLUJO, "modo": MODO, "tema": a.tema.strip(), "fecha": fecha, "musica_tema": a.musica_tema,
               "ganchos_recientes": rec_g, "cierres_recientes": rec_c, "fixture": bool(a.fixture)})
    escribir(os.path.join(trabajo, "video.json"), st)
    if a.semilla and os.path.exists(os.path.join(trabajo, "verificacion_nx.json")):
        with contextlib.redirect_stdout(io.StringIO()):
            sumar(trabajo, os.path.join(trabajo, "verificacion_nx.json"), True)
    print("→ %s · %s · paleta %s · música %s (%s) · mesa de archivo" % (VD.rel(trabajo), FLUJO, paleta, pista["id"], a.musica_tema))
    if any(r.get("slug") == slug for r in registrados()):
        print("AVISO «%s» ya tiene su noticia entregada (memoria/express_historia.json): entregar la reemplaza" % slug)
    if not os.path.exists(os.path.join(trabajo, "evento.json")):
        print("SIGUIENTE python3 scripts/express.py evento %s --tipo <%s> --que \"…\" --cuando AAAA-MM-DDTHH:MM --donde \"…\""
              % (VD.rel(trabajo), "|".join(NX.TIPOS_MESA)))
    return 0


# ---------- las cifras verificadas → base/datos.json (V2) ----------
def sumar(trabajo, archivo, refrescar=False):
    import video3d as V3   # los conversores del formato del historia-verificador viven ahí (m301, m325)
    ruta = os.path.join(trabajo, "base", "datos.json")
    datos, nuevo = leer(ruta), leer(archivo)
    anios = V3.anios_de_hechos(nuevo)
    if refrescar:   # una verificación que se amplía (otro corte): sus ids se vuelven a tomar
        suyos = {c.get("id") for c in nuevo.get("cifras") or []} | {c["id"] for c in anios}
        datos["cifras"] = [c for c in datos["cifras"] if c.get("id") not in suyos]
    n = 0
    horas = horas_de(trabajo, nuevo)
    datos["cifras"] = [c for c in datos["cifras"] if not c.get("hora")]   # las horas se vuelven a tomar siempre (otro corte, otra hora)
    ids = {c["id"] for c in datos["cifras"]}
    for c in (nuevo.get("cifras") or []) + anios + horas:
        if not c.get("id") or c["id"] in ids:
            continue
        if not c.get("veredicto") and c.get("estado"):
            cid = c["id"]
            c, por = V3.cifra_de_historia(c)
            if not c:
                print("AVISO: %s no entra (%s)" % (cid, por))
                continue
        if c.get("veredicto") not in ("verificada", "ajustada") or c.get("en_disputa"):
            print("AVISO: %s no entra (en una noticia express lo que está en disputa no se dice)" % c["id"])
            continue
        if not (c.get("url") and c.get("cita")):
            print("AVISO: %s sin url o cita: no entra" % c["id"])
            continue
        datos["cifras"].append(c)
        ids.add(c["id"])
        n += 1
    escribir(ruta, datos)
    print("%d cifra(s) añadidas a %s (%d en total)" % (n, VD.rel(ruta), len(datos["cifras"])))
    return 0


def horas_de(trabajo, verif):
    """Las horas que el video escribe en cifras («a las 13:42», «Datos a las 15:00») también son números con respaldo
    (V2): la del hecho y la de corte de cada dato preliminar, cada una con la fuente que la sostiene. → [cifra]"""
    E, out = NX.evento(trabajo), {}
    its = {x["id"]: x for k in ("hechos", "cifras") for x in verif.get(k) or [] if isinstance(x, dict) and x.get("id")}
    pares = [(E.get("cuando"), its.get(E.get("central")) or next(iter(its.values()), None), "hora del hecho")]
    pares += [(x.get("corte"), x, "hora de corte de %s" % i) for i, x in its.items() if x.get("preliminar") and x.get("estado") in PUBLICABLES]
    for cuando, x, que in pares:
        d = NX.hora(cuando)
        f0 = next((s for s in (x or {}).get("fuentes") or (x or {}).get("evidencia") or [] if s.get("url") and s.get("cita")), None)
        if not d or not f0:
            continue
        for sufijo, valor, unidad in (("h", d.hour, "hora"), ("m", d.minute, "minutos")):
            cid = "hora-%s-%s" % (d.strftime("%H%M"), sufijo)
            if valor or sufijo == "h":
                out.setdefault(cid, {"id": cid, "concepto": "%s (%s)" % (que, d.strftime("%H:%M")), "texto": d.strftime("%H:%M"), "valor": valor,
                                     "valor_final": valor, "unidad": unidad, "periodo": cuando[:10], "veredicto": "verificada", "hora": True,
                                     "url": f0["url"], "cita": f0["cita"], "archivo": f0.get("archivo")})
    return list(out.values())


def cmd_datos(a):
    trabajo = os.path.abspath(a.trabajo)
    if not os.path.exists(a.sumar):
        return falla("no existe %s" % a.sumar)
    return sumar(trabajo, a.sumar, a.refrescar)


# ---------- fotos (XH2) ----------
def cmd_fotos(a):
    trabajo = os.path.abspath(a.trabajo)
    fs, sirven = VD.fotos_trabajo(trabajo), []
    for k, r in fs.items():
        ok, por = foto_de_portada(r)
        if ok:
            sirven.append(k)
        print("%s · %s · %s · %s%s" % (k, r.get("descripcion") or "", r.get("credito") or "SIN CRÉDITO",
                                      "de referencia" if r.get("referencia") else r.get("origen"),
                                      " · CUADRO 0" if ok else " · no abre el video: %s" % por))
    if a.check and not sirven:
        print("FALLA XH2 ninguna foto de %s/fotos puede abrir el cuadro 0: la cascada es oficial → medio con su crédito → de "
              "referencia (python3 scripts/historia.py foto %s --id nx-f01 --de-fuente <url leída> --descripcion \"…\" "
              "--protagonista | --commons \"File:…\" --referencia --lugar \"…\")" % (VD.rel(trabajo), VD.rel(trabajo)))
        return 1
    print("[fotos] %d · %d para el cuadro 0" % (len(fs), len(sirven)))
    return 0


# ---------- digesto ----------
def fuentes_leidas(trabajo):
    """Las páginas leídas con `express.py leer` (TRABAJO/fuentes/*.json), la más reciente de cada url."""
    por_url = {}
    for j in sorted(glob.glob(os.path.join(trabajo, "fuentes", "*.json"))):
        m = leer(j, {})
        if m.get("url"):
            por_url[m["url"]] = m
    return list(por_url.values())


def digesto(trabajo):
    st = VD.estado(trabajo)
    E = NX.evento(trabajo)
    L = ["# Digesto · /noticia-express-historia · %s" % st.get("slug"), "",
         "- Tema: %s" % st.get("tema", ""), "- Paleta: %s · música: %s (%s)" % (st.get("paleta"), st.get("musica"), st.get("musica_tema"))]
    F, av = NX.forma(trabajo)
    if not F:
        L += ["", "## El hecho todavía no pasa `express.py evento --check`"] + ["- FALLA %s" % x for x in av]
    else:
        L += ["", "## Lo que se puede decir (solo esto; cada id va en `hechos` o en la `cifra` de su escena)", "", NX.resumen(F)]
        if E.get("central"):
            L.append("- HECHO CENTRAL (lo ancla el gancho): `%s`" % E["central"])
        callar = [p.get("nombre") for p in E.get("personas") or [] if p.get("menor") or p.get("papel") == "victima"]
        if callar:
            L.append("- Personas que no se nombran salvo identidad dada por la autoridad o 2 medios (NX6): %s" % ", ".join(filter(None, callar)))
    datos = leer(os.path.join(trabajo, "base", "datos.json"), {"cifras": []})
    L += ["", "## Cifras verificadas (los únicos números que la voz y la pantalla dicen; V2)"]
    L += ["- %s: %s = %s %s%s" % (c["id"], c.get("concepto") or c.get("texto") or "", c.get("valor_final", c.get("valor")), c.get("unidad") or "",
                                  " · PRELIMINAR hasta %s" % NX.hhmm(c["corte"]) if c.get("preliminar") and c.get("corte") else "")
          for c in datos["cifras"] if not c.get("hora")] or ["- (ninguna: el video no dice números; `datos --sumar` las trae de verificacion_nx.json)"]
    horas = sorted({c["texto"] + (" (el hecho)" if "hecho" in c["concepto"] else " (corte)") for c in datos["cifras"] if c.get("hora")})
    if horas:
        L.append("- Horas que se pueden escribir en cifras (pantalla y captions; en la voz, en palabras): %s" % ", ".join(horas))
    qs = citas(trabajo)
    if qs:
        L += ["", "## Citas textuales (escena `cita`; la voz la lee tal cual)"]
        L += ["- %s · %s%s%s: «%s»" % (q["id"], q.get("autor") or "", ", " + q["cargo"] if q.get("cargo") else "",
                                      " (%s)" % q["cuando"] if q.get("cuando") else "", q.get("texto") or "") for q in qs]
    L += ["", "## Fotos (el gancho abre con una de «CUADRO 0»; XH2)"]
    fs = VD.fotos_trabajo(trabajo)
    for k, r in fs.items():
        ok, por = foto_de_portada(r)
        L.append("- %s · %s · %s%s" % (k, r.get("descripcion") or "", r.get("credito") or "SIN CRÉDITO", " · CUADRO 0" if ok else " · no abre: %s" % por))
    if not fs:
        L.append("- (ninguna: falta la del cuadro 0; `express_historia.py fotos %s --check`)" % VD.rel(trabajo))
    leidas = fuentes_leidas(trabajo)
    if leidas:
        L += ["", "## Fuentes leídas (cada nota puede verse como recorte en la mesa)"]
        L += ["- %s · %s · %s · «%s»" % (m.get("dominio") or NX.FW.dominio(m["url"]), m.get("clase") or "no cuenta", m.get("fecha") or "s. f.",
                                        (m.get("titulo") or "").strip()) for m in leidas]
    car = int((OBJETIVO_S - VD.COLA * ESCENAS[1] - VD.COLA_CIERRE) * VD.CPS)
    rec_g, rec_c = st.get("ganchos_recientes") or {}, st.get("cierres_recientes") or {}
    L += ["", "## Presupuesto",
          "- %d–%d s estimados (≤ %d s con la voz real): %d–%d escenas más el cierre · voz total ≈ %d caracteres con las cifras ya "
          "en palabras (%.1f car/s)." % (*NX.DURACION_S, NX.TECHO_REAL_S, *ESCENAS, car, VD.CPS),
          "- Voz por escena: gancho %d–%d (su oración ≤ 6 s) · golpe %d–%d · foto %d–%d · cita %d–%d · cierre %d–%d."
          % (*VD.CARACTERES["gancho"], *VD.CARACTERES["golpe"], *CARACTERES["foto"], *CARACTERES["cita"], *VD.CARACTERES["cierre"]),
          "", "## Estructura (XH1–XH5, NX1–NX7, NX9 y los de video.py)",
          "1. **Gancho** (`tipo: gancho`, `visual: \"foto\"`, `visual_datos: {foto: <id de CUADRO 0>, etiqueta}`): qué pasó, dónde y "
          "cuándo, sin alarma; «Guatemala» en ≤ 6 s; `hechos` con el hecho central.",
          "2. **Lo que se sabe**, con lo preliminar y su hora de corte (una vez en la voz: `corte_dice`).",
          "3. **Por qué pasa o qué cambia.**", "4. **Qué sigue o qué hacer**, según la autoridad.",
          "5. **Cierre** de una sola pantalla: `texto` = `final`, `resumen: []`; la consecuencia para quien mira (F1–F9); sin "
          "«sígueme» en la voz.",
          "- Escenas después del gancho: `golpe` (`pantalla` + `linea`), `foto` (`foto`, `titular`, `fecha`, `lugar`) o `cita` "
          "(`cita`: id). Cada una con `hechos` [ids] y/o `cifra` {id, texto, etiqueta, fuente; otras: [ids]} (XH3).",
          "- Sin `promesa`, sin `narracion`, sin anuncio. `contexto_superior` (≤ 40). `caption`: tiktok, instagram, facebook y "
          "shorts, cada uno con «Datos a las HH:MM» si hay preliminares (NX9).",
          "- Con un dato PRELIMINAR: `aviso` («Preliminar · datos a las HH:MM», ≤ %d caracteres: el rótulo fijo de la pantalla) y "
          "`corte_dice` (la frase de la voz que dice la hora)." % AVISO_CARACTERES,
          "", "## Rotación (R9, F7 sobre todo el feed)",
          "- Familias de gancho bloqueadas: %s · cierre anterior: %s · formas bloqueadas: %s · mecanismo bloqueado: %s"
          % (", ".join(rec_g.get("familias") or []) or "ninguna", ", ".join(rec_c.get("tipos") or []) or "—",
             ", ".join(x for x in rec_c.get("formas") or [] if x not in VD.FORMAS_SIN_ROTAR) or "ninguna",
             ", ".join(rec_c.get("mecanismos") or []) or "ninguno"),
          *VD.lineas_aperturas(rec_g, ("en_guatemala",)),
          "", "## Plantilla de guion.json", "```json",
          json.dumps({"contexto_superior": "<tema · fecha>", "aviso": "Preliminar · datos a las HH:MM", "corte_dice": "<la frase de la voz con la hora>",
                      "escenas": [
                          {"tipo": "gancho", "familia": "<familia>", "visual": "foto", "visual_datos": {"foto": "<id>", "etiqueta": "<lugar · fecha>"},
                           "pantalla": "<qué pasó>", "linea": "<dónde y cuándo>", "verbo": "<verbo>", "texto": "…", "hechos": ["<central>"]},
                          {"tipo": "golpe", "pantalla": "<cifra o dato>", "linea": "<con su referente>", "verbo": "<verbo>", "texto": "…",
                           "hechos": ["nx-h02"], "cifra": {"id": "nx-c01", "texto": "12", "etiqueta": "<qué cuenta>", "fuente": "CONRED · preliminar HH:MM"}},
                          {"tipo": "foto", "foto": "<id>", "titular": "<≤ 8 palabras>", "fecha": "<10 mar 2026>", "lugar": "<lugar>", "texto": "…", "hechos": ["nx-h03"]}],
                      "cierre": {"texto": "<frase final>", "final": "<frase final>", "resumen": [], "tipo": "remate", "forma": "consecuencia",
                                 "consecuencia": {"mecanismo": "quien", "quien": "<gente>", "verbo": "<verbo>"}},
                      "caption": {"tiktok": "… Datos a las HH:MM.", "instagram": "…", "facebook": "…", "shorts": "<título>\n… #Shorts"}},
                     ensure_ascii=False, indent=1), "```", ""]
    return "\n".join(L)


def cmd_digesto(a):
    trabajo = os.path.abspath(a.trabajo)
    texto = digesto(trabajo)
    with open(os.path.join(trabajo, "digesto.md"), "w", encoding="utf-8") as f:
        f.write(texto)
    print(texto)
    return 0


# ---------- extensión de video.py ----------
def aplicar_extension(trabajo):
    """Enchufa en video.py lo propio de /noticia-express-historia (una vez por proceso): los tipos foto y cita de
    /historia, sin narración por actos ni promesa, el cierre de una pantalla y la estructura XH + NX."""
    global TRABAJO_ACTUAL
    import historia as HI   # noqa: E402  (historia importa video: aquí, no arriba)
    TRABAJO_ACTUAL = trabajo
    its = NX.items(trabajo)
    HI.TRABAJO_ACTUAL = trabajo
    HI.H_ACTUAL = {"fotos": VD.fotos_trabajo(trabajo), "citas": citas(trabajo),
                   "hechos": [x for x in its.values() if x["_clase"] == "hechos"], "cifras": {}}
    if ORIGINALES:
        return
    orig = VD.registrar_flujo(
        FLUJO,
        ajustes={"NARRACION_VIDEO": False, "CIERRE_ANTES_S": 0.0, "GANCHO_ORACION_S": GANCHO_ORACION_S,
                 "APERTURAS_PIDE": ("en_guatemala",)},   # R16: ≤ 60 s y una sola parada: la pregunta abierta es opcional
        # sin el hueco estimado de V9 tampoco en el golpe: en la mesa el ritmo se mide sobre el plano (MV1, MV2)
        tipos=TIPOS_PROPIOS, caracteres=CARACTERES, sin_hueco=TIPOS_PROPIOS + ("golpe",),
        constructores={"foto": HI.t_foto, "cita": HI.t_cita},
        transicion_de={"foto": "tarjeta", "cita": "texto"},
        no_aplica_real=(de_video_que_no_aplica,),   # sin promesa: P5 tampoco se mide sobre la voz real
        reemplazos={"validar_estructura": estructura, "reglas_gancho": reglas_gancho,
                    "respaldo_respuesta": lambda trabajo, st, cifras: None})   # R18: aquí solo la forma (los hechos los mide XH2)
    ORIGINALES.update(estructura=orig["validar_estructura"], reglas=orig["reglas_gancho"])


def de_video_que_no_aplica(x):
    """Lo de /video que no le toca a una noticia en mesa: no hay promesa ni tarjetas de un hilo (las escenas de texto van
    seguidas: lo que se ve lo pone el plano)."""
    return x.startswith(("V9 promesa", "P1 ", "P2 ", "P3 ", "P4 ", "P5 ", "V1 cierre.resumen", "V9 la escena 2 debe ser la tarjeta T1",
                         "V9 escena 2: la primera tarjeta")) or "dos golpes seguidos" in x


def cifras_de(e):
    """Las cifras que ancla una escena, en la forma de express.py ([{cifra: id, valor, fuente}]): la de `cifra` (la que se
    ve, con su fuente) y las `otras` que la voz también dice."""
    c = e.get("cifra") if isinstance(e.get("cifra"), dict) else {}
    out = [{"cifra": c["id"], "valor": c.get("texto"), "fuente": c.get("fuente")}] if c.get("id") else []
    return out + [{"cifra": i, "valor": None, "fuente": c.get("fuente")} for i in c.get("otras") or [] if i]


def nx_guion(g):
    """El guion en la forma que leen los gates de express.py: escenas numeradas (el cierre, la última) con su voz y sus anclas."""
    escenas = [{"n": i, "texto": e.get("texto") or "", "hechos": e.get("hechos") or [], "cifras": cifras_de(e)}
               for i, e in enumerate(g.get("escenas") or [], 1)]
    c = g.get("cierre") or {}
    escenas.append({"n": len(escenas) + 1, "texto": c.get("texto") or "", "hechos": c.get("hechos") or [], "cifras": cifras_de(c)})
    return {"escenas": escenas, "aviso": g.get("aviso"), "corte_dice": g.get("corte_dice"), "hechos_voz": g.get("hechos_voz"),
            "caption": g.get("caption")}


def textos_guion(g):
    """[(dónde, texto, n)] con todo lo que el video dice o muestra: la voz, la pantalla, el cierre, el rótulo y los captions."""
    out = []
    for i, e in enumerate(g.get("escenas") or [], 1):
        out.append(("escena %d" % i, e.get("texto"), i))
        for k in ("pantalla", "linea", "golpe", "titular"):
            if e.get(k):
                out.append(("escena %d · %s" % (i, k), e[k], i))
        if (e.get("visual_datos") or {}).get("etiqueta"):
            out.append(("escena %d · etiqueta" % i, e["visual_datos"]["etiqueta"], i))
    c = g.get("cierre") or {}
    out += [("cierre", c.get("texto"), None), ("cierre · final", c.get("final"), None), ("contexto_superior", g.get("contexto_superior"), None),
            ("aviso", g.get("aviso"), None)]
    out += [("caption.%s" % k, v, None) for k, v in (g.get("caption") or {}).items() if isinstance(v, str)]
    return [(d, t, n) for d, t, n in out if t]


def estructura(g, st, dur, tarjetas):
    f = [x for x in ORIGINALES["estructura"](g, st, dur, tarjetas) if not de_video_que_no_aplica(x)]
    trabajo = TRABAJO_ACTUAL
    escenas, cierre = g.get("escenas") or [], g.get("cierre") or {}
    E, pub = NX.evento(trabajo), publicables(trabajo)
    fotos, qs = VD.fotos_trabajo(trabajo), {q["id"] for q in citas(trabajo)}
    # XH1 · la estructura
    if not ESCENAS[0] <= len(escenas) <= ESCENAS[1]:
        f.append("XH1 %d escenas: van %d–%d más el cierre" % (len(escenas), *ESCENAS))
    for i, e in enumerate(escenas[1:], 2):
        if e.get("tipo") not in TIPOS_ESCENA:
            f.append("XH1 escena %d: tipo «%s»; después del gancho van %s (lo demás lo dibuja la mesa en el plano)" % (i, e.get("tipo"), " | ".join(TIPOS_ESCENA)))
    if g.get("promesa"):
        f.append("XH1 `promesa`: una noticia express no promete nada; dice qué pasó")
    if cierre.get("resumen"):
        f.append("XH1 cierre.resumen va vacío ([]): el cierre es una sola pantalla")
    if (cierre.get("texto") or "").strip() != (cierre.get("final") or "").strip():
        f.append("XH1 cierre.texto = cierre.final: la voz del cierre es solo la frase final")
    g1 = escenas[0] if escenas else {}
    if g1.get("tipo") != "gancho":
        f.append("XH1 la escena 1 es el gancho (`tipo: gancho`)")
    elif E.get("central") and E["central"] not in (g1.get("hechos") or []):
        f.append("XH1 el gancho dice qué pasó: ancla el hecho central (`hechos` con %s)" % E["central"])
    # XH2 · el cuadro 0 y lo que se enseña
    fid = (g1.get("visual_datos") or {}).get("foto") if g1.get("visual") == "foto" else None
    if g1.get("tipo") == "gancho" and not fid:
        f.append("XH2 el gancho abre con una foto (`visual: \"foto\"`, `visual_datos.foto`): oficial → de un medio con su crédito → de "
                 "referencia; nunca un icono ni un mapa (python3 scripts/express_historia.py fotos %s --check)" % VD.rel(trabajo))
    elif fid and fid not in fotos:
        f.append("XH2 el gancho usa la foto «%s», que no está en %s/fotos" % (fid, VD.rel(trabajo)))
    elif fid:
        ok, por = foto_de_portada(fotos[fid])
        if not ok:
            f.append("XH2 la foto «%s» no puede abrir el video: %s" % (fid, por))
    for i, e in enumerate(escenas, 1):
        if e.get("tipo") == "foto" and e.get("foto") not in fotos:
            f.append("XH2 escena %d (foto): «%s» no está en %s/fotos" % (i, e.get("foto"), VD.rel(trabajo)))
        if e.get("tipo") == "cita" and e.get("cita") not in qs:
            f.append("XH2 escena %d (cita): «%s» no es una cita verificada (`citas` de verificacion_nx.json)" % (i, e.get("cita")))
    # XH3 · cada escena ancla lo que dice
    for i, e in list(enumerate(escenas, 1)) + [("cierre", cierre)]:
        ids = list(e.get("hechos") or []) + [c["cifra"] for c in cifras_de(e)]
        donde = "el cierre" if i == "cierre" else "escena %d" % i
        if not ids and i != "cierre":
            f.append("XH3 %s no ancla nada: `hechos` [ids] o `cifra` {id, texto, etiqueta, fuente} de lo que dice (lo que nadie "
                     "sostiene no se dice)" % donde)
        for x in ids:
            if x not in pub:
                f.append("XH3 %s: «%s» no es un hecho ni una cifra publicable de verificacion_nx.json (confirmado | una_fuente)" % (donde, x))
    # XH4 · el rótulo fijo
    av = (g.get("aviso") or "").strip()
    if len(av) > AVISO_CARACTERES:
        f.append("XH4 `aviso` de %d caracteres: el rótulo fijo lleva ≤ %d («Preliminar · datos a las 15:00»)" % (len(av), AVISO_CARACTERES))
    # XH5 · sin anuncio
    if g.get("anuncio") or st.get("anuncio") or any(e.get("tipo") == "anuncio" for e in escenas):
        f.append("XH5 una noticia express nunca lleva anuncio (dura menos de un minuto: AD4)")
    # NX1–NX7, NX9 · la verdad de una noticia de última hora (express.py); el estimado lo mide V4 con el mismo rango
    fx, ax = NX.gates_texto(nx_guion(g), trabajo, textos_guion(g), None)
    for x in ax:
        print("AVISO", x)
    return f + fx


def reglas_gancho(e, voz_p, ctx):
    f, av = ORIGINALES["reglas"](e, voz_p, ctx)
    # el visual foto es el del formato (no rota) y una noticia puede abrir sin cifra (como /historia: sin R10)
    return [x for x in f if not x.startswith(("R9 el visual", "R10 "))], av


# ---------- ganchos y cierres ----------
def cmd_ganchos(a):
    """ganchos.json (el formato de video.py: candidatos[] con id, familia, visual, visual_datos, pantalla, linea, verbo,
    texto, por_que, más `hechos`): los 5 comparten el cuadro 0 (la foto) y cambian el texto. --check: las reglas del
    gancho de video.py (sin promesa sugerida: aquí no hay promesa) + XH2 por candidato. --usar ID lo pasa a la escena 1."""
    trabajo = os.path.abspath(a.trabajo)
    ruta = os.path.join(trabajo, "ganchos.json")
    if not os.path.exists(ruta):
        return falla("falta %s: escribe los 5 candidatos ({\"candidatos\": [{id, familia, visual: \"foto\", visual_datos, pantalla, "
                     "linea, verbo, texto, hechos, por_que}]})" % VD.rel(ruta))
    aplicar_extension(trabajo)
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        rc = VD.cmd_ganchos(argparse.Namespace(trabajo=trabajo, check=not a.opciones, usar=None, opciones=a.opciones, elegir=None,
                                               segundo=None, por=None))
    salida = buf.getvalue().splitlines()
    fallas = [x[6:] for x in salida if x.startswith("FALLA ")]
    if rc and not fallas:   # ganchos.json ilegible u otro error de video.py: tal cual
        print("\n".join(salida))
        return rc
    fallas = [x for x in fallas if not re.match(r"^[\w-]+: (promesa_sugerida|forma_sugerida) ", x)]
    for x in salida:
        if not x.startswith(("FALLA ", "→ ")):
            print(x)
    G = leer(ruta, {})
    cands = G.get("candidatos") or []
    fotos, E, pub = VD.fotos_trabajo(trabajo), NX.evento(trabajo), publicables(trabajo)
    por_id = {}
    for k, c in enumerate(cands, 1):
        cid = c.get("id") or "g%d" % k
        por_id[cid] = c
        fid = (c.get("visual_datos") or {}).get("foto") if c.get("visual") == "foto" else None
        if not fid or fid not in fotos:
            fallas.append("%s: XH2 abre con una foto de %s/fotos (`visual: \"foto\"`, `visual_datos.foto`)" % (cid, VD.rel(trabajo)))
        elif not foto_de_portada(fotos[fid])[0]:
            fallas.append("%s: XH2 la foto «%s» no puede abrir el video: %s" % (cid, fid, foto_de_portada(fotos[fid])[1]))
        if E.get("central") and E["central"] not in (c.get("hechos") or []):
            fallas.append("%s: XH1 el gancho ancla el hecho central (`hechos` con %s)" % (cid, E["central"]))
        fallas += ["%s: XH3 «%s» no es publicable" % (cid, x) for x in c.get("hechos") or [] if x not in pub]
    for x in fallas:
        print("FALLA", x)
    if a.usar is None:
        if not fallas and not a.opciones:
            print("→ %s · %d candidatos · R1–R15, XH1–XH3 ok" % (VD.rel(ruta), len(cands)))
        return 1 if fallas else 0
    if a.usar not in por_id:
        return falla("--usar: «%s» no es un candidato de ganchos.json (%s)" % (a.usar, ", ".join(por_id)))
    malas = [x for x in fallas if x.startswith(a.usar + ":")]
    if malas:
        return falla("el candidato %s no pasa el gate: no se elige un gancho que no cumple las reglas" % a.usar)
    c = por_id[a.usar]
    escena = {"tipo": "gancho", **{k: c[k] for k in VD.CAMPOS_GANCHO if c.get(k) is not None}, "texto": c["texto"],
              "hechos": list(c.get("hechos") or []), **({"cifra": c["cifra"]} if c.get("cifra") else {})}
    por = a.por or ("propio" if a.usar == VD.GANCHO_USUARIO else "usuario")
    if a.usar == VD.GANCHO_USUARIO:
        escena["dictado_por_usuario"] = True
    rg = os.path.join(trabajo, "guion.json")
    g = leer(rg)
    es = g.get("escenas") or []
    if es and es[0].get("tipo") == "gancho":
        es[0] = escena
    else:
        es.insert(0, escena)
    g["escenas"] = es
    rec = G.get("recomendado") or leer(os.path.join(trabajo, "seleccion.json"), {}).get("recomendado")
    g["gancho"] = {k: v for k, v in (("id", a.usar), ("elegido_por", por), ("recomendado", rec)) if v}
    shutil.copyfile(rg, os.path.join(trabajo, "guion.previo.json"))
    escribir(rg, g)
    G.update(elegido=a.usar, elegido_por=por, recomendado=rec)
    escribir(ruta, G)
    print("→ escena 1 = %s (%s · «%s») · elegido por: %s · repasa `guion --check`" % (a.usar, c.get("familia"), c.get("pantalla"), por))
    return 0


def cmd_cierres(a):
    trabajo = os.path.abspath(a.trabajo)
    aplicar_extension(trabajo)
    a.trabajo = trabajo
    return VD.cmd_cierres(a)


# ---------- guion, tiempos y entrega ----------
def cmd_guion(a):
    trabajo = os.path.abspath(a.trabajo)
    aplicar_extension(trabajo)
    return VD.cmd_guion(argparse.Namespace(trabajo=trabajo, check=True))


def con_cambios(a, real):
    """`probar` (en una copia) y `aplicar` (en el TRABAJO, con respaldo en guion.previo.json y vuelta atrás si el gate lo
    rechaza): los cambios de video.py ([{escena, texto} | {escena, campo, valor} | {cierre}]) contra el gate de ESTE flujo
    (`guion --check`: V, R, F, XH y NX). → 0 pasa · 1 lo rechaza · 2 mal dado."""
    trabajo = os.path.abspath(a.trabajo)
    try:
        cambios = VD.leer_cambios(a.cambios)
    except (OSError, ValueError) as ex:
        print("FALLA --cambios ilegible: %s" % ex)
        return 2
    destino = trabajo
    if not real:
        destino = os.path.join(os.path.dirname(trabajo), "_probar-%s-%d" % (os.path.basename(trabajo), os.getpid()))
        shutil.copytree(trabajo, destino, ignore=shutil.ignore_patterns(*VD.COPIA_SIN))
    try:
        rg, rk = os.path.join(destino, "guion.json"), os.path.join(destino, "ganchos.json")
        g, gan = leer(rg), (leer(rk) if os.path.exists(rk) else None)
        previo, previo_k = json.dumps(g, ensure_ascii=False), (json.dumps(gan, ensure_ascii=False) if gan is not None else None)
        rc, msg, escenas = VD.aplicar_cambios(g, gan, cambios)
        if rc:
            print(msg)
            return rc
        if real:
            escribir(os.path.join(destino, "guion.previo.json"), json.loads(previo))
        escribir(rg, g)
        if gan is not None:
            escribir(rk, gan)
        fallas = VD.fallas_de_gates(destino, os.path.abspath(__file__), ("guion",))
        for x in fallas:
            print("FALLA", x)
        if real and fallas:   # el gate lo rechaza: el TRABAJO queda como estaba
            escribir(rg, json.loads(previo))
            if previo_k is not None:
                escribir(rk, json.loads(previo_k))
        if real:
            print("aplicar: %s" % ("aplicado; el gate pasa (respaldo: guion.previo.json)" if not fallas else "el gate lo rechaza: el guion queda como estaba"))
            if not fallas:
                print("RETORNO %s" % json.dumps({"escenas_cambiadas": sorted(escenas or [])}, ensure_ascii=False))
        else:
            print("probar: %s" % ("pasa el gate" if not fallas else "el gate lo rechaza: ajusta el arreglo o dalo como mejora con esta falla"))
        return 1 if fallas else 0
    finally:
        if not real:
            shutil.rmtree(destino, ignore_errors=True)


def cmd_tiempos(a):
    trabajo = os.path.abspath(a.trabajo)
    aplicar_extension(trabajo)
    rc = VD.cmd_tiempos(argparse.Namespace(trabajo=trabajo))
    ruta = os.path.join(trabajo, "escenas.json")
    if not os.path.exists(ruta):
        return rc or 1
    Es, g = leer(ruta), leer(os.path.join(trabajo, "guion.json"))
    Es["tipo"] = FLUJO
    Es["aviso"] = (g.get("aviso") or "").strip() or None   # XH4: el rótulo fijo que pinta la mesa (video_hf.py)
    escribir(ruta, Es)
    total = Es["total_s"] + VD.BUCLE_S
    if total > NX.TECHO_REAL_S:
        print("FALLA NX7 %.1f s reales con el bucle: una noticia express va en ≤ %d s; acorta una frase (cierres --usar, o el "
              "texto de una escena y regrábala)" % (total, NX.TECHO_REAL_S))
        return 1
    return rc


def ultimo_corte(trabajo, g):
    """La hora de corte más tardía de los datos preliminares que el guion dice («AAAA-MM-DDTHH:MM» | None)."""
    its, usados = NX.items(trabajo), NX.usados_en(nx_guion(g))
    cortes = sorted(x["corte"] for i, x in its.items() if i in usados and x.get("preliminar") and NX.hora(x.get("corte")))
    return cortes[-1] if cortes else None


def cmd_entregar(a):
    trabajo = os.path.abspath(a.trabajo)
    st = VD.estado(trabajo)
    if os.path.exists(os.path.join(trabajo, "salida", VD.MESA_SIN_RENDER)) and not a.salida:
        return falla("este video es un doble sin render (MESA_RENDER=0, de maqueta): vuelve a grabar sin esa variable antes de entregar")
    if not os.path.exists(os.path.join(trabajo, "audio", "creditos.json")) and not a.salida:
        return falla("sin audio/creditos.json: la voz no salió de ElevenLabs (una voz falsa solo se entrega con --salida)")
    f, _, _ = NX.revisar_evento(trabajo)
    f = [x for x in f if not x.startswith("NX1 el hecho pasó hace")]   # entregar tarde no borra lo verificado; la hora de corte lo dice
    if f:
        for x in f:
            print("FALLA", x)
        return 1
    destino = os.path.abspath(a.salida or os.path.join(RAIZ, ENTREGAS, "%s-%s" % (st["fecha"], st["slug"])))
    rc = VD.cmd_entregar(argparse.Namespace(trabajo=trabajo, salida=destino))
    if rc:
        return rc
    if not a.salida:
        with contextlib.redirect_stdout(io.StringIO()):
            NX.cmd_reloj(argparse.Namespace(trabajo=trabajo, fin=True))
    E, g, its = NX.evento(trabajo), leer(os.path.join(trabajo, "guion.json")), NX.items(trabajo)
    corte = ultimo_corte(trabajo, g)
    ruta = os.path.join(destino, "guion.json")
    ent = leer(ruta)
    ent.update({"id": "express-%s" % st["slug"], "tipo": FLUJO, "modo": MODO, "fecha": st["fecha"], "tema": st.get("tema", ""),
                "aviso": g.get("aviso"), "fixture": bool(st.get("fixture")),
                "evento": {"tipo": E.get("tipo"), "que": E.get("que"), "cuando": E.get("cuando"), "donde": E.get("donde"),
                           "corte": corte, "minutos": E.get("minutos")}})
    escribir(ruta, ent)
    shutil.copyfile(os.path.join(trabajo, "evento.json"), os.path.join(destino, "evento.json"))
    usados = NX.usados_en(nx_guion(g))
    fu = ["# Fuentes · %s" % (E.get("que") or st.get("tema") or st["slug"]), "",
          "%s · %s · %s" % (E.get("tipo"), E.get("cuando"), (E.get("donde") or {}).get("nombre"))]
    if corte:
        fu.append("Datos preliminares a las %s del %s: pueden haber cambiado." % (NX.hhmm(corte), corte[:10]))
    fu += ["", "## Lo que el video dice"]
    for i in usados:
        x = its.get(i) or {}
        fu.append("- %s%s%s" % (x.get("texto") or x.get("concepto") or i, " (%s)" % x.get("estado") if x.get("estado") else "",
                                " · preliminar hasta las %s" % NX.hhmm(x["corte"]) if x.get("preliminar") and x.get("corte") else ""))
        fu += ["  - %s · %s%s" % (s.get("medio") or NX.FW.dominio(s.get("url")), s.get("url"), " · %s" % s["fecha"] if s.get("fecha") else "")
               for s in x.get("fuentes") or x.get("evidencia") or [] if s.get("url")]
    fu += ["", "## Fotos"] + ["- %s · %s" % (r.get("descripcion", ""), r.get("credito", "")) for r in VD.fotos_trabajo(trabajo).values()]
    with open(os.path.join(destino, "fuentes.md"), "w", encoding="utf-8") as fh:
        fh.write("\n".join(fu) + "\n")
    print("→ %s (%s s)%s" % (VD.rel(destino), ent.get("duracion_s"), " · datos a las %s" % NX.hhmm(corte) if corte else ""))
    return 0


REENVIO = ("voz", "voz-falsa", "descargar", "elegir", "escuchar", "plano", "grabar", "montar", "revisar")


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "producir":   # la cadena de producción común y reanudable (scripts/producir.py)
        return subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "producir.py")] + sys.argv[2:], cwd=RAIZ).returncode
    if len(sys.argv) > 1 and sys.argv[1] in REENVIO:
        return subprocess.run([sys.executable, os.path.join(RAIZ, "scripts", "video.py")] + sys.argv[1:], cwd=RAIZ).returncode
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    q = sub.add_parser("preparar")
    q.add_argument("slug")
    q.add_argument("--tema", required=True, help="qué pasó, en una frase")
    q.add_argument("--musica-tema", dest="musica_tema", required=True, help="el tema de la música (video.MUSICA_TEMAS)")
    q.add_argument("--paleta", help="por defecto la de la pista del tema")
    q.add_argument("--trabajo")
    q.add_argument("--semilla", help="carpeta con el hecho ya armado (la maqueta)")
    q.add_argument("--fixture", action="store_true", help="sin rotación ni registro (maqueta)")
    q = sub.add_parser("datos")
    q.add_argument("trabajo")
    q.add_argument("--sumar", required=True, metavar="VERIFICACION")
    q.add_argument("--refrescar", action="store_true", help="vuelve a tomar los ids de esa verificación (otro corte)")
    q = sub.add_parser("fotos")
    q.add_argument("trabajo")
    q.add_argument("--check", action="store_true")
    sub.add_parser("digesto").add_argument("trabajo")
    q = sub.add_parser("ganchos")
    q.add_argument("trabajo")
    x = q.add_mutually_exclusive_group(required=True)
    x.add_argument("--check", action="store_true")
    x.add_argument("--opciones", action="store_true")
    x.add_argument("--usar", metavar="ID")
    q.add_argument("--por", choices=VD.ELEGIDO_POR)
    q = sub.add_parser("cierres")
    q.add_argument("trabajo")
    VD.agregar_args_cierres(q)
    q = sub.add_parser("guion")
    q.add_argument("trabajo")
    q.add_argument("--check", action="store_true", required=True)
    sub.add_parser("tiempos").add_argument("trabajo")
    for nombre in ("probar", "aplicar"):
        q = sub.add_parser(nombre)
        q.add_argument("trabajo")
        q.add_argument("--cambios", required=True, help="JSON en línea o archivo: [{escena, texto} | {escena, campo, valor} | {cierre}]")
    q = sub.add_parser("entregar")
    q.add_argument("trabajo")
    q.add_argument("--salida")
    a = p.parse_args()
    if a.cmd in ("probar", "aplicar"):
        return con_cambios(a, a.cmd == "aplicar")
    return {"preparar": cmd_preparar, "datos": cmd_datos, "fotos": cmd_fotos, "digesto": cmd_digesto, "ganchos": cmd_ganchos,
            "cierres": cmd_cierres, "guion": cmd_guion, "tiempos": cmd_tiempos, "entregar": cmd_entregar}[a.cmd](a)


if __name__ == "__main__":
    sys.exit(main())
