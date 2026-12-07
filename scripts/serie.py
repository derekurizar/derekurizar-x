#!/usr/bin/env python3
"""/serie: un tema contado en 2–3 partes de hasta 6 min, una investigación compartida y un plan versionado. Solo stdlib.

Desde el 2026-12-05 (usuario, VD.SERIE_LARGA_DESDE) las partes NO van a YouTube: TikTok, Instagram y Facebook; a YouTube va
solo el video completo (/youtube-long). Las series empezadas antes conservan sus reglas (3–5 partes de ≈ 90 s, caso 3–8 de
≈ 130 s, título de Shorts).

Motor: /historia (una historia por periodos) o /explica (un temario: un mecanismo por parte). La serie reutiliza el
motor entero (editor, investigador y verificador por eje, consolidar, ganchos, guionista, oyente, crítico, voz, render)
y añade el plan, la cadena de puentes entre partes y los gates SE1–SE9.

Estado de la serie (versionado): series/<fecha>-<slug>/serie.json + serie.md (orden, captions, qué fijar, dónde va).
  {version, slug, tema, motor, fecha, carpeta, trabajo, n_partes, objetivo_s, paleta, musica, plan_aprobado, estado,
   partes[] {n, titulo, pregunta, periodo {desde, hasta} | mecanismo, puente, hilos[], revelaciones[], estado
   (plan|lista|guion|entregada), trabajo, ruta, duracion_s}, historial[] {version, fecha, nota, partes}}

Subcomandos:
  preparar TEMA [--partes 2|3] [--duracion S] [--caso] [--motor historia|explica] [--slug S] [--paleta P] [--carpeta DIR] [--fixture]
      crea serie.json (estado plan) y el TRABAJO de la investigación compartida (sesiones/serie-<slug>) con el preparar del
      motor; imprime SERIE y TRABAJO (la última línea). --duracion: el objetivo de cada parte (por defecto 240 s, 300 en
      caso o con 2 partes; de ⌈600/M⌉ a 300 s: partes × objetivo ≥ 600 s para que el video completo llegue a 8 min).
  plan TRABAJO --check [--aprobar]
      SE1 (2–3 partes, cada una con título, pregunta, periodo o mecanismo, actos y espina, hilos y revelaciones) y SE2 (la
      cadena de puentes: el puente de la parte N lo abre la pregunta de la N+1; ningún puente dice un número de una
      revelación de una parte posterior; los periodos van en orden y no se pisan) sobre encuadre.json → serie; con
      --aprobar (el usuario vio el plan) lo marca aprobado. Un plan que cambia sube la versión. Con /historia, además
      H8 sobre el encuadre que tendrá cada parte (sus actos, su espina y sus hilos: m420), antes de aprobarlo.
  eje TRABAJO EJE [--nombre N --pregunta P … --fuente F … --periodos 1 2] [--aplicar]
      m433: suma un eje a una serie ya planeada. Sin el eje en el encuadre, lo agrega (con --nombre y ≥ 1 --pregunta)
      y dice qué lanzar (investigador y verificador del eje). Con su verificacion_<eje>.json, consolida y propone el
      reparto de lo publicable del eje por parte (por periodo o por ejes); con --aplicar lo suma a partes[].hechos
      (modo caso). Luego: serie.py plan TRABAJO --check (el plan cambia y se vuelve a aprobar).
  cobertura TRABAJO --check
      consolida la investigación y comprueba SE3: ≥ 4 hechos publicables por cada 90 s de parte (en su periodo; con
      /explica, ≥ 2 afirmaciones o cifras) y la foto del protagonista (/historia).
  parte SERIE N
      arma sesiones/serie-<slug>/parte-N: la investigación copiada, el encuadre de la parte, video.json con formato
      historia-serie | historia-caso | explica-serie y su objetivo_s, la paleta y la música de la serie y la parte
      siguiente; consolida (una
      parte de /historia solo ve los hechos hasta el fin de su periodo). Imprime el TRABAJO de la parte. Reparte la
      espina por los actos de la parte (punto_medio en el acto 2: m430) y escribe `trabajo` en serie.json ANTES de los
      gates (m432: si fallan, `completa` ya encuentra la parte).
  digesto SERIE        el plan legible (para mostrárselo al usuario antes de producir).
  estado SERIE         las partes, su estado y si ya se pueden publicar.
  renombrar SERIE N "<título>"
      cambia el título de la parte N en todos lados (m134): el plan (encuadre.json y serie.json, sube la versión), el
      video.json y el encuadre de la parte, el «siguiente» de la parte anterior y el prefijo de los captions (SE8:
      «Serie · Parte N de M: <título>»; en una serie anterior al 2026-12-05, «(N/M)» de Shorts). Lo ya grabado se rehace
      con historia.py producir.
  completa SERIE --check [--aprobar | --cambios JSON]
      SE17: la serie entera antes de la voz (todas las partes con guion, cruces, puentes, SE20 y H36 de cada parte:
      m429). --cambios {"N": [cambios de historia.py probar], …} prueba los arreglos sobre COPIAS (m434): nada se toca.
  guion-aprobado TRABAJO_PARTE   el crítico aprobó el guion de esa parte: pasa a «guion» (habilita publicar la anterior).
  entregar-parte TRABAJO_PARTE [--salida DIR]
      entrega la parte con el entregar del motor en series/<fecha>-<slug>/parte-N y rehace serie.json y serie.md.
  --revisar SERIE      M16: el esquema de serie.json (también lo corre validate.py).

Gates de cada parte (los llama historia.py / explica.py en guion --check):
  SE4 cada parte se entiende sola: sin «como vimos», «en la parte anterior», «en el video anterior»
  SE5 la paleta es la de la serie y la música, de su familia (una pista del tema por parte)
  SE6 cierre «puente» en las partes 1…M−1 (la pregunta que abre la siguiente, sin anunciarla); en la última, ningún
      hilo pasa_a y el cierre no es puente
  SE7 de 0.8× a 1.2× el objetivo de la parte, nunca más de 360 s (la última suma 30 s de su resumen SE14, con el mismo
      tope); < 61 s falla. Una serie anterior al 2026-12-05: 75–110 s (caso 115–150)
  SE8 captions de TikTok, Instagram y Facebook que abren con «Serie · Parte N de M: <título>»; en las partes 2…M dicen que
      la Parte 1 está fijada en el perfil. Las partes no van a Shorts (sin caption.shorts); una serie anterior al
      2026-12-05 lleva además el título de Shorts con «(N/M)»
  SE9 partes 1…M−1: cierre.invitacion, la última oración de la voz (tras la frase final): pide seguir la cuenta
      («Sígueme»), nombra la parte siguiente en palabras («en la segunda parte») y dice qué cuenta (comparte una raíz con
      su título o su pregunta); ≤ 18 palabras, sin cifras; en la última parte no hay invitación
  SE20 nada de serie.fuera vuelve a entrar (m382): un id de serie.fuera en los hechos, cifras o cita de una escena, o
      uno de sus `terminos` ({id: {motivo, terminos: [...]}}) en la voz, la pantalla o un caption, falla
Regla de publicación: la parte N no se publica hasta que la N+1 tenga el guion aprobado (serie.md lo dice).

Exit: 0 ok · 1 falla · 2 uso incorrecto.
"""
import argparse
import datetime
import glob
import json
import os
import re
import shutil
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import video as VD  # noqa: E402

MOTORES = ("historia", "explica")
# 2026-12-05 (usuario): toda serie va en 2–3 partes de hasta 6 min, y sus partes no van a YouTube (VD.SERIE_LARGA_DESDE);
# las empezadas antes (La Línea 7 partes, Bancafé 5…) conservan su rango: rango_partes() elige por la fecha de la serie
PARTES = PARTES_CASO = (2, 3)
PARTES_ANTES, PARTES_CASO_ANTES = (3, 5), (3, 8)   # modo caso: un caso complejo contado por temas
FORMATO_DE = {"historia": "historia-serie", "explica": "explica-serie"}
OBJETIVO_S, DURACION = 90, (75, 110)              # una parte de una serie anterior al 2026-12-05
OBJETIVO_CASO_S, DURACION_CASO = 130, (115, 150)
# 2026-12-05: el objetivo de cada parte lo fija la serie (preparar --duracion S); por defecto 240 s (300 en caso), y la
# serie entera junta ≥ VD.SERIE_TOTAL_MIN_S (600 s) para que el montaje de /youtube-long llegue a sus 8 min (YT7). Va de
# ⌈600/M⌉ (300 con 2 partes, 200 con 3) a VD.PARTE_OBJETIVO_MAX_S (300: su 1.2× es el tope de 360 s)
OBJETIVO_PARTE_DEF = {"serie": 240, "caso": 300}
FIXTURE_FECHA = "2026-12-04"   # las maquetas se congelaron con partes de ≈ 90 s: corren con las reglas de antes del 2026-12-05
DURACION_DE = {"historia-serie": DURACION, "explica-serie": DURACION, "historia-caso": DURACION_CASO}
INVENTARIO_MIN, HECHOS_CASO_MIN, DENSIDAD_MIN = 0.85, 8, 0.60   # SE10, SE12
PISO_S = 61
# SE14 (decisión del usuario, 2026-11-07): la última parte lleva un resumen de toda la serie, simple y con impacto, para
# recordar lo que pasó: UNA escena con `resumen_serie: true` en el acto 3 (antes de la última cita o del cierre), de 20–30 s
# de voz, que repasa en orden hechos que ya contaron las partes anteriores (≥ 1 de RESUMEN_PARTES_MIN de ellas; nada
# nuevo). Queda fuera de SE13 (repetir es su trabajo) y su duración se suma al límite de la parte (SE7, H5).
RESUMEN_S, RESUMEN_EXTRA_S, RESUMEN_PARTES_MIN = (20, 30), 30, 5
HECHOS_POR_PARTE = 4          # SE3 (historia); con /explica, afirmaciones o cifras por parte
AFIRMACIONES_POR_PARTE = 2
TITULO_PALABRAS = 6
ESTADOS_PARTE = ("plan", "lista", "guion", "entregada")
NO_SOLA = re.compile(r"\b(como\s+(?:ya\s+)?vimos|como\s+te\s+cont[eé]|en\s+la\s+parte\s+anterior|en\s+el\s+(?:video|cap[ií]tulo)\s+anterior|"
                     r"en\s+la\s+primera\s+parte|en\s+la\s+parte\s+\w+\s+(?:vimos|contamos))\b", re.I)
# SE9 (decisión del usuario, 2026-11-05): al terminar cada parte que no es la última, la voz invita a seguir la cuenta
# para la siguiente y dice qué cuenta; en las partes 2…M la pantalla final y los captions mandan a la Parte 1 (fijada)
ORDINAL = {2: "segunda", 3: "tercera", 4: "cuarta", 5: "quinta", 6: "sexta", 7: "séptima", 8: "octava"}
CARDINAL = {2: "dos", 3: "tres", 4: "cuatro", 5: "cinco", 6: "seis", 7: "siete", 8: "ocho"}
INVITACION_PALABRAS = 18
RE_SIGUEME = re.compile(r"\bs[ií]gue(?:me|nos)\b|\bsigue\s+(?:la|esta)\s+cuenta\b", re.I)
RE_PARTE1_PERFIL = re.compile(r"parte\s*(?:1|uno)\b.{0,60}\bperfil|\bperfil\b.{0,60}parte\s*(?:1|uno)\b", re.I | re.S)
FIXTURE = {"historia": os.path.join(RAIZ, "sesiones", "_fixture_serie"),
           "explica": os.path.join(RAIZ, "sesiones", "_fixture_serie_explica")}


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def escribir(p, obj):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, indent=1)
        fh.write("\n")


def rel(p):
    return os.path.relpath(p, RAIZ)


def falla(m):
    print("ERROR:", m, file=sys.stderr)
    return 1


# ---------- reglas por fecha (2026-12-05) ----------
def rango_partes(caso, fecha):
    """Cuántas partes admite una serie empezada en `fecha`: 2–3 desde el 2026-12-05; antes, 3–5 (caso 3–8)."""
    if VD.serie_larga(fecha):
        return PARTES_CASO if caso else PARTES
    return PARTES_CASO_ANTES if caso else PARTES_ANTES


def objetivo_rango(M):
    """El objetivo de cada parte de una serie de M partes: de ⌈SERIE_TOTAL_MIN_S/M⌉ a PARTE_OBJETIVO_MAX_S."""
    return -(-VD.SERIE_TOTAL_MIN_S // max(1, M)), VD.PARTE_OBJETIVO_MAX_S


def objetivo_defecto(M, caso):
    return min(VD.PARTE_OBJETIVO_MAX_S, max(OBJETIVO_PARTE_DEF["caso" if caso else "serie"], objetivo_rango(M)[0]))


def objetivo_de(S):
    """El objetivo de las partes de una serie nueva (serie.json → objetivo_s); None en una anterior al 2026-12-05."""
    if not VD.serie_larga((S or {}).get("fecha")):
        return None
    return (S or {}).get("objetivo_s") or objetivo_defecto(len((S or {}).get("partes") or []) or (S or {}).get("n_partes") or 3,
                                                           (S or {}).get("modo") == "caso")


def minimo_escalado(n, base_s, S):
    """SE3, SE10: un mínimo por parte del formato viejo (n por base_s segundos), escalado al objetivo de una serie nueva."""
    obj = objetivo_de(S)
    return VD.escala_parte(n, base_s, obj) if obj else n


def rango_parte(st, ultima):
    """SE7: (mínimo, máximo) estimados de una parte. En una serie nueva salen de su objetivo (VD.rangos_parte) y la última
    suma su resumen (SE14) sin pasar de VD.PARTE_SERIE_MAX_S; la parte 1 con temario (SE21) suma VD.TEMARIO_EXTRA_S; en una
    anterior, los de su formato (+30 s en la última)."""
    if VD.serie_larga(st.get("fecha")) and st.get("objetivo_s"):
        r = VD.rangos_parte(st["objetivo_s"])
        extra = (RESUMEN_EXTRA_S if ultima else 0) + (VD.TEMARIO_EXTRA_S if VD.serie_temario(st) and VD.serie_de(st).get("parte") == 1 else 0)
        return r["OBJETIVO_MIN_S"], min(VD.PARTE_SERIE_MAX_S, r["OBJETIVO_DURO_S"] + extra)
    dur = DURACION_DE.get(st.get("formato"), DURACION)
    return (dur[0], dur[1] + RESUMEN_EXTRA_S) if ultima else dur


def motor_mod(motor):
    if motor == "explica":
        import explica as M  # noqa: E402
    else:
        import historia as M  # noqa: E402
    return M


def slug_de(s):
    import historia as HI  # noqa: E402
    return HI.slug_de(s)


# ---------- serie.json ----------
def ruta_serie(arg):
    """serie.json desde: la carpeta de la serie, su serie.json, el TRABAJO (base o parte) o el slug."""
    if not arg:
        return None
    p = os.path.abspath(arg)
    if os.path.isfile(p) and p.endswith("serie.json"):
        return p
    if os.path.isfile(os.path.join(p, "serie.json")):
        return os.path.join(p, "serie.json")
    for d in (p, os.path.dirname(p)):
        st = os.path.join(d, "video.json")
        if os.path.isfile(st):
            car = VD.serie_de(leer(st)).get("carpeta")
            if car and os.path.isfile(os.path.join(RAIZ, car, "serie.json")):
                return os.path.join(RAIZ, car, "serie.json")
    hits = sorted(glob.glob(os.path.join(RAIZ, "series", "*-%s" % arg, "serie.json")))
    return hits[-1] if hits else None


def cargar_serie(arg):
    r = ruta_serie(arg)
    if not r:
        raise SystemExit(falla("no encuentro serie.json para «%s» (corre serie.py preparar)" % arg))
    return r, leer(r)


def guardar_serie(ruta, S, nota=None):
    """Escribe serie.json; un cambio de plan (nota) sube la versión y guarda las partes de ese momento en historial."""
    if nota:
        S["version"] = int(S.get("version") or 0) + 1
        S.setdefault("historial", []).append({"version": S["version"], "fecha": datetime.date.today().isoformat(), "nota": nota,
                                              "partes": [{k: p.get(k) for k in ("n", "titulo", "pregunta", "periodo", "mecanismo", "puente")}
                                                         for p in S.get("partes") or []]})
    escribir(ruta, S)
    escribir_md(ruta, S)


def publicable(S, p):
    """La parte N se publica cuando la N+1 ya tiene el guion aprobado (o es la última)."""
    sig = next((x for x in S["partes"] if x["n"] == p["n"] + 1), None)
    return p.get("estado") == "entregada" and (sig is None or sig.get("estado") in ("guion", "entregada"))


def escribir_md(ruta, S):
    M = S.get("n_partes") or len(S.get("partes") or [])
    L = ["# Serie · %s" % S.get("tema"), "",
         "Motor: /%s · %d partes%s · versión %s del plan%s · paleta %s · música %s" % (
             S.get("motor"), M, " de ≈ %d s" % objetivo_de(S) if objetivo_de(S) else "", S.get("version"),
             " (aprobado)" if S.get("plan_aprobado") else " (por aprobar)", S.get("paleta"), S.get("musica")), "",
         ("**Publicación**: la parte N sale cuando la N+1 ya tiene el guion aprobado. Las partes van a TikTok, Instagram y "
          "Facebook (9:16 y su 4:5), **nunca a YouTube**: fija la Parte 1 en el perfil y arma una lista (TikTok) con las partes "
          "en orden: «%s». **A YouTube va solo el video completo**: `/youtube-long %s` cuando todas las partes estén "
          "entregadas." % (S.get("tema"), S.get("slug")) if VD.serie_larga(S.get("fecha")) else
          "**Publicación**: la parte N sale cuando la N+1 ya tiene el guion aprobado. Fija la Parte 1 en el perfil y arma una "
          "playlist (YouTube) o una lista (TikTok) con las partes en orden: «%s»." % S.get("tema")), "",
         "| Parte | Título | Pregunta | Puente | Estado | Publicar |", "|---|---|---|---|---|---|"]
    for p in S.get("partes") or []:
        L.append("| %d de %d | %s | %s | %s | %s | %s |" % (p["n"], M, p.get("titulo") or "", p.get("pregunta") or "",
                                                        p.get("puente") or "—", p.get("estado") or "plan",
                                                        "sí" if publicable(S, p) else "no"))
    for p in S.get("partes") or []:
        if p.get("ruta") and os.path.exists(os.path.join(RAIZ, p["ruta"], "caption.md")):
            L += ["", "## Parte %d · %s" % (p["n"], p.get("titulo") or ""), "", "Video: `%s/video.mp4` (9:16) y `video_4x5.mp4`; "
                  "captions en `%s/caption.md`." % (p["ruta"], p["ruta"])]
    open(os.path.join(os.path.dirname(ruta), "serie.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")


# ---------- preparar ----------
def dibujar_fotos(fx, trabajo):
    """Fotos de la maqueta (fractales de ffmpeg, sin web), como copiar_fixture de historia.py."""
    tonos = (20, 90, 160, 230, 300)
    for k, rec in enumerate(leer(os.path.join(fx, "fotos.json"))["fotos"]):
        rec = dict(rec, archivo="fotos/%s.jpg" % rec["id"], url=None)
        os.makedirs(os.path.join(trabajo, "fotos"), exist_ok=True)
        VD.ff("-f", "lavfi", "-i", "mandelbrot=s=1600x1200:start_scale=%.2f:end_scale=0.3:start_x=%.3f:start_y=%.3f:maxiter=600" % (
            2.2 - 0.3 * (k % 4), -0.743 + 0.012 * (k % 4), 0.131 - 0.018 * (k % 4)),   # k % 4: más hondo el fractal queda negro (sin detalle)
            "-vf", "hue=h=%d:s=0.5,eq=brightness=-0.05:saturation=0.75,noise=alls=12:allf=t" % tonos[k % len(tonos)],
            "-frames:v", "1", "-q:v", "3", os.path.join(trabajo, rec["archivo"]))
        escribir(os.path.join(trabajo, "fotos", rec["id"] + ".json"), rec)


def cmd_preparar(a):
    slug = slug_de(a.slug or a.tema)
    if not slug:
        return falla("el tema no da un slug")
    caso = getattr(a, "caso", False)
    hoy = datetime.date.today().isoformat()
    ruta_prev = os.path.join(os.path.abspath(a.carpeta or os.path.join(RAIZ, "series", "%s-%s" % (hoy, slug))), "serie.json")
    # la fecha de la serie decide sus reglas: una serie que se vuelve a preparar conserva la suya; la maqueta, FIXTURE_FECHA
    fecha = (leer(ruta_prev).get("fecha") if os.path.exists(ruta_prev) else None) or (FIXTURE_FECHA if a.fixture else hoy)
    rango = rango_partes(caso, fecha)
    if not rango[0] <= a.partes <= rango[1]:
        print("--partes: %d–%d (desde el 2026-12-05 toda serie va en 2–3 partes de hasta 6 min)" % rango
              if VD.serie_larga(fecha) else "--partes: %d–%d" % rango, file=sys.stderr)
        return 2
    if caso and a.motor != "historia":
        print("--caso va con el motor historia", file=sys.stderr)
        return 2
    objetivo = None
    if VD.serie_larga(fecha):
        lo, hi = objetivo_rango(a.partes)
        objetivo = getattr(a, "duracion", None) or objetivo_defecto(a.partes, caso)
        if not lo <= objetivo <= hi:
            print("--duracion: %d–%d s por parte con %d partes (las partes juntan ≥ %d s para que el video completo de YouTube "
                  "llegue a 8 min, y una parte no pasa de %d s)" % (lo, hi, a.partes, VD.SERIE_TOTAL_MIN_S, VD.PARTE_SERIE_MAX_S),
                  file=sys.stderr)
            return 2
    elif getattr(a, "duracion", None):
        print("--duracion es de las series desde el 2026-12-05 (esta es del %s: sus partes van con su formato)" % fecha, file=sys.stderr)
        return 2
    carpeta = os.path.abspath(a.carpeta or os.path.join(RAIZ, "series", "%s-%s" % (hoy, slug)))
    trabajo = os.path.abspath(a.trabajo or os.path.join(RAIZ, "sesiones", "serie-" + slug))
    M = motor_mod(a.motor)
    os.makedirs(trabajo, exist_ok=True)
    if a.motor == "historia":
        rc = M.cmd_preparar(argparse.Namespace(tema=a.tema, slug=slug, trabajo=trabajo, paleta=a.paleta, musica=None, fixture=a.fixture,
                                               realizacion=getattr(a, "realizacion", None)))
    else:
        rc = M.cmd_preparar(argparse.Namespace(tema=a.tema, slug=slug, trabajo=trabajo, paleta=a.paleta, musica=None, fixture=False,
                                               duracion="corto", modo="explica", realizacion=getattr(a, "realizacion", None)))   # explica.py preparar (motor temario)
    if rc:
        return rc
    st = VD.estado(trabajo)
    st["serie"] = {"carpeta": rel(carpeta), "partes": a.partes, "motor": a.motor}
    st["fecha"] = fecha   # las partes la heredan: sus gates van con las reglas de la serie (SERIE_LARGA_DESDE)
    if a.fixture:   # la maqueta no rota contra lo producido (el motor explica se prepara aquí sin --fixture: su maqueta es otra)
        st.update(ganchos_recientes={"familias": [], "visuales": []}, cierres_recientes={"tipos": [], "formas": [], "mecanismos": []},
                  promesas_recientes=[], animaciones_recientes=[])
    escribir(os.path.join(trabajo, "video.json"), st)
    if a.fixture:
        fx = FIXTURE[a.motor]
        for f in glob.glob(os.path.join(fx, "*.json")):
            if os.path.basename(f) not in ("fotos.json",) and not os.path.basename(f).startswith("parte"):
                shutil.copy(f, os.path.join(trabajo, os.path.basename(f)))
        if os.path.exists(os.path.join(fx, "fotos.json")):
            dibujar_fotos(fx, trabajo)
    ruta = os.path.join(carpeta, "serie.json")
    previo = leer(ruta) if os.path.exists(ruta) else {}
    S = {"version": previo.get("version") or 0, "slug": slug, "tema": a.tema, "motor": a.motor, "fecha": fecha,
         "carpeta": rel(carpeta), "trabajo": rel(trabajo), "n_partes": a.partes, "objetivo_s": objetivo, "paleta": st.get("paleta"),
         "musica": st.get("musica"), "plan_aprobado": False, "estado": "plan", "partes": previo.get("partes") or [],
         "historial": previo.get("historial") or [], "fixture": bool(a.fixture),
         "modo": "caso" if getattr(a, "caso", False) else "serie"}
    guardar_serie(ruta, S)
    print("serie «%s» · %d partes%s · motor /%s · %s" % (a.tema, a.partes, " de ≈ %d s (hasta %d s)" % (
        objetivo, VD.rangos_parte(objetivo)["OBJETIVO_DURO_S"]) if objetivo else "", a.motor, rel(ruta)))
    if objetivo:   # el Workflow de la investigación (historia.js / explica.js) recibe el objetivo de las partes
        print("args.serie: %s" % json.dumps({"partes": a.partes, "objetivo_s": objetivo, **({"caso": True} if caso else {})}))
    print("SERIE %s" % rel(carpeta))
    print(rel(trabajo))
    return 0


# ---------- plan: SE1, SE2 ----------
def raices(t):
    return {w[:6] for w in re.findall(r"[a-zñ]+", VD._plano(t or "")) if len(w) >= 4 and w not in VD.STOP}


def numeros(t):
    return {x.replace(",", "") for x in re.findall(r"\d[\d,]*(?:\.\d+)?", t or "")}


FORMATO_PERIODO = r"^\d{4}(-\d{2}(-\d{2})?)?$"


def fecha_clave(x):
    return str(x or "").strip()


def revisar_plan(enc, motor, M_esperado=None, caso=False, fecha=None, objetivo_s=None):
    """SE1 + SE2 sobre encuadre.json → serie.partes. → (fallas, partes normalizadas). En modo caso las partes van por
    tema: los periodos pueden pisarse (SE2 no lo mira) y el reparto lo revisan SE10–SE11 (revisar_inventario). `fecha`
    es la de la serie: desde el 2026-12-05, 2–3 partes que juntan ≥ SERIE_TOTAL_MIN_S con su objetivo (sin fecha, las
    reglas nuevas)."""
    f = []
    partes = ((enc.get("serie") or {}).get("partes")) or []
    rango = rango_partes(caso, fecha)
    if not rango[0] <= len(partes) <= rango[1]:
        return ["SE1 encuadre.serie.partes: %d partes (van %d–%d%s)" % (
            len(partes), *rango, "; desde el 2026-12-05 una serie va en 2–3 partes de hasta 6 min" if VD.serie_larga(fecha) else "")], []
    if M_esperado and len(partes) != M_esperado:
        f.append("SE1 el plan trae %d partes y la serie se preparó con %d (serie.py preparar --partes)" % (len(partes), M_esperado))
    if VD.serie_larga(fecha) and objetivo_s and len(partes) * objetivo_s < VD.SERIE_TOTAL_MIN_S:
        f.append("SE1 %d partes de ≈ %d s juntan %d s: van ≥ %d s para que el video completo de YouTube (/youtube-long) llegue a "
                 "8 min (serie.py preparar --duracion)" % (len(partes), objetivo_s, len(partes) * objetivo_s, VD.SERIE_TOTAL_MIN_S))
    # la promesa de la serie ENTERA (2026-11-10): la pregunta que se responde al terminar las M partes. La parte 1 la
    # dice y la última la responde (SE18); en pantalla sale solo en ese pago (P6)
    prom = (enc.get("serie") or {}).get("promesa") or {}
    q = (prom.get("pregunta") or "").strip() if isinstance(prom, dict) else ""
    if not (q.startswith("¿") and q.endswith("?")) or VD.palabras(q) > PROMESA_SERIE_PALABRAS:
        f.append("SE1 encuadre.serie.promesa.pregunta: la pregunta que responde la serie entera («¿…?», ≤ %d palabras, con su "
                 "sujeto); no la de una parte" % PROMESA_SERIE_PALABRAS)
    elif VD.META_PROMESA.search(q):
        f.append("SE1 serie.promesa.pregunta anuncia el video («%s»)" % VD.META_PROMESA.search(q).group(0))
    en_juego = [VD._plano(p.get("en_juego") or "") for p in partes]
    if any(not x for x in en_juego):
        f.append("SE1 cada parte lleva «en_juego» (qué se puede perder en esa parte y a quién alcanza): la tensión sube de "
                 "parte en parte")
    elif len(set(en_juego)) != len(en_juego):
        f.append("SE1 dos partes tienen el mismo «en_juego»: cada parte sube lo que está en juego")
    for k, p in enumerate(partes, 1):
        tag = "SE1 parte %d" % k
        if p.get("n") != k:
            f.append("%s: «n» = %s (van en orden 1…%d)" % (tag, p.get("n"), len(partes)))
        tit = (p.get("titulo") or "").strip()
        if not tit or VD.palabras(tit) > TITULO_PALABRAS:
            f.append("%s: «titulo» de 1–%d palabras" % (tag, TITULO_PALABRAS))
        if not (p.get("pregunta") or "").strip().endswith("?"):
            f.append("%s: «pregunta» (la que abre esa parte, con «?»)" % tag)
        if motor == "historia":
            pe = p.get("periodo") or {}
            # AAAA-MM-DD (m133): una historia que pasa en días (un terremoto, una semana de crisis) parte por día
            if not (re.match(FORMATO_PERIODO, fecha_clave(pe.get("desde"))) and re.match(FORMATO_PERIODO, fecha_clave(pe.get("hasta")))
                    and fecha_clave(pe.get("desde")) <= fecha_clave(pe.get("hasta"))):
                f.append("%s: «periodo» {desde, hasta} en AAAA, AAAA-MM o AAAA-MM-DD, desde ≤ hasta" % tag)
            if len(p.get("actos") or []) != 3:
                f.append("%s: «actos» = 3 (planteamiento, nudo, desenlace de la parte)" % tag)
            esp = p.get("espina") or {}
            if any(not ((esp.get(x) or {}).get("frase") or "").strip() for x in ("detonante", "punto_medio", "climax", "resolucion")):
                f.append("%s: «espina» con detonante, punto_medio, climax y resolucion ({frase, acto})" % tag)
        else:
            if not (p.get("mecanismo") or "").strip():
                f.append("%s: «mecanismo» (el de esa parte: %s)" % (tag, "|".join(VD.MECANISMOS_EXPLICA)))
            elif p["mecanismo"] not in VD.MECANISMOS_EXPLICA:
                f.append("%s: mecanismo «%s» no es uno de %s" % (tag, p["mecanismo"], "|".join(VD.MECANISMOS_EXPLICA)))
            if not (p.get("intuicion") or "").strip():
                f.append("%s: «intuicion» (la idea equivocada de esa parte)" % tag)
            if not 30 <= len((p.get("mecanismo_frase") or "").strip()) <= 220:
                f.append("%s: «mecanismo_frase» (la oración que el oyente devuelve, 30–220 caracteres)" % tag)
            ejes_enc = {x.get("id") for x in enc.get("ejes") or [] if isinstance(x, dict)}
            if not p.get("ejes") or any(x not in ejes_enc for x in p.get("ejes") or []):
                f.append("%s: «ejes» (los ejes de la investigación que la sostienen: %s)" % (tag, ", ".join(sorted(ejes_enc))))
        hil = [h for h in p.get("hilos") or [] if isinstance(h, dict) and (h.get("id") or "").strip()]
        if motor == "historia" and not 1 <= len(hil) <= 4:
            f.append("%s: «hilos» 1–4 {id, pregunta}" % tag)
        if not 1 <= len(p.get("revelaciones") or []) <= 3:
            f.append("%s: «revelaciones» 1–3 (lo que paga ESA parte)" % tag)
        pu = (p.get("puente") or "").strip() if p.get("puente") else ""
        if k < len(partes) and not pu:
            f.append("SE2 parte %d: «puente» (la pregunta que deja abierta y abre la parte %d)" % (k, k + 1))
        if k == len(partes) and pu:
            f.append("SE2 parte %d es la última: «puente» null (todo se paga)" % k)
    # SE2 la cadena: el puente de N lo abre la pregunta de N+1; ningún puente adelanta una revelación posterior
    for k in range(len(partes) - 1):
        pu, sig = partes[k].get("puente") or "", partes[k + 1]
        comunes = raices(pu) & raices(sig.get("pregunta"))
        if pu and len(comunes) < 1:
            f.append("SE2 el puente de la parte %d («%s») no lo abre la pregunta de la parte %d («%s»): la parte siguiente "
                     "empieza donde la anterior dejó la pregunta" % (k + 1, pu[:60], k + 2, (sig.get("pregunta") or "")[:60]))
        posteriores = numeros(" ".join(" ".join(x.get("revelaciones") or []) for x in partes[k + 1:]))
        sueltos = numeros(pu) & posteriores
        if sueltos:
            f.append("SE2 el puente de la parte %d dice %s, que revela una parte posterior: el puente pregunta, no responde"
                     % (k + 1, ", ".join(sorted(sueltos))))
        if motor == "historia" and not caso:
            h1, d2 = fecha_clave((partes[k].get("periodo") or {}).get("hasta")), fecha_clave((sig.get("periodo") or {}).get("desde"))
            if h1 and d2 and d2 < h1:
                f.append("SE2 los periodos se pisan: la parte %d termina en %s y la %d empieza en %s" % (k + 1, h1, k + 2, d2))
            elif h1 and d2 and min(len(h1), len(d2)) < 10 and h1[:min(len(h1), len(d2))] == d2[:min(len(h1), len(d2))]:
                # m133: dos partes que comparten un mes (1976-02 y 1976-02) se reparten mal los hechos de ese mes: la
                # anterior recibe lo que revela la siguiente
                f.append("SE2 la parte %d termina en %s y la %d empieza en %s: comparten ese periodo; usa AAAA-MM-DD en "
                         "los dos bordes para que cada hecho caiga en una sola parte" % (k + 1, h1, k + 2, d2))
    ids = [h.get("id") for p in partes for h in p.get("hilos") or [] if isinstance(h, dict)]
    if len(ids) != len(set(ids)):
        f.append("SE1 ids de hilo repetidos entre partes (cada hilo vive en una parte; el que sigue abierto pasa con pasa_a)")
    norm = []
    for p in partes:
        norm.append({"n": p.get("n"), "titulo": (p.get("titulo") or "").strip(), "pregunta": (p.get("pregunta") or "").strip(),
                     "periodo": p.get("periodo"), "mecanismo": p.get("mecanismo"), "ejes": p.get("ejes"), "puente": p.get("puente") or None,
                     "hilos": [h.get("id") for h in p.get("hilos") or [] if isinstance(h, dict)],
                     "revelaciones": p.get("revelaciones") or [], "tema": p.get("tema"), "hechos": p.get("hechos") or [],
                     "obligatorio": p.get("obligatorio") or [], "en_juego": (p.get("en_juego") or "").strip() or None})
    return f, norm


def revisar_inventario(enc, H, hechos_min=HECHOS_CASO_MIN):
    """SE10 inventario y SE11 columna (modo caso). SE10: cada hecho, cifra o cita publicable de la investigación va a
    una parte (`partes[].hechos`, ids) o a `serie.fuera` {id: motivo}; ≥ 85 % repartido y ≥ 8 hechos por parte; un id
    no se reparte en dos partes. SE11: `serie.columna` (los temas del caso, en orden) y cada parte declara su `tema`
    de la columna; cada tema lo cubre al menos una parte."""
    f = []
    ser = enc.get("serie") or {}
    partes = ser.get("partes") or []
    pub = {x["id"]: k for k in ("hechos", "cifras", "citas") for x in H.get(k) or []}
    fuera = ser.get("fuera") or {}
    vistos = {}
    for p in partes:
        for i in p.get("hechos") or []:
            if i not in pub:
                f.append("SE10 parte %s: «%s» no es un hecho, cifra o cita publicable" % (p.get("n"), i))
            elif i in vistos:
                f.append("SE10 «%s» está en las partes %s y %s: cada id va a una sola parte" % (i, vistos[i], p.get("n")))
            vistos.setdefault(i, p.get("n"))
        n_h = sum(1 for i in p.get("hechos") or [] if pub.get(i) == "hechos")
        if n_h < hechos_min:
            f.append("SE10 parte %s: %d hechos repartidos (van ≥ %d)" % (p.get("n"), n_h, hechos_min))
    sin = [i for i in pub if i not in vistos and i not in fuera]
    cubierto = (len(pub) - len(sin)) / max(1, len(pub))
    if cubierto < INVENTARIO_MIN:
        f.append("SE10 inventario: %.0f %% de lo publicable va a una parte o tiene motivo (van ≥ %.0f %%); sin repartir: %s"
                 % (100 * cubierto, 100 * INVENTARIO_MIN, ", ".join(sin[:12]) + (" …" if len(sin) > 12 else "")))
    col = [c for c in ser.get("columna") or [] if (c or "").strip()]
    if not col:
        f.append("SE11 serie.columna: los temas del caso en orden (cómo se descubrió, cómo cobraban, quiénes eran…)")
    temas = [p.get("tema") for p in partes]
    for k, p in enumerate(partes, 1):
        if col and p.get("tema") not in col:
            f.append("SE11 parte %d: «tema» de la columna (%s)" % (k, " · ".join(col)))
    for c in col:
        if c not in temas:
            f.append("SE11 el tema «%s» de la columna no lo cubre ninguna parte" % c)
    return f


# m430: los cuatro puntos de la espina y los actos donde caben (los de historia.revisar_encuadre, H8): el plan de una
# parte con el punto medio en el acto 1 lo rechazaba H8 recién en `parte`, con el plan ya aprobado
ESPINA_ACTOS = {"detonante": (1,), "punto_medio": (2,), "climax": (2, 3), "resolucion": (3,)}


def repartir_espina(esp):
    """m430: cada punto de la espina en un acto donde cabe (el más cercano al que traía). → (espina, [cambios legibles])."""
    out, cambios = {}, []
    for k, v in (esp or {}).items():
        if isinstance(v, dict) and k in ESPINA_ACTOS and v.get("acto") not in ESPINA_ACTOS[k]:
            viejo = v.get("acto")
            cerca = min(ESPINA_ACTOS[k], key=lambda x: abs(x - viejo)) if isinstance(viejo, int) and not isinstance(viejo, bool) \
                else ESPINA_ACTOS[k][0]
            v = dict(v, acto=cerca)
            cambios.append("espina.%s: acto %s → %d" % (k, viejo, cerca))
        out[k] = v
    return out, cambios


def encuadre_parte(enc, plan, motor, paleta, M):
    """El encuadre.json de una parte (lo que escribe `parte` y lee el consolidar del motor). → (encuadre, cambios m430)."""
    enc_p = {k: v for k, v in enc.items() if k != "serie"}
    enc_p.update({k: plan[k] for k in ("actos", "espina", "hilos", "revelaciones") if plan.get(k)})
    cambios = []
    if isinstance(enc_p.get("espina"), dict) and motor == "historia":
        enc_p["espina"], cambios = repartir_espina(enc_p["espina"])
    enc_p.update(pregunta=plan.get("pregunta"), resumen=plan.get("pregunta"), paleta=paleta,
                 serie={"parte": plan.get("n"), "de": M, "titulo": plan.get("titulo"), "puente": plan.get("puente")})
    if motor == "explica":
        enc_p.update({k: plan[k] for k in ("mecanismo", "mecanismo_frase", "intuicion") if plan.get(k)})
        enc_p.pop("hilos", None)
    return enc_p, cambios


H8_DE_LA_SERIE = re.compile(r"personaje|protagonista|periodos;")   # lo que no sale del plan de la parte (lo mira cobertura)


def h8_partes(enc, caso=False):
    """m420: H8 (historia.revisar_encuadre) sobre el encuadre que tendrá cada parte, con los topes de su formato
    (historia-serie | historia-caso), ANTES de aprobar el plan; la espina ya repartida (m430). → fallas «SE1 parte k · H8 …»."""
    import historia as HI  # noqa: E402
    partes = (enc.get("serie") or {}).get("partes") or []
    fo = HI.FORMATOS.get("historia-caso" if caso else "historia-serie") or {}
    previo = HI.HILOS
    HI.HILOS = fo.get("HILOS", previo)
    f = []
    try:
        for p in partes:
            enc_p, _ = encuadre_parte(enc, p, "historia", enc.get("paleta"), len(partes))
            f += ["SE1 parte %s · %s" % (p.get("n"), x) for x in HI.revisar_encuadre(enc_p) if not H8_DE_LA_SERIE.search(x)]
    finally:
        HI.HILOS = previo
    return f


def cmd_plan(a):
    trabajo = os.path.abspath(a.trabajo)
    ruta, S = cargar_serie(trabajo)
    enc_r = os.path.join(trabajo, "encuadre.json")
    if not os.path.exists(enc_r):
        return falla("falta %s (el editor escribe el encuadre con el plan de la serie)" % rel(enc_r))
    caso = S.get("modo") == "caso"
    f, norm = revisar_plan(leer(enc_r), S["motor"], S.get("n_partes"), caso=caso, fecha=S.get("fecha"), objetivo_s=objetivo_de(S))
    if S["motor"] == "historia" and not f:   # m420: con SE1 en 0 (actos y espina presentes), H8 de cada parte
        f += h8_partes(leer(enc_r), caso=caso)
    if caso:
        hj = os.path.join(trabajo, "historia.json")
        f += revisar_inventario(leer(enc_r), leer(hj) if os.path.exists(hj) else {}, minimo_escalado(HECHOS_CASO_MIN, OBJETIVO_CASO_S, S))
    for x in f:
        print("FALLA", x)
    if f:
        print("[serie plan] %d fallas" % len(f))
        return 1
    previo = [{k: p.get(k) for k in ("n", "titulo", "pregunta", "periodo", "mecanismo", "puente")} for p in S.get("partes") or []]
    nuevo = [{k: p.get(k) for k in ("n", "titulo", "pregunta", "periodo", "mecanismo", "puente")} for p in norm]
    estados = {p["n"]: p for p in S.get("partes") or []}
    for p in norm:
        viejo = estados.get(p["n"]) or {}
        p.update({k: viejo.get(k) for k in ("estado", "trabajo", "ruta", "duracion_s") if viejo.get(k)})
        p.setdefault("estado", "plan")
    S["partes"] = norm
    S["promesa"] = (((leer(enc_r).get("serie") or {}).get("promesa") or {}).get("pregunta") or "").strip() or None
    cambio = previo != nuevo
    if cambio and S.get("plan_aprobado") and not a.aprobar:
        S["plan_aprobado"] = False
        print("AVISO el plan cambió después de aprobado: vuelve a mostrárselo al usuario (serie.py digesto) y apruébalo con --aprobar")
    if a.aprobar:
        S["plan_aprobado"] = True
        S["estado"] = "plan_aprobado" if S.get("estado") in (None, "plan") else S["estado"]
    guardar_serie(ruta, S, nota=("plan %s" % ("aprobado por el usuario" if a.aprobar else "nuevo")) if (cambio or a.aprobar) else None)
    for p in norm:
        print("parte %d · %s · %s · puente: %s" % (p["n"], p["titulo"], p.get("periodo") or p.get("mecanismo"), p.get("puente") or "—"))
    print("[serie plan] ok · versión %s%s" % (S.get("version"), " · aprobado" if S.get("plan_aprobado") else " · falta que el usuario lo apruebe (--aprobar)"))
    return 0


# ---------- eje: sumar un eje a una serie ya planeada (m433) ----------
def publicables_del_eje(trabajo, motor, eje):
    """[(id, fecha o None)] de lo publicable del eje tras consolidar (hechos, cifras y citas; afirmaciones con /explica)."""
    if motor == "historia":
        H = leer(os.path.join(trabajo, "historia.json"))
        items = [(x, x.get("fecha") or x.get("anio") or x.get("cuando")) for k in ("hechos", "cifras", "citas") for x in H.get(k) or []]
    else:
        r = os.path.join(trabajo, "explicacion.json")
        E = leer(r) if os.path.exists(r) else {}
        items = [(x, None) for k in ("afirmaciones", "cifras") for x in E.get(k) or []]
    return [(x["id"], str(fe) if fe else None) for x, fe in items
            if x.get("id") and (x.get("eje") == eje or str(x["id"]).startswith(eje + "-"))]


def proponer_reparto(partes, motor, eje, items, fuera):
    """{id: n de la parte | None}: lo del eje que aún no tiene parte ni motivo, por periodo (historia) o por ejes (temario)."""
    tiene = {i for p in partes for i in p.get("hechos") or []} | set(fuera or {})
    out = {}
    for i, fe in items:
        if i in tiene:
            continue
        if motor == "historia":
            n = next((p.get("n") for p in partes if fe and en_periodo(fe, p.get("periodo") or {})), None)
        else:
            n = next((p.get("n") for p in partes if eje in (p.get("ejes") or [])), None)
        out[i] = n
    return out


def cmd_eje(a):
    trabajo = os.path.abspath(a.trabajo)
    ruta, S = cargar_serie(trabajo)
    enc_r = os.path.join(trabajo, "encuadre.json")
    if not os.path.exists(enc_r):
        return falla("falta %s" % rel(enc_r))
    enc = leer(enc_r)
    eje = a.eje.strip()
    if not re.fullmatch(r"[a-z]{2,5}", eje):
        return falla("el eje es un prefijo de 2–5 letras minúsculas (los ids de sus hechos: %s-h01)" % eje)
    ejes = enc.setdefault("ejes", [])
    if not any(isinstance(x, dict) and x.get("id") == eje for x in ejes):
        if not (a.nombre and a.pregunta):
            return falla("el eje %s no está en el encuadre: agrégalo con --nombre y al menos una --pregunta" % eje)
        ejes.append({"id": eje, "nombre": a.nombre, "periodos": a.periodos or [], "preguntas": a.pregunta, "fuentes": a.fuente or []})
        escribir(enc_r, enc)
        print("[serie eje] %s («%s») agregado a %s" % (eje, a.nombre, rel(enc_r)))
        print("siguiente: investigador y verificador del eje %s sobre %s (hallazgos_%s.json, verificacion_%s.json); luego "
              "python3 scripts/serie.py eje %s %s para consolidar y repartir" % (eje, rel(trabajo), eje, eje, rel(trabajo), eje))
        return 0
    if not os.path.exists(os.path.join(trabajo, "verificacion_%s.json" % eje)):
        return falla("el eje %s está en el encuadre pero falta verificacion_%s.json: investígalo y verifícalo primero" % (eje, eje))
    Mm = motor_mod(S["motor"])
    if hasattr(Mm, "aplicar_formato"):
        Mm.aplicar_formato(trabajo)
    if Mm.cmd_consolidar(argparse.Namespace(trabajo=trabajo)):
        return falla("consolidar falló con el eje %s: arregla su verificación y repite" % eje)
    ser = enc.get("serie") or {}
    partes = ser.get("partes") or []
    items = publicables_del_eje(trabajo, S["motor"], eje)
    rep_ = proponer_reparto(partes, S["motor"], eje, items, ser.get("fuera"))
    caso = S.get("modo") == "caso" or any(p.get("hechos") for p in partes)
    print("[serie eje] %s: %d publicables · %d sin parte ni motivo" % (eje, len(items), len(rep_)))
    for n in sorted({x for x in rep_.values() if x is not None}):
        print("  parte %d ← %s" % (n, ", ".join(i for i, k in rep_.items() if k == n)))
    sin = [i for i, k in rep_.items() if k is None]
    if sin:
        print("  sin parte (elige una o dale motivo en serie.fuera): %s" % ", ".join(sin))
    if not caso:
        print("el reparto va por periodo (o por ejes): serie.py cobertura %s --check lo cuenta" % rel(trabajo))
    elif a.aplicar:
        for p in partes:
            nuevos = [i for i, k in rep_.items() if k == p.get("n")]
            if nuevos:
                p["hechos"] = list(p.get("hechos") or []) + nuevos
        escribir(enc_r, enc)
        print("aplicado en %s → partes[].hechos" % rel(enc_r))
    else:
        print("con --aplicar se suma a partes[].hechos")
    print("siguiente: python3 scripts/serie.py plan %s --check (el plan cambia: vuelve a mostrárselo al usuario y apruébalo)" % rel(trabajo))
    return 0


# ---------- cobertura: SE3 ----------
def en_periodo(fecha, pe):
    fe = fecha_clave(fecha)
    d, h = fecha_clave(pe.get("desde")), fecha_clave(pe.get("hasta"))
    return bool(re.match(r"\d{4}", fe)) and fe[:len(d)] >= d and fe[:len(h)] <= h


def cmd_cobertura(a):
    trabajo = os.path.abspath(a.trabajo)
    ruta, S = cargar_serie(trabajo)
    M = motor_mod(S["motor"])
    if hasattr(M, "aplicar_formato"):
        M.aplicar_formato(trabajo)
    rc = M.cmd_consolidar(argparse.Namespace(trabajo=trabajo))
    if rc:
        return falla("consolidar falló: arregla la investigación antes de partirla")
    f = []
    if S["motor"] == "historia":
        H = leer(os.path.join(trabajo, "historia.json"))
        minimo = minimo_escalado(HECHOS_POR_PARTE, OBJETIVO_S, S)   # 4 por cada 90 s de parte
        for p in S["partes"]:
            n = sum(1 for h in H["hechos"] if en_periodo(h.get("fecha"), p.get("periodo") or {}))
            print("parte %d · %s · %d hechos en %s–%s" % (p["n"], p["titulo"], n, (p.get("periodo") or {}).get("desde"), (p.get("periodo") or {}).get("hasta")))
            if n < minimo:
                f.append("SE3 parte %d: %d hechos publicables en su periodo (van ≥ %d): investiga más ese periodo o júntala con otra"
                         % (p["n"], n, minimo))
    else:
        E = leer(os.path.join(trabajo, "explicacion.json")) if os.path.exists(os.path.join(trabajo, "explicacion.json")) else {}
        items = (E.get("afirmaciones") or []) + (E.get("cifras") or [])
        minimo = minimo_escalado(AFIRMACIONES_POR_PARTE, OBJETIVO_S, S)
        for p in S["partes"]:
            n = sum(1 for x in items if x.get("eje") in (p.get("ejes") or []))
            print("parte %d · %s · %d afirmaciones o cifras" % (p["n"], p["titulo"], n))
            if n < minimo:
                f.append("SE3 parte %d: %d afirmaciones o cifras verificadas para su mecanismo (van ≥ %d)" % (p["n"], n, minimo))
    for x in f:
        print("FALLA", x)
    st = VD.estado(trabajo)   # consolidar fija la paleta del encuadre: la de toda la serie
    S["paleta"], S["musica"] = st.get("paleta"), st.get("musica")
    if not f:
        S["estado"] = "investigada"
    guardar_serie(ruta, S)
    print("[serie cobertura] %s" % ("ok" if not f else "%d fallas" % len(f)))
    return 1 if f else 0


# ---------- parte ----------
def familias_previas(S, n):
    """Las familias de gancho que ya usaron las partes anteriores (la serie no repite gancho)."""
    out = []
    for p in S["partes"]:
        if S.get("modo") == "caso" and p["n"] < n - 2:   # en un caso largo, una familia vuelve a 3 partes de distancia
            continue
        if p["n"] < n and p.get("trabajo"):
            sel = os.path.join(RAIZ, p["trabajo"], "ganchos.json")
            if os.path.exists(sel):
                G = leer(sel)
                c = next((x for x in G.get("candidatos") or [] if x.get("id") == G.get("elegido")), None)
                if c and c.get("familia"):
                    out.append(c["familia"])
    return out


def piezas_previas(S, n):
    """Las partes anteriores de ESTA serie como piezas del feed (video.piezas_feed), leídas de su guion de TRABAJO (o del
    entregado): una parte ya escrita cuenta para la rotación aunque todavía no esté entregada ni registrada."""
    out = []
    for p in sorted(S["partes"], key=lambda x: x["n"]):
        if p["n"] >= n:
            continue
        rutas = [os.path.join(RAIZ, b, "guion.json") for b in (p.get("trabajo"), p.get("ruta")) if b]
        g = next((leer(r) for r in rutas if os.path.exists(r)), None)
        if g:
            out.append({"flujo": "serie", "id": "%s-%s-parte-%d" % (S.get("fecha"), S["slug"], p["n"]),
                        "slug": "%s-parte-%d" % (S["slug"], p["n"]), "fecha": str(S.get("fecha") or ""), "orden": p["n"],
                        "musica": g.get("musica"), "frases": VD.frases_feed("serie", {"frases": VD.frases_de_guion(g)}, S.get("motor"))})
    return out


def rotacion_parte(S, n, slug_parte):
    """La rotación de una parte se mira al ARMARLA, no la que `preparar` congeló para toda la serie (tres partes seguidas
    repitieron la forma de promesa): el feed entero (video.piezas_feed, todos los flujos) sin esta serie, más las partes
    anteriores de esta serie. → {ganchos_recientes, cierres_recientes, promesas_recientes} para video.json."""
    piezas = VD.piezas_feed(slug_parte, excluir_serie=S["slug"]) + piezas_previas(S, n)
    Mm = motor_mod(S["motor"])
    return {"ganchos_recientes": VD.ganchos_recientes(slug_parte, getattr(Mm, "ROTACION_FAMILIAS", None),
                                                      1 if S["motor"] == "explica" else 0, piezas),
            "cierres_recientes": VD.cierres_recientes(slug_parte, piezas),
            "promesas_recientes": VD.promesas_recientes(slug_parte, piezas=piezas)}


def cmd_parte(a):
    ruta, S = cargar_serie(a.serie)
    if not S.get("plan_aprobado") and not S.get("fixture"):
        return falla("el plan no está aprobado: muéstraselo al usuario (serie.py digesto) y corre serie.py plan <TRABAJO> --check --aprobar")
    p = next((x for x in S["partes"] if x["n"] == a.n), None)
    if not p:
        return falla("la serie no tiene parte %d" % a.n)
    base = os.path.join(RAIZ, S["trabajo"])
    destino = os.path.join(base, "parte-%d" % a.n)
    os.makedirs(destino, exist_ok=True)
    for pat in ("verificacion_*.json", "hallazgos_*.json", "afirmaciones_*.json"):
        for f in glob.glob(os.path.join(base, pat)):
            shutil.copy(f, os.path.join(destino, os.path.basename(f)))
    if os.path.isdir(os.path.join(base, "fotos")):
        shutil.copytree(os.path.join(base, "fotos"), os.path.join(destino, "fotos"), dirs_exist_ok=True)
    for d in ("audio", "salida", "revision", "base"):
        os.makedirs(os.path.join(destino, d), exist_ok=True)
    enc = leer(os.path.join(base, "encuadre.json"))
    plan = next(x for x in (enc.get("serie") or {}).get("partes") or [] if x.get("n") == a.n)
    # la música es de la FAMILIA de la serie (las pistas de su tema), una distinta por parte: la misma pista de 95 s en
    # bucle en las 5 partes cansa (Bancafé, 2026-11-09). Sin tema o con una sola pista, la de la serie
    musica_parte = S["musica"]
    if S.get("musica_tema"):
        fam = sorted(x["id"] for x in leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"]
                     if S["musica_tema"] in (x.get("temas") or []))
        if S["musica"] in fam and len(fam) > 1:
            musica_parte = fam[(fam.index(S["musica"]) + a.n - 1) % len(fam)]
    M = len(S["partes"])
    sig = next((x for x in S["partes"] if x["n"] == a.n + 1), None)
    enc_p, cambios = encuadre_parte(enc, plan, S["motor"], S["paleta"], M)
    for x in cambios:   # m430: la espina de la parte, repartida por sus actos
        print("AVISO m430 parte %d · %s (el plan lo traía fuera de su acto)" % (a.n, x))
    escribir(os.path.join(destino, "encuadre.json"), enc_p)
    st = dict(VD.estado(base))
    st.pop("serie", None)
    st.update({"slug": "%s-parte-%d" % (S["slug"], a.n), "hilo": rel(os.path.join(destino, "base")),
               "formato": "historia-caso" if S.get("modo") == "caso" else FORMATO_DE[S["motor"]],
               "objetivo_s": objetivo_de(S) or (OBJETIVO_CASO_S if S.get("modo") == "caso" else OBJETIVO_S), "piso_s": PISO_S,
               **({"duracion": "explica-serie"} if S["motor"] == "explica" else {}),
               "paleta": S["paleta"], "musica": musica_parte, "musica_forzada": musica_parte,
               "serie": {"carpeta": S["carpeta"], "slug": S["slug"], "parte": a.n, "de": M, "titulo": plan.get("titulo"),
                         "periodo": plan.get("periodo"), "mecanismo": plan.get("mecanismo"), "puente": plan.get("puente"),
                         "siguiente": {"n": sig["n"], "titulo": sig["titulo"], "pregunta": sig.get("pregunta")} if sig else None,
                         # SE21 (2026-12-06): la parte 1 dice qué cuenta cada parte; el sello y la lista del temario las nombran
                         "partes": [{"n": x["n"], "titulo": x.get("titulo"), "pregunta": x.get("pregunta")} for x in S["partes"]],
                         "paleta": S["paleta"], "musica": musica_parte, "modo": S.get("modo") or "serie",
                         "promesa": ((enc.get("serie") or {}).get("promesa") or {}).get("pregunta"), "en_juego": plan.get("en_juego"),
                         # modo caso: lo que cuenta esta parte (sus ids) y lo que no puede adelantar (los de las siguientes)
                         "hechos": plan.get("hechos") or [], "obligatorio": plan.get("obligatorio") or [],
                         "reservar": [i for x in (enc.get("serie") or {}).get("partes") or [] if x.get("n", 0) > a.n
                                      for i in x.get("hechos") or [] if i not in (plan.get("hechos") or [])]}})
    if not S.get("fixture"):   # la maqueta no rota contra lo producido
        st.update(rotacion_parte(S, a.n, st["slug"]))
    rec = st.get("ganchos_recientes") or {"familias": [], "visuales": []}
    rec["familias"] = list(dict.fromkeys(familias_previas(S, a.n) + (rec.get("familias") or [])))
    st["ganchos_recientes"] = rec
    escribir(os.path.join(destino, "video.json"), st)
    # m432: el TRABAJO de la parte va a serie.json ANTES de sus gates: si consolidar falla, `completa` y `estado` ya la
    # encuentran (y el reintento la vuelve a escribir)
    p["trabajo"] = rel(destino)
    guardar_serie(ruta, S)
    Mm = motor_mod(S["motor"])
    if hasattr(Mm, "aplicar_formato"):
        Mm.aplicar_formato(destino)
    rc = Mm.cmd_consolidar(argparse.Namespace(trabajo=destino))
    if rc:
        return falla("consolidar de la parte %d falló (su TRABAJO ya está en serie.json: %s)" % (a.n, rel(destino)))
    p.update(estado="lista" if p.get("estado") in (None, "plan") else p["estado"], trabajo=rel(destino))
    S["estado"] = "en_produccion"
    guardar_serie(ruta, S)
    print("parte %d de %d · «%s» · formato %s · objetivo %d s (hasta %d) · paleta %s · música %s%s" % (
        a.n, M, plan.get("titulo"), st["formato"], st["objetivo_s"], rango_parte(st, sig is None)[1], S["paleta"], S["musica"],
        " · siguiente: «%s»" % sig["titulo"] if sig else " · última"))
    if objetivo_de(S):   # el Workflow saca de aquí el rango de palabras de la parte (historia.js / explica.js)
        print("args.serie: %s" % json.dumps({"parte": a.n, "de": M, "titulo": plan.get("titulo"), "objetivo_s": st["objetivo_s"],
                                              "siguiente": {"n": sig["n"], "titulo": sig["titulo"]} if sig else None,
                                              **({"temario": [{"n": x["n"], "titulo": x.get("titulo"), "pregunta": x.get("pregunta")}
                                                              for x in S["partes"]]} if a.n == 1 and VD.serie_temario(st) else {}),
                                              **({"caso": True} if S.get("modo") == "caso" else {})}, ensure_ascii=False))
    print(rel(destino))
    return 0


# ---------- SE4–SE9 (los llama el gate del motor) ----------
def revisar_parte(g, st, trabajo):
    """SE4–SE9 de una parte → fallas (los avisos se imprimen)."""
    ser = VD.serie_de(st)
    n, M = ser.get("parte"), ser.get("de")
    f = []
    escenas = g.get("escenas") or []
    cierre = g.get("cierre") or {}
    inv = (cierre.get("invitacion") or "").strip()
    voces = [VD.sin_pausas(e.get("texto") or "") for e in escenas] + [VD.sin_pausas(cierre.get("texto") or "")]
    todo = " ".join(voces + [str(e.get("pantalla") or "") for e in escenas])
    if inv:
        voces[-1] = (voces[-1] + " " + VD.sin_pausas(inv)).strip()
    m = NO_SOLA.search(todo)
    if m:
        f.append("SE4 «%s»: cada parte se entiende sola (quien llega por la parte %d no vio las otras): cuenta en una oración "
                 "lo que hace falta, sin remitir a otra parte" % (m.group(), n))
    if st.get("paleta") != ser.get("paleta") or st.get("musica") != ser.get("musica"):
        f.append("SE5 paleta %s y música %s; la serie va con %s y %s (la paleta de la serie y la pista que le tocó a esta parte)"
                 % (st.get("paleta"), st.get("musica"), ser.get("paleta"), ser.get("musica")))
    hilos_pasan = [h.get("id") for h in g.get("hilos") or [] if isinstance(h, dict) and h.get("pasa_a") is not None]
    if n and M and n < M:
        if cierre.get("forma") != "puente":
            f.append("SE6 la parte %d de %d cierra con forma «puente»: la pregunta que abre la parte %d (%s), sin anunciarla"
                     % (n, M, n + 1, ((ser.get("siguiente") or {}).get("titulo") or "")))
        else:
            pu = ser.get("puente") or ((ser.get("siguiente") or {}).get("pregunta")) or ""
            if pu and not (raices(VD.final_de(cierre)) & raices(pu + " " + ((ser.get("siguiente") or {}).get("pregunta") or ""))):
                f.append("SE6 la frase final («%s») no deja la pregunta del puente («%s»)" % (VD.final_de(cierre)[:60], pu[:60]))
    elif n and M and n == M:
        if cierre.get("forma") == "puente":
            f.append("SE6 la última parte no cierra con puente: paga (legado o consecuencia)")
        if hilos_pasan:
            f.append("SE6 la última parte no pasa hilos (%s): se pagan o se declaran sin respuesta" % ", ".join(hilos_pasan))
    f += revisar_invitacion(inv, n, M, ser)
    if VD.serie_temario(st):   # SE21 (2026-12-06): el temario de la serie en la parte 1, tras la promesa
        fT, aT = revisar_temario(escenas, partes_de(st), n, M, (TEMARIO_ESCENA_MESA,))
        f += fT
        for x in aT:
            print("AVISO", x)
    elif temario_de(escenas):
        f.append("SE21 el temario de la serie (`temario_serie`) va solo en las series desde el %s" % VD.SERIE_TEMARIO_DESDE)
    est = sum(VD.segundos_voz(t) for t in voces) + VD.COLA * (len(escenas) + 1)
    dur_r = rango_parte(st, bool(n and M and n == M))   # SE14: el resumen de la última parte se suma al límite
    if est < PISO_S:
        f.append("SE7 la parte dura ≈ %.0f s estimados: menos de %d s no cuenta para Creator Rewards; van %d–%d" % (est, PISO_S, *dur_r))
    elif est < dur_r[0]:
        print("AVISO SE7 la parte dura ≈ %.0f s estimados (van %d–%d)" % (est, *dur_r))
    elif est > dur_r[1]:
        f.append("SE7 la parte dura ≈ %.0f s estimados (van %d–%d): recorta" % (est, *dur_r))
    if ser.get("modo") == "caso" and ser.get("hechos"):   # SE12 densidad: la parte cuenta lo que se le repartió
        citados = {h for e in escenas for h in (e.get("hechos") or []) + (e.get("cifras") or [])} | \
                  {x for e in escenas for x in (e.get("cita"), (e.get("cifra") or {}).get("id")) if x}
        rep_ids = ser["hechos"]
        hechos_rep = [i for i in rep_ids if "-h" in i]
        dens = sum(1 for i in hechos_rep if i in citados) / max(1, len(hechos_rep))
        if dens < DENSIDAD_MIN:
            f.append("SE12 la parte cita %.0f %% de sus hechos repartidos (van ≥ %.0f %%): faltan %s"
                     % (100 * dens, 100 * DENSIDAD_MIN, ", ".join(i for i in hechos_rep if i not in citados)[:200]))
        for i in ser.get("obligatorio") or []:
            if i not in citados:
                f.append("SE12 la parte no cuenta «%s» (obligatorio en su reparto)" % i)
        adelanta = [i for i in ser.get("reservar") or [] if i in citados]
        if adelanta:
            f.append("SE12 la parte usa %s, que se reparte a una parte siguiente (no la adelantes)" % ", ".join(adelanta))
    # SE18: la última parte responde la pregunta de la serie entera, y dice en qué escena
    if ser.get("promesa") and n and n == M:
        rs = g.get("responde_serie")
        if not isinstance(rs, int) or isinstance(rs, bool) or not 2 <= rs <= len(g.get("escenas") or []):
            f.append("SE18 la última parte responde la pregunta de la serie («%s»): guion.responde_serie = N, la escena que la "
                     "contesta (ahí vuelve a pantalla, con su check)" % ser["promesa"])
    cap = g.get("caption") or {}
    prefijo = "Serie · Parte %d de %d: " % (n or 0, M or 0)
    for k in ("tiktok", "instagram", "facebook"):
        t = (cap.get(k) or "").strip()
        if not t.startswith(prefijo) or len(t.splitlines()[0]) <= len(prefijo) + 2:
            f.append("SE8 caption.%s abre con «%s<título>»" % (k, prefijo))
        if n and n > 1 and t and not RE_PARTE1_PERFIL.search(t):
            f.append("SE8 caption.%s de la parte %d: una línea que mande al inicio («¿Llegaste por aquí? La Parte 1 está "
                     "fijada en mi perfil»): quien no vio la Parte 1 la busca ahí" % (k, n))
    sh = (cap.get("shorts") or "").splitlines()[0] if cap.get("shorts") else ""
    if not VD.serie_larga(st.get("fecha")) and "(%d/%d)" % (n or 0, M or 0) not in sh:   # desde el 2026-12-05 no van a Shorts
        f.append("SE8 el título de Shorts (1.ª línea de caption.shorts) lleva «(%d/%d)»" % (n or 0, M or 0))
    f += citas_repetidas(g, n, trabajo)
    f19 = fotos_repetidas(g, n, trabajo)
    if str(st.get("fecha") or VD.P6_DESDE) < VD.P6_DESDE:   # una serie empezada antes de la regla: solo aviso
        for x in f19:
            print("AVISO", x)
    else:
        f += f19
    f += revisar_novedad(g, n, trabajo)
    f += revisar_resumen(g, n, M, trabajo)
    f20 = revisar_fuera(g, fuera_serie(trabajo))
    if str(st.get("fecha") or SE20_DESDE) < SE20_DESDE:   # una serie empezada antes del gate (Árbenz, Rosenberg): aviso
        for x in f20:
            print("AVISO", x)
    else:
        f += f20
    return f


# ---------- SE20 (m382, 2026-11-18): lo que el plan deja fuera no vuelve a entrar ----------
# En Rosenberg el plan sacó «los preparativos de su muerte (fosas, testamento)» por decisión del usuario y el crítico
# los volvió a meter en la P4 (escena 8 y su caption); ningún gate lo vio. `serie.fuera` es {id: motivo} o
# {id: {motivo, terminos: [...]}}: el id no va en los hechos, cifras o cita de ninguna escena, y sus términos no se dicen
# en la voz ni se leen en la pantalla ni en los captions. Un id que sale por DUPLICADO («duplica vid-h01», «mismo hecho, se
# cuenta con ese id») no es contenido fuera: el guionista puede citarlo como segunda fuente junto al que va (Árbenz: 140).
SE20_DESDE = "2026-11-20"
DUPLICADO = re.compile(r"^\s*duplic|mismo hecho|versi[oó]n en ingl[eé]s de", re.I)


def fuera_serie(trabajo):
    """serie.fuera del encuadre de la serie (el TRABAJO base, padre de la parte) → {id: [términos]} sin los duplicados
    (salvo que declaren términos); {} sin serie."""
    if not trabajo:
        return {}
    r = os.path.join(os.path.dirname(os.path.abspath(trabajo)), "encuadre.json")
    try:
        fu = (leer(r).get("serie") or {}).get("fuera") or {} if os.path.exists(r) else {}
    except (OSError, ValueError):
        return {}
    if not isinstance(fu, dict):
        return {}
    out = {}
    for i, v in fu.items():
        mot = (v.get("motivo") if isinstance(v, dict) else v) or ""
        ter = [t for t in (v.get("terminos") or []) if isinstance(t, str) and t.strip()] if isinstance(v, dict) else []
        if ter or not DUPLICADO.search(str(mot)):
            out[i] = ter
    return out


def _textos_visibles(g):
    """[(dónde, texto)] de la voz, la pantalla y los captions de un guion (SE20)."""
    out = []
    for i, e in enumerate(g.get("escenas") or [], 1):
        cf = e.get("cifra") if isinstance(e.get("cifra"), dict) else {}
        for k, v in (("voz", e.get("texto")), ("pantalla", e.get("pantalla")), ("titular", e.get("titular")),
                     ("golpe", e.get("golpe")), ("termino", e.get("termino")), ("cifra", cf.get("texto"))):
            if isinstance(v, str) and v.strip():
                out.append(("escena %d (%s)" % (i, k), VD.sin_pausas(v)))
    c = g.get("cierre") or {}
    for k in ("texto", "final", "invitacion"):
        if isinstance(c.get(k), str) and c[k].strip():
            out.append(("cierre (%s)" % k, VD.sin_pausas(c[k])))
    caps = g.get("caption") if isinstance(g.get("caption"), dict) else {}
    out += [("caption.%s" % k, v) for k, v in caps.items() if isinstance(v, str)]
    return out


def revisar_fuera(g, fuera):
    """SE20 → fallas."""
    if not fuera:
        return []
    f = []
    for i, e in enumerate(g.get("escenas") or [], 1):
        dentro = sorted(ids_de_escena(e) & set(fuera))
        if dentro:
            f.append("SE20 escena %d usa %s, que el plan deja fuera de la serie (serie.fuera): quítalo o cámbialo por lo que "
                     "sí va en esta parte" % (i, ", ".join(dentro)))
    textos = _textos_visibles(g)
    for i, terminos in sorted(fuera.items()):
        for t in terminos:
            rx = re.compile(r"\b%s(?:e?s)?\b" % re.escape(VD._plano(t)))
            donde = [d for d, txt in textos if rx.search(VD._plano(txt))]
            if donde:
                f.append("SE20 «%s» (de %s, fuera de la serie) vuelve a entrar en %s: quítalo de la voz, la pantalla y el caption"
                         % (t, i, ", ".join(donde[:4]) + (" …" if len(donde) > 4 else "")))
    return f


def hechos_de_partes(trabajo, hasta):
    """{parte: ids de hechos y citas que usa su guion} de las partes 1…hasta−1 con guion (para SE14)."""
    base, out = os.path.dirname(os.path.abspath(trabajo)), {}
    for d in sorted(glob.glob(os.path.join(base, "parte-*"))):
        try:
            k = int(d.rsplit("-", 1)[1])
        except ValueError:
            continue
        gp = os.path.join(d, "guion.json")
        if k >= hasta or not os.path.exists(gp):
            continue
        otra = json.load(open(gp, encoding="utf-8"))
        out[k] = {h for e in otra.get("escenas") or [] for h in (e.get("hechos") or []) + [e.get("cita")] if h}
    return out


def revisar_resumen(g, n, M, trabajo):
    """SE14: la última parte de la serie lleva el resumen de toda la serie (ver RESUMEN_S) → fallas."""
    escenas = g.get("escenas") or []
    res = [(i, e) for i, e in enumerate(escenas, 1) if e.get("resumen_serie")]
    if not (n and M):
        return []
    if n < M:
        return ["SE14 el resumen de la serie va solo en la última parte (escena %d)" % i for i, _ in res]
    if len(res) != 1:
        return ["SE14 la última parte lleva UNA escena `resumen_serie: true` (hay %d): 20–30 s que repasan en orden lo que pasó en "
                "toda la serie, simple y con impacto, antes de la última cita o del cierre" % len(res)]
    i, e = res[0]
    f = []
    if e.get("acto") != 3:
        f.append("SE14 el resumen (escena %d) va en el acto 3" % i)
    s = VD.segundos_voz(VD.sin_pausas(e.get("texto") or ""))
    if not RESUMEN_S[0] <= s <= RESUMEN_S[1]:
        f.append("SE14 el resumen dura ≈ %.0f s de voz (van %d–%d): %s" % (s, *RESUMEN_S, "acórtalo a una oración por momento"
                 if s > RESUMEN_S[1] else "dale los momentos que faltan"))
    previas = hechos_de_partes(trabajo, n) if trabajo else {}
    mios = set(e.get("hechos") or [])
    if previas:
        aqui = {h for x in escenas if x is not e for h in (x.get("hechos") or []) + [x.get("cita")] if h}
        nuevos = sorted(mios - set().union(aqui, *previas.values()))
        if nuevos:
            f.append("SE14 el resumen usa %s, que ninguna parte contó antes: el resumen solo repasa (nada nuevo)" % ", ".join(nuevos))
        cubre = sorted(k for k, ids in previas.items() if mios & ids)
        pide = min(RESUMEN_PARTES_MIN, len(previas))
        if len(cubre) < pide:
            f.append("SE14 el resumen repasa %d parte(s) (%s); van ≥ %d: un hecho (su id en `hechos`) de cada momento de la serie"
                     % (len(cubre), ", ".join(map(str, cubre)) or "ninguna", pide))
        # m153: el id puede estar contado y su cifra nunca dicha («Aerómetro, 5,500 por hora»: la Parte 4 solo dijo 374,000)
        dichos = set().union(*numeros_dichos_partes(trabajo, n).values()) | {
            v for x in escenas if x is not e for v in numeros_voz(VD.sin_pausas(x.get("texto") or ""))}
        nuevos_n = [b for b, v in numeros_voz_pares(VD.sin_pausas(e.get("texto") or "")) if v not in dichos]
        if nuevos_n:
            f.append("SE14 el resumen dice %s, que la voz de ninguna parte dijo antes: el resumen repasa lo que ya se oyó "
                     "(di la cifra que sí se dijo o quítala)" % ", ".join("«%s»" % b for b in nuevos_n))
    return f


# m153 (2026-11-12, tráfico, Parte 6): SE14 coteja los NÚMEROS dichos, no solo los ids. La voz sale en palabras
# (locucion.json); el guion los trae en dígitos. Ambos lados se llevan a su valor con numeros_es (ida y vuelta).
def _valor_palabras(toks):
    """Valor canónico («5500», «1200000») de una racha de palabras de número, o None."""
    import numeros_es as NE
    while toks and toks[-1] in ("y", "punto"):
        toks = toks[:-1]
    if not toks or all(t in ("y", "punto", "mil", "millón", "millones") for t in toks):
        return None
    try:
        v = NE.palabras_a_numero(" ".join(toks))
    except (KeyError, ValueError, IndexError):
        return None
    return v[:-2] if v.endswith(".0") else v


def numeros_palabras(voz):
    """Los valores de las rachas de palabras de número de una voz ya en palabras (locucion.json)."""
    import numeros_es as NE
    ok = set(NE._VAL) | {"mil", "millón", "millones", "punto"}
    decenas = set(NE.DECENAS.values())
    unidades = {w for w, v in NE._VAL.items() if 1 <= v <= 9}
    out, racha = [], []

    def cerrar():
        v = _valor_palabras(racha)
        # «un» y «una» sueltos son artículos: solo cuentan dentro de una racha más larga
        if v and not (len(racha) == 1 and racha[0] in ("un", "una")):
            out.append(v)
        racha.clear()

    def no_sigue(prev, w):
        """Dos palabras de número que no forman uno solo («tres un video», «nueve ocho mil»)."""
        if "punto" in racha or prev not in NE._VAL or w not in NE._VAL:
            return False
        a, b = NE._VAL[prev], NE._VAL[w]
        return (a < 100 and b < 100) or (a >= 100 and b >= 100)
    # la puntuación corta la racha («dos mil nueve, ocho mil…»)
    for w in re.findall(r"[a-záéíóúñü]+|[^\sa-záéíóúñü]", (voz or "").lower()) + [""]:
        if racha and racha[-1] == "y" and w not in unidades:   # «entre dos y tres»: la «y» separa dos números
            racha.pop()
            cerrar()
        if w == "y" and racha and racha[-1] in decenas:          # «treinta y cuatro»: la «y» es del número
            racha.append(w)
        elif w in ok:
            if racha and no_sigue(racha[-1], w):
                cerrar()
            racha.append(w)
        else:
            cerrar()
    return out


def numeros_voz_pares(texto):
    """[(como se escribió, valor)] de las cifras en dígitos de un texto del guion, por la misma conversión de la voz."""
    import numeros_es as NE
    try:
        _, _, pares = NE.convertir(texto or "")
    except ValueError:
        return []
    out = []
    for bruto, pal in pares:
        vs = numeros_palabras(pal)
        if vs:   # la primera racha es la cifra («cuarenta y cinco por ciento»: 45, no el «ciento» de la unidad)
            out.append((bruto, vs[0]))
    return out


def numeros_voz(texto):
    return {v for _, v in numeros_voz_pares(texto)}


def numeros_dichos_partes(trabajo, hasta):
    """{parte: valores dichos en su voz} de las partes 1…hasta−1: de locucion.json (lo que de verdad se grabó) si existe;
    si no, del texto de las escenas y del cierre de su guion."""
    base, out = os.path.dirname(os.path.abspath(trabajo)), {}
    for d in sorted(glob.glob(os.path.join(base, "parte-*"))):
        try:
            k = int(d.rsplit("-", 1)[1])
        except ValueError:
            continue
        if k >= hasta:
            continue
        lp, gp = os.path.join(d, "locucion.json"), os.path.join(d, "guion.json")
        if os.path.exists(lp):
            try:
                L = json.load(open(lp, encoding="utf-8"))
                out[k] = {v for x in L.get("escenas") or [] for v in numeros_palabras(x.get("voz") or x.get("prompt") or "")}
                continue
            except ValueError:
                pass
        if os.path.exists(gp):
            G = json.load(open(gp, encoding="utf-8"))
            out[k] = {v for x in (G.get("escenas") or []) + [G.get("cierre") or {}]
                      for v in numeros_voz(VD.sin_pausas(x.get("texto") or ""))}
    return out


# SE15–SE16 (decisión del usuario, 2026-11-09): cada parte trae casi todo NUEVO. Medido en La Línea (7 partes): 17 hechos
# contados en dos o tres partes, Monzón presentado ×6, la Cicig explicada ×6; pegadas en /youtube-long se oían como
# repeticiones y sueltas restaban tiempo a lo nuevo. Lo que ya contó una parte anterior entra solo como contexto: ≤ 2
# ids en ≤ 2 escenas (el gancho puede ser una de ellas). Quien ya se presentó entero vuelve con un recordatorio de una
# palabra de su presentación («el exsecretario Monzón»); la sigla ya explicada, con ≤ 4 palabras de glosa o ninguna.
CONTEXTO_IDS, CONTEXTO_ESCENAS = 2, 2
GLOSA_CORTA_PALABRAS = 4


def ids_de_escena(e):
    cf = e.get("cifra") if isinstance(e.get("cifra"), dict) else {}
    return {x for x in (e.get("hechos") or []) + (e.get("cifras") or []) + [e.get("cita"), cf.get("id")] if x}


def items_voz(g):
    """La voz de cada escena (y del cierre) como items de youtube.menciones; sin el resumen de SE14."""
    escenas = g.get("escenas") or []
    out = []
    for i, e in enumerate(escenas + [g.get("cierre") or {}], 1):
        if e.get("resumen_serie") or e.get("temario_serie"):   # SE14 / SE21: repasan o anuncian a propósito
            continue
        out.append({"n": i if i <= len(escenas) else "cierre", "texto": VD.sin_pausas(e.get("texto") or ""), "ids": ids_de_escena(e)})
    return out


def guiones_previos(trabajo, n):
    """[(k, guion)] de las partes 1…n−1 que ya tienen guion."""
    base, out = os.path.dirname(os.path.abspath(trabajo)), []
    for d in sorted(glob.glob(os.path.join(base, "parte-*"))):
        try:
            k = int(d.rsplit("-", 1)[1])
        except ValueError:
            continue
        gp = os.path.join(d, "guion.json")
        if k < n and os.path.exists(gp):
            out.append((k, json.load(open(gp, encoding="utf-8"))))
    return sorted(out, key=lambda x: x[0])


def personajes_de(trabajo):
    try:
        enc = leer(os.path.join(trabajo, "encuadre.json"))
    except (OSError, ValueError):
        return []
    return [p for p in enc.get("personajes") or [] if isinstance(p, dict) and (p.get("nombre") or "").strip()]


def ya_contado(trabajo, n):
    """Lo que contaron las partes 1…n−1 con guion: {ids: {id: parte}, presentados: {nombre: parte}, glosas: {sigla: parte}}."""
    import youtube as YT   # noqa: E402  (aquí: youtube no importa serie, pero así no carga si no hace falta)
    pers = personajes_de(trabajo)
    out = {"ids": {}, "presentados": {}, "glosas": {}}
    for k, g in guiones_previos(trabajo, n):
        its = items_voz(g)
        for it in its:
            for i in it["ids"]:
                out["ids"].setdefault(i, k)
        for nom, v in YT.menciones(its, pers).items():
            if any(p for _, _, p in v) and not nom.isupper():
                out["presentados"].setdefault(nom, k)
        for s, _, _, _ in YT.glosas(its):
            out["glosas"].setdefault(s, k)
    return out


def recordatorio(p):
    """«exsecretario Monzón»: la primera palabra con contenido de la presentación + el apellido."""
    w = [x for x in re.findall(r"[\wáéíóúüñÁÉÍÓÚÑ]+", p.get("presentacion") or "") if len(x) >= 4 and VD._plano(x) not in VD.STOP]
    al = [a for a in p.get("alias") or [] if (a or "").strip() and a.split()[0][0].isupper() and len(a.split()) <= 2]
    ap = al[0] if al else ((p.get("nombre") or "").split() or [""])[-1]
    return ("%s %s" % (w[0].lower(), ap)).strip() if w else ap


def palabras_glosa(txt):
    return len(re.findall(r"\w+", txt.split(",", 1)[1] if "," in txt else ""))


def revisar_novedad(g, n, trabajo):
    """SE15 (hechos ya contados) y SE16 (presentaciones y glosas repetidas) contra las partes anteriores → fallas."""
    if not n or n < 2 or not trabajo:
        return []
    Y = ya_contado(trabajo, n)
    if not any(Y.values()):
        return []
    import youtube as YT   # noqa: E402
    its, f = items_voz(g), []
    rep = {it["n"]: sorted(i for i in it["ids"] if i in Y["ids"]) for it in its}
    rep = {k: v for k, v in rep.items() if v}
    todos = sorted({i for v in rep.values() for i in v})
    if len(todos) > CONTEXTO_IDS or len(rep) > CONTEXTO_ESCENAS:
        f.append("SE15 la parte vuelve a contar %d hecho(s) que ya contaron las partes anteriores (%s) en %d escena(s) (%s); van ≤ %d "
                 "en ≤ %d escenas: cada parte trae lo NUEVO. Lo anterior va como contexto en una oración (gancho o escena 2), y "
                 "las demás escenas cuentan los hechos de tu reparto"
                 % (len(todos), ", ".join("%s (P%d)" % (i, Y["ids"][i]) for i in todos), len(rep),
                    ", ".join(str(k) for k in rep), CONTEXTO_IDS, CONTEXTO_ESCENAS))
    pers = {p["nombre"]: p for p in personajes_de(trabajo)}
    for nom, v in YT.menciones(its, list(pers.values())).items():
        k = Y["presentados"].get(nom)
        if nom.isupper():   # una sigla en personajes (la CICIG): la revisa su glosa, abajo
            continue
        esc = [its[i]["n"] for i, _, p in v if p]
        if k and esc:
            f.append("SE16 %s ya se presentó entero en la parte %d: aquí un recordatorio de UNA palabra de su presentación "
                     "(«%s»), no la presentación completa (escena %s)" % (nom, k, recordatorio(pers.get(nom) or {"nombre": nom}),
                                                                         ", ".join(map(str, esc))))
    for s, i, _, txt in YT.glosas(its):
        k = Y["glosas"].get(s)
        if k and palabras_glosa(txt) > GLOSA_CORTA_PALABRAS:
            f.append("SE16 la sigla «%s» ya se explicó en la parte %d: aquí ≤ %d palabras de glosa («la Cicig, de la ONU,») o "
                     "ninguna (escena %s: «%s»)" % (s.upper(), k, GLOSA_CORTA_PALABRAS, its[i]["n"], txt[:70]))
    return f


def lineas_ya_contado(trabajo, n):
    """Para los digestos de una parte 2…M: lo que ya contaron las partes anteriores (SE15–SE16)."""
    if not n or n < 2:
        return []
    Y = ya_contado(trabajo, n)
    if not any(Y.values()):
        return []
    por = {}
    for i, k in Y["ids"].items():
        por.setdefault(k, []).append(i)
    L = ["", "## Ya contado en las partes anteriores (SE15–SE16: esta parte trae lo NUEVO)",
         "- Esos hechos, cifras y citas entran solo como contexto: ≤ %d ids en ≤ %d escenas (el gancho cuenta). El gancho abre "
         "con algo de TU reparto, no con lo que ya se contó." % (CONTEXTO_IDS, CONTEXTO_ESCENAS)]
    L += ["- Parte %d: %s" % (k, ", ".join(sorted(v))) for k, v in sorted(por.items())]
    if Y["presentados"]:
        pers = {p["nombre"]: p for p in personajes_de(trabajo)}
        L += ["- Ya presentados entero (aquí, un recordatorio de una palabra): %s"
              % "; ".join("%s (P%d) → «%s»" % (nm, k, recordatorio(pers.get(nm) or {"nombre": nm})) for nm, k in sorted(Y["presentados"].items()))]
    if Y["glosas"]:
        L += ["- Siglas ya explicadas (aquí, ≤ %d palabras de glosa o ninguna): %s"
              % (GLOSA_CORTA_PALABRAS, ", ".join("%s (P%d)" % (s.upper(), k) for s, k in sorted(Y["glosas"].items())))]
    return L


FRASE_REPETIDA_PALABRAS = 8   # SE13: una frase de la voz de ≥ 8 palabras ya dicha en otra parte


def _frases_largas(g):
    out = set()
    for e in (g.get("escenas") or []) + [g.get("cierre") or {}]:
        if e.get("resumen_serie") or e.get("temario_serie"):   # SE14 / SE21: el resumen repasa y el temario nombra lo que viene
            continue
        for fr in re.split(r"(?<=[.:?!;])\s+", VD.sin_pausas(e.get("texto") or "")):
            w = re.sub(r"[^\wáéíóúüñ ]", "", fr.lower()).split()
            if len(w) >= FRASE_REPETIDA_PALABRAS:
                out.add(" ".join(w))
    return out


FOTO_PARTES_MAX = 2   # SE19: una misma foto en a lo más 2 partes de la serie


def fotos_plano(d, g, protagonista):
    """m184 (2026-11-14, piloto La Línea P3): las fotos que el plano.json de la parte en `d` pone en sus mesas (golpes con
    `foto`). La del protagonista en la mesa del gancho no cuenta (la misma excepción que en el guion); la mesa de un
    golpe es su `escena` o, sin ella, la primera escena de la mesa."""
    try:
        P = json.load(open(os.path.join(d, "plano.json"), encoding="utf-8"))
    except (OSError, ValueError):
        return set()
    escenas = g.get("escenas") or []
    gancho = {"e%d" % i for i, e in enumerate(escenas, 1) if e.get("tipo") == "gancho"}
    out = set()
    for m in P.get("mesas") or []:
        if not isinstance(m, dict):
            continue
        primera = ((m.get("escenas") or [None])[0])
        for gp in m.get("golpes") or []:
            x = gp.get("foto") if isinstance(gp, dict) else None
            if not isinstance(x, str) or not x:
                continue
            x = os.path.splitext(os.path.basename(x))[0]   # «fotos/jui-f01.jpg» y «jui-f01» son la misma foto
            if (gp.get("escena") or primera) in gancho and protagonista(x):
                continue
            out.add(x)
    return out


def fotos_repetidas(g, n, trabajo):
    """SE19 (2026-11-10): en Bancafé la misma foto del edificio de la SIB salió 7 veces en las 5 partes. Una foto que ya
    salió en FOTO_PARTES_MAX partes anteriores no vuelve: el investigador bajó más (el digesto las lista) o se pide otra."""
    if not n or not trabajo:
        return []
    base, usos = os.path.dirname(os.path.abspath(trabajo)), {}

    # excepción (decisión del usuario, 2026-11-17, caso Rosenberg): H12 pide la foto del protagonista en el gancho de
    # CADA parte; si es la única que existe, SE19 la vetaría desde la parte 3. En el gancho no cuenta; en el cuerpo, sí
    def protagonista(fid):
        try:
            return json.load(open(os.path.join(base, "fotos", fid + ".json"), encoding="utf-8")).get("muestra") == "protagonista"
        except (OSError, ValueError):
            return False

    def fotos_escena(e):
        xs = [e.get("foto"), (e.get("visual_datos") or {}).get("foto")] + list(e.get("dividida") or []) \
            + [e.get("antes"), e.get("ahora")] + [p.get("foto") for p in e.get("piezas") or [] if isinstance(p, dict)]
        return {x for x in xs if x and not (e.get("tipo") == "gancho" and protagonista(x))}
    # también la foto del gancho (visual_datos.foto): sin ella, la de las ruinas de la capital salió en 3 partes del terremoto
    fotos_de = lambda gg: {x for e in gg.get("escenas") or [] for x in fotos_escena(e)}
    for d in sorted(glob.glob(os.path.join(base, "parte-*"))):
        try:
            k = int(d.rsplit("-", 1)[1])
        except ValueError:
            continue
        gp = os.path.join(d, "guion.json")
        if k >= n or not os.path.exists(gp):
            continue
        g_k = json.load(open(gp, encoding="utf-8"))
        # m184: las fotos que puso el plano de una parte ya producida también cuentan (en la mesa se ven igual)
        for x in fotos_de(g_k) | fotos_plano(d, g_k, protagonista):
            usos.setdefault(x, []).append(k)
    return ["SE19 la foto %s ya salió en las partes %s: una foto va en ≤ %d partes de la serie (usa otra de las bajadas)"
            % (x, ", ".join(map(str, usos[x])), FOTO_PARTES_MAX) for x in sorted(fotos_de(g)) if len(usos.get(x, [])) >= FOTO_PARTES_MAX]


def citas_repetidas(g, n, trabajo):
    """SE13 (decisión del usuario, 2026-11-06): una cita (su id) o una frase larga de la voz que ya salió en otra parte
    de la serie no se repite: quien ve las dos la oye dos veces. Compara contra las partes ANTERIORES con guion."""
    if not n or not trabajo:
        return []
    base, f = os.path.dirname(os.path.abspath(trabajo)), []
    mias_c = {e.get("cita") for e in g.get("escenas") or [] if e.get("tipo") == "cita" and e.get("cita")}
    mias_f = _frases_largas(g)
    for d in sorted(glob.glob(os.path.join(base, "parte-*"))):
        try:
            k = int(d.rsplit("-", 1)[1])
        except ValueError:
            continue
        gp = os.path.join(d, "guion.json")
        if k >= n or not os.path.exists(gp):   # contra las partes anteriores: la que llega después cambia
            continue
        otra = json.load(open(gp, encoding="utf-8"))
        for c in sorted(mias_c & {e.get("cita") for e in otra.get("escenas") or [] if e.get("tipo") == "cita"}):
            f.append("SE13 la cita %s ya sale en la parte %d: usa otra frase o cuéntalo en la voz sin citarla" % (c, k))
        for fr in sorted(mias_f & _frases_largas(otra)):
            f.append("SE13 la voz repite una frase de la parte %d («%s…»): dila distinto o quítala" % (k, fr[:60]))
        f += finales_parecidas(g, otra, k)
    return f


PROMESA_SERIE_PALABRAS = 12   # SE1: la pregunta de la serie entera
FINAL_PARECIDA_PALABRAS = 2      # m131: dos frases finales con ≥ 2 raíces de contenido en común…
FINAL_PARECIDA_PROPORCION = 0.5  # …que son al menos la mitad de las de la frase más corta se parecen


def finales_parecidas(g, otra, k):
    """SE13 (m131, 2026-11-09): la frase final de una parte no se parece a la de otra («¿dónde tenía el dinero de sus
    ahorrantes?» / «¿qué pasaría con el dinero de sus ahorrantes?»): quien ve la serie de corrido oye el mismo remate."""
    mia, suya = (g.get("cierre") or {}).get("final"), (otra.get("cierre") or {}).get("final")
    if not mia or not suya:
        return []
    a, b = raices(mia), raices(suya)
    comun = a & b
    if len(comun) < FINAL_PARECIDA_PALABRAS or len(comun) < FINAL_PARECIDA_PROPORCION * min(len(a), len(b)):
        return []
    return ["SE13 la frase final se parece a la de la parte %d («%s»; %d palabras en común: %s): remata con otra imagen"
            % (k, suya[:70], len(comun), ", ".join(sorted(comun)))]


def revisar_invitacion(inv, n, M, ser):
    """SE9: la invitación a la parte siguiente (cierre.invitacion) → fallas."""
    if not (n and M):
        return []
    if n >= M:
        return ["SE9 la última parte no invita a otra parte (cierre.invitacion va solo en las partes 1…M−1)"] if inv else []
    sig = ser.get("siguiente") or {}
    if not inv:
        return ["SE9 falta cierre.invitacion: tras la frase final, una oración que pida seguir la cuenta para la parte %d y "
                "diga qué cuenta («Sígueme: en la %s parte, %s…»)" % (n + 1, ORDINAL.get(n + 1, ""), (sig.get("titulo") or "").lower())]
    f = []
    plano = VD.sin_pausas(inv)
    if not RE_SIGUEME.search(plano):
        f.append("SE9 la invitación («%s») pide seguir la cuenta: «Sígueme…»" % inv[:60])
    nombra = re.search(r"\b%s\s+parte\b|\bparte\s+%s\b" % (ORDINAL.get(n + 1, "@"), CARDINAL.get(n + 1, "@")), plano, re.I)
    if not nombra:
        f.append("SE9 la invitación nombra la parte siguiente en palabras: «la %s parte» (o «la parte %s»)"
                 % (ORDINAL.get(n + 1, ""), CARDINAL.get(n + 1, "")))
    if re.search(r"\d", plano):
        f.append("SE9 la invitación no lleva cifras (ni el número de la parte en dígitos ni un dato de la parte siguiente)")
    if len(plano.split()) > INVITACION_PALABRAS:
        f.append("SE9 la invitación tiene %d palabras (≤ %d): una sola oración corta" % (len(plano.split()), INVITACION_PALABRAS))
    if not (raices(plano) & raices("%s %s %s" % (sig.get("titulo") or "", sig.get("pregunta") or "", ser.get("puente") or ""))):
        f.append("SE9 la invitación no dice qué cuenta la parte %d («%s»: %s): nombra su tema" % (n + 1, sig.get("titulo") or "", sig.get("pregunta") or ""))
    m = VD.CEBO.search(plano)
    if m:
        f.append("SE9 «%s» es cebo de interacción: la invitación solo pide seguir la cuenta" % m.group())
    return f


# ---------- SE21 / S3D8 (decisión del usuario, 2026-12-06): el temario de la serie en la parte 1 ----------
# Tras la intro que engancha, la parte 1 dice qué cuenta cada parte y sigue: UNA escena `temario_serie: true` (en la mesa,
# la 3: P5–P6 dejan la escena 2 a la promesa; en 3D, la 2 o la 3) de ≤ TEMARIO_PALABRAS palabras y ≤ 9 s de voz (falla a los
# 11), que dice cuántas partes son («tres partes»), lo de hoy («Hoy, …», nunca «en la primera parte»: SE4) y cada parte
# siguiente con su ordinal en palabras («en la segunda, …») y una raíz de su título o su pregunta. Sin cifras ni años: cada
# parte solo ve los hechos de su periodo (H4, V2) y el temario no adelanta nada. En pantalla, la lista de las partes con la de
# hoy encendida (la pone el script). Queda fuera de SE13 y SE15 (nombra lo que viene a propósito) y /youtube-long la quita.
TEMARIO_PALABRAS = 28
TEMARIO_S = (9.0, 11.0)   # aviso, falla (segundos de voz estimados; también con la voz real)
TEMARIO_NO_NUMERO = {"un", "uno", "una", "primero"}   # artículos y el «primero» de una enumeración: no son una cifra
TEMARIO_ESCENA_MESA = 3   # en la mesa la escena 2 es de la promesa (P5: ≤ 12 s; P6: la abre y empieza antes del segundo 10)


def partes_de(st):
    """[{n, titulo, pregunta}] de todas las partes de la serie de un TRABAJO (video.json → serie.partes, o el serie.json)."""
    ser = VD.serie_de(st)
    if ser.get("partes"):
        return ser["partes"]
    r = ruta_serie(ser.get("slug")) if ser.get("slug") else None
    S = leer(r) if r and os.path.exists(r) else {}
    return [{"n": p.get("n"), "titulo": p.get("titulo"), "pregunta": p.get("pregunta")} for p in S.get("partes") or []]


def temario_de(escenas):
    """[(número de escena, escena)] con `temario_serie`."""
    return [(i, e) for i, e in enumerate(escenas or [], 1) if isinstance(e, dict) and e.get("temario_serie")]


def tramos_temario(texto, M):
    """{k: lo que dice el temario de la parte k}: la parte 1 es lo de antes del primer ordinal; la k ≥ 2, desde su ordinal
    («segunda») hasta el siguiente. Sin el ordinal, la k no está."""
    t = VD.sin_pausas(texto or "")
    pos = {}
    for k in range(2, M + 1):
        m = re.search(r"\b%s\b" % ORDINAL.get(k, "@"), t, re.I)
        if m:
            pos[k] = m.start()
    cortes = sorted(pos.values())
    out = {1: t[:cortes[0]] if cortes else t}
    for k, p in pos.items():
        sig = [c for c in cortes if c > p]
        out[k] = t[p:sig[0] if sig else len(t)]
    return out


def revisar_temario(escenas, partes, n, M, posiciones, gate="SE21", seg_real=None):
    """SE21 (/serie) y S3D8 (serie 3D): el temario de la parte 1 → (fallas, avisos). `partes`: [{n, titulo, pregunta|tema}];
    `posiciones`: los números de escena donde puede ir; `seg_real`: los segundos de su voz grabada, si ya la hay."""
    T = temario_de(escenas)
    if not (n and M):
        return [], []
    if n > 1:
        return (["%s el temario va solo en la parte 1 (escena %s): esta parte abre con su sello, que dice qué parte es"
                 % (gate, ", ".join(str(i) for i, _ in T))] if T else []), []
    if len(T) != 1:
        return ["%s la parte 1 lleva UNA escena `temario_serie: true` (hay %d), la escena %s: tras la intro, la voz dice qué cuenta "
                "cada parte («Son %s partes. Hoy, …; en la %s, …») y sigue la historia; la lista de las partes la pone el script"
                % (gate, len(T), " o ".join(str(p) for p in posiciones), CARDINAL.get(M, M), ORDINAL.get(2, ""))], []
    i, e = T[0]
    f, av = [], []
    if i not in posiciones:
        f.append("%s el temario va en la escena %s (hoy, en la %d): justo después de la intro"
                 % (gate, " o ".join(str(p) for p in posiciones), i))
    t = VD.sin_pausas(e.get("texto") or "")
    w = VD.palabras(t)
    if w > TEMARIO_PALABRAS:
        f.append("%s el temario tiene %d palabras (≤ %d): una línea por parte" % (gate, w, TEMARIO_PALABRAS))
    s = seg_real if seg_real is not None else VD.segundos_voz(t)
    if s > TEMARIO_S[1]:
        f.append("%s el temario dura ≈ %.1f s de voz (≤ %.0f; falla a los %.0f): acórtalo" % (gate, s, TEMARIO_S[0], TEMARIO_S[1]))
    elif s > TEMARIO_S[0]:
        av.append("%s el temario dura ≈ %.1f s de voz (≤ %.0f)" % (gate, s, TEMARIO_S[0]))
    if not re.search(r"\b%s\s+partes\b" % CARDINAL.get(M, "@"), t, re.I):
        f.append("%s el temario dice cuántas partes son, en palabras: «%s partes»" % (gate, CARDINAL.get(M, M)))
    sin_m = re.sub(r"\b%s\s+partes\b" % CARDINAL.get(M, "@"), " ", t, flags=re.I)
    nums = [x for x in VD.tokens_escucha(sin_m) if VD.es_numeral(x) and x not in TEMARIO_NO_NUMERO]
    if nums:
        f.append("%s el temario no lleva cifras ni años («%s»): cada parte solo tiene los datos de su periodo y el temario no "
                 "adelanta nada" % (gate, " ".join(nums[:4])))
    for rx, motivo in ((NO_SOLA, "la parte de hoy se dice «hoy» o «esta», no «en la primera parte»"),
                       (VD.META_PROMESA, "el temario dice de qué trata cada parte, sin anunciar el video"),
                       (VD.CEBO, "sin cebo de interacción")):
        m = rx.search(t)
        if m:
            f.append("%s «%s» en el temario: %s" % (gate, m.group(), motivo))
    por_n = {int(p.get("n")): p for p in partes or [] if p.get("n")}
    tramos = tramos_temario(t, M)
    for k in range(1, M + 1):
        p = por_n.get(k) or {}
        ref = " ".join(str(p.get(c) or "") for c in ("titulo", "pregunta", "tema"))
        if k > 1 and k not in tramos:
            f.append("%s el temario nombra la parte %d con su ordinal en palabras: «en la %s, …»" % (gate, k, ORDINAL.get(k, "")))
        elif ref.strip() and not (raices(tramos.get(k, "")) & raices(ref)):
            f.append("%s el temario no dice qué cuenta la parte %d («%s»): nombra su tema con una palabra de su título o su "
                     "pregunta" % (gate, k, (p.get("titulo") or "")[:60]))
    if not por_n:
        av.append("%s no encuentro los títulos de las partes (serie.partes o serie.json): no puedo cotejar qué dice de cada una" % gate)
    return f, av


# ---------- digesto, estado, entregar ----------
def cmd_digesto(a):
    ruta, S = cargar_serie(a.serie)
    enc_r = os.path.join(RAIZ, S["trabajo"], "encuadre.json")
    enc = leer(enc_r) if os.path.exists(enc_r) else {}
    planes = {p.get("n"): p for p in (enc.get("serie") or {}).get("partes") or []}
    print("# Plan de la serie «%s» (versión %s, motor /%s, %d partes, paleta %s)" % (S["tema"], S.get("version"), S["motor"], len(S["partes"]), S["paleta"]))
    for p in S["partes"]:
        pl = planes.get(p["n"]) or {}
        print("\n## Parte %d · %s" % (p["n"], p["titulo"]))
        print("- Pregunta: %s" % p["pregunta"])
        print("- %s" % ("Periodo: %s–%s" % ((p.get("periodo") or {}).get("desde"), (p.get("periodo") or {}).get("hasta")) if p.get("periodo") else "Mecanismo: %s" % p.get("mecanismo")))
        for k in ("detonante", "punto_medio", "climax", "resolucion"):
            if ((pl.get("espina") or {}).get(k) or {}).get("frase"):
                print("- %s: %s" % (k, pl["espina"][k]["frase"]))
        print("- Revela: %s" % "; ".join(p.get("revelaciones") or []))
        print("- Puente: %s" % (p.get("puente") or "— (última parte)"))
    return 0


def cmd_estado(a):
    ruta, S = cargar_serie(a.serie)
    print("serie «%s» · v%s · %s · plan %s" % (S["tema"], S.get("version"), S.get("estado"), "aprobado" if S.get("plan_aprobado") else "por aprobar"))
    if S.get("promesa"):
        print("  promesa de la serie: %s" % S["promesa"])
    for p in S["partes"]:
        # de un vistazo: duración, créditos, música y el veredicto de la última crítica de cada parte
        extra, t = [], os.path.join(RAIZ, p["trabajo"]) if p.get("trabajo") else None
        if t and os.path.isdir(t):
            v = os.path.join(t, "salida", "video.mp4")
            if os.path.exists(v):
                extra.append("%.0f s" % VD.ffprobe_dur(v))
            cr = os.path.join(t, "audio", "creditos.json")
            if os.path.exists(cr):
                extra.append("%s créditos" % leer(cr).get("total"))
            vj = os.path.join(t, "video.json")
            if os.path.exists(vj):
                extra.append("música %s" % leer(vj).get("musica"))
            cj = os.path.join(t, "critica.json")
            if os.path.exists(cj):
                c = leer(cj)
                bloq = sum(1 for x in c.get("faltas") or [] if isinstance(x, dict) and x.get("gravedad") == "bloquea")
                extra.append("crítica: %s%s" % (c.get("veredicto"), " (%d que bloquean)" % bloq if bloq else ""))
        print("  %d/%d %-28s %-10s %s%s%s" % (p["n"], len(S["partes"]), p["titulo"][:28], p.get("estado") or "plan",
                                             p.get("trabajo") or "", " · publicar: sí" if publicable(S, p) else "",
                                             " · " + " · ".join(extra) if extra else ""))
    return 0


def marcar_guion(trabajo):
    """Tras un guion aprobado (el crítico dio «pasa»), la parte pasa a «guion»: habilita publicar la anterior."""
    try:
        ruta, S = cargar_serie(trabajo)
    except SystemExit:
        return
    n = VD.serie_de(VD.estado(trabajo)).get("parte")
    for p in S["partes"]:
        if p["n"] == n and p.get("estado") in (None, "plan", "lista"):
            p["estado"] = "guion"
            guardar_serie(ruta, S)


def cmd_entregar_parte(a):
    trabajo = os.path.abspath(a.trabajo)
    st = VD.estado(trabajo)
    ser = VD.serie_de(st)
    if not ser.get("parte"):
        return falla("%s no es una parte de una serie (serie.py parte)" % rel(trabajo))
    ruta, S = cargar_serie(trabajo)
    destino = os.path.abspath(a.salida or os.path.join(RAIZ, S["carpeta"], "parte-%d" % ser["parte"]))
    Mm = motor_mod(S["motor"])
    rc = Mm.cmd_entregar(argparse.Namespace(trabajo=trabajo, salida=destino))
    if rc:
        return rc
    g = leer(os.path.join(destino, "guion.json")) if os.path.exists(os.path.join(destino, "guion.json")) else {}
    p = next(x for x in S["partes"] if x["n"] == ser["parte"])
    p.update(estado="entregada", ruta=rel(destino), duracion_s=g.get("duracion_s"))
    S["estado"] = "completa" if all(x.get("estado") == "entregada" for x in S["partes"]) else "en_produccion"
    guardar_serie(ruta, S)
    print("parte %d de %d entregada → %s · %s" % (ser["parte"], ser["de"], rel(destino), "se puede publicar" if publicable(S, p)
                                                 else "NO se publica todavía: espera el guion aprobado de la parte %d" % (ser["parte"] + 1)))
    return 0


# ---------- SE17: la serie completa antes de la voz (decisión del usuario, 2026-11-09) ----------
# «Siempre revisar el guion completo antes de generar todas las partes: solo así hay coherencia y no se repiten hechos.»
# Las partes se escriben y se aprueban UNA POR UNA (cada una ve las anteriores: SE15, SE16, SE13), pero ninguna parte
# nueva se graba con voz hasta que TODAS tienen guion y la serie completa pasa esta revisión: la narración entera en orden
# (serie_completa.md, para el oyente y el crítico en «modo serie completa») y los cruces entre todas las partes.
def guiones_serie(S):
    out = []
    for p in S["partes"]:
        t = os.path.join(RAIZ, p.get("trabajo") or "", "guion.json") if p.get("trabajo") else None
        out.append((p, leer(t) if t and os.path.exists(t) else None))
    return out


def huella_guiones(S):
    import hashlib
    h = hashlib.sha1()
    for p, g in guiones_serie(S):
        h.update(json.dumps([(e.get("texto"), e.get("foto")) for e in (g or {}).get("escenas") or []] + [((g or {}).get("cierre") or {}).get("texto")],
                            ensure_ascii=False, sort_keys=True).encode())
    return h.hexdigest()[:12]


def revisar_completa(S):
    """SE17 → (fallas, markdown de la serie entera)."""
    f, md = [], ["# Serie completa · %s" % S["tema"], ""]
    gs = guiones_serie(S)
    faltan = [p["n"] for p, g in gs if not g]
    if faltan:
        f.append("SE17 faltan los guiones de las partes %s: escribe y aprueba TODAS antes de grabar la voz de las que faltan"
                 % ", ".join(map(str, faltan)))
    for p, g in gs:
        if not g:
            continue
        trabajo = os.path.join(RAIZ, p["trabajo"])
        md += ["## Parte %d · %s" % (p["n"], p["titulo"]), ""]
        for i, e in enumerate(g.get("escenas") or [], 1):
            cf = e.get("cifra") if isinstance(e.get("cifra"), dict) else {}
            pant = " · ".join(x for x in (e.get("pantalla"), e.get("titular"), e.get("termino"), e.get("titulo"), e.get("golpe"),
                                          cf.get("texto")) if isinstance(x, str) and x.strip())
            md.append("%d. [%s] %s%s" % (i, e.get("tipo"), VD.sin_pausas(e.get("texto") or ""), ("  ⟦pantalla: %s⟧" % pant) if pant else ""))
        c = g.get("cierre") or {}
        md += ["cierre. %s" % VD.sin_pausas(c.get("texto") or ""), ""]
        if p["n"] >= 2:   # cada parte contra TODAS las anteriores (con las que llegaron después, el par se cubre igual)
            f += ["P%d · %s" % (p["n"], x) for x in revisar_novedad(g, p["n"], trabajo) + citas_repetidas(g, p["n"], trabajo)]
        f += ["P%d · %s" % (p["n"], x) for x in revisar_fuera(g, fuera_serie(trabajo)) + huecos_parte(g, trabajo)]
    # la cadena real de puentes: la pregunta con que cierra la parte N la abre la N+1 (gancho o escena 2)
    for (p, g), (q, h) in zip(gs, gs[1:]):
        if not (g and h):
            continue
        fin = " ".join(x for x in ((g.get("cierre") or {}).get("final"), (g.get("cierre") or {}).get("invitacion")) if x)
        abre = " ".join(VD.sin_pausas(e.get("texto") or "") for e in (h.get("escenas") or [])[:2])
        if raices(fin) and not (raices(fin) & raices(abre)):
            f.append("SE17 el puente de la parte %d (su frase final y su invitación: «%s») no lo abre la parte %d en el gancho "
                     "ni en la escena 2: que la %d empiece contestando eso" % (p["n"], fin[:90], q["n"], q["n"]))
    return f, md


def huecos_parte(g, trabajo):
    """m429: H36 (historia.huecos_tablero) de una parte que dibuja la mesa, como FALLA aunque el TRABAJO sea anterior al
    gate: un tablero con un hueco > el tope no tiene arreglo en el plano y llegaba al render. Se ve aquí, antes de la voz."""
    try:
        if not VD.es_mesa(VD.estado(trabajo)):
            return []
    except (OSError, ValueError, KeyError, SystemExit):
        return []
    import historia as HI  # noqa: E402
    return HI.huecos_tablero(g.get("escenas") or [])


def renombrar_captions(g, n, M, viejo, nuevo):
    """Los captions de la parte: el título viejo en la línea con «Parte N de M» o «(N/M)» pasa al nuevo. → cuántos."""
    k = 0
    caps = g.get("caption") if isinstance(g.get("caption"), dict) else (g.get("captions") or {})
    for plat, txt in list(caps.items()):
        if not isinstance(txt, str):
            continue
        lineas = txt.split("\n")
        for i, ln in enumerate(lineas):
            if viejo in ln and ("Parte %d de %d" % (n, M) in ln or "(%d/%d)" % (n, M) in ln):
                lineas[i] = ln.replace(viejo, nuevo)
                k += 1
        caps[plat] = "\n".join(lineas)
    return k


def cmd_renombrar(a):
    """m134: el título de una parte en el plan, su TRABAJO, el «siguiente» de la anterior y sus captions."""
    ruta, S = cargar_serie(a.serie)
    nuevo = a.titulo.strip()
    if not nuevo or VD.palabras(nuevo) > TITULO_PALABRAS:
        return falla("el título va de 1–%d palabras" % TITULO_PALABRAS)
    p = next((x for x in S.get("partes") or [] if x.get("n") == a.n), None)
    if not p:
        return falla("la serie no tiene parte %d" % a.n)
    viejo, M = p.get("titulo") or "", len(S["partes"])
    if viejo == nuevo:
        print("[serie renombrar] la parte %d ya se llama «%s»" % (a.n, nuevo))
        return 0
    trabajo = os.path.join(RAIZ, S["trabajo"])
    tocados = []
    enc_r = os.path.join(trabajo, "encuadre.json")
    if os.path.exists(enc_r):
        enc = leer(enc_r)
        for x in (enc.get("serie") or {}).get("partes") or []:
            if x.get("n") == a.n:
                x["titulo"] = nuevo
        escribir(enc_r, enc)
        tocados.append(rel(enc_r))
    for k in (a.n, a.n - 1):
        tp = os.path.join(trabajo, "parte-%d" % k)
        for nombre in ("video.json", "encuadre.json"):
            r = os.path.join(tp, nombre)
            if not os.path.exists(r):
                continue
            d = leer(r)
            ser = d.get("serie") if isinstance(d.get("serie"), dict) else None
            if not ser:
                continue
            if k == a.n:
                ser["titulo"] = nuevo
            elif isinstance(ser.get("siguiente"), dict):
                ser["siguiente"]["titulo"] = nuevo
            else:
                continue
            escribir(r, d)
            tocados.append(rel(r))
    guion_r = os.path.join(trabajo, "parte-%d" % a.n, "guion.json")
    if os.path.exists(guion_r):
        g = leer(guion_r)
        if renombrar_captions(g, a.n, M, viejo, nuevo):
            escribir(guion_r, g)
            tocados.append(rel(guion_r) + " (captions)")
    p["titulo"] = nuevo
    guardar_serie(ruta, S, nota="parte %d: «%s» → «%s»" % (a.n, viejo, nuevo))
    tocados.append(rel(ruta))
    for t in tocados:
        print("  ·", t)
    grabadas = [k for k in (a.n, a.n - 1) if os.path.exists(os.path.join(trabajo, "parte-%d" % k, "escenas.json"))]
    print("[serie renombrar] parte %d: «%s» → «%s» · plan v%s" % (a.n, viejo, nuevo, S.get("version")))
    if grabadas:
        print("AVISO: la pantalla ya grabada de la(s) parte(s) %s lleva el título viejo (chip, cierre «Parte N+1 · título»): "
              "rehazla con historia.py producir (la voz no cambia) y vuelve a entregar" % ", ".join(map(str, grabadas)))
    return 0


def completa_con_cambios(S, cambios):
    """m434: SE17 sobre COPIAS de las partes con los arreglos aplicados ({"N": [cambios de historia.py probar]}); el
    TRABAJO no se toca. → (rc, fallas, md); rc 2 si un cambio está mal dado."""
    import tempfile
    import historia as HI  # noqa: E402
    import copy as _copy
    tmp = tempfile.mkdtemp(prefix="serie-completa-")
    try:
        base = os.path.join(RAIZ, S["trabajo"])
        if os.path.exists(os.path.join(base, "encuadre.json")):
            shutil.copy(os.path.join(base, "encuadre.json"), tmp)   # SE20 lee serie.fuera del padre de cada parte
        S2 = _copy.deepcopy(S)
        for p in S2["partes"]:
            if not p.get("trabajo"):
                continue
            src, dst = os.path.join(RAIZ, p["trabajo"]), os.path.join(tmp, "parte-%d" % p["n"])
            os.makedirs(dst)
            for j in glob.glob(os.path.join(src, "*.json")):
                shutil.copy(j, dst)
            p["trabajo"] = dst   # absoluta: os.path.join(RAIZ, …) la deja tal cual
        for k, cs in sorted(cambios.items(), key=lambda x: int(x[0])):
            dst = os.path.join(tmp, "parte-%s" % k)
            gp = os.path.join(dst, "guion.json")
            if not os.path.exists(gp):
                return 2, ["--cambios: la parte %s no tiene guion" % k], []
            g = leer(gp)
            ruta_g = os.path.join(dst, "ganchos.json")
            gan = leer(ruta_g) if os.path.exists(ruta_g) else None
            rc, msg, _ = HI.aplicar_cambios(g, gan, cs, dst)
            if rc:
                return rc, ["--cambios de la parte %s: %s" % (k, msg)], []
            escribir(gp, g)
            if gan is not None:
                escribir(ruta_g, gan)
        f, md = revisar_completa(S2)
        return (1 if f else 0), f, md
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def leer_cambios_serie(texto):
    """--cambios: JSON o archivo con {"N": [cambios]} → {str(N): [cambios]}."""
    t = texto
    if os.path.exists(texto):
        with open(texto, encoding="utf-8") as fh:
            t = fh.read()
    d = json.loads(t)
    if not isinstance(d, dict) or not d or not all(re.fullmatch(r"\d+", str(k)) and isinstance(v, list) for k, v in d.items()):
        raise ValueError('va {"N": [cambios de historia.py probar], …}')
    return {str(k): v for k, v in d.items()}


def cmd_completa(a):
    ruta, S = cargar_serie(a.serie)
    if a.cambios:
        if a.aprobar:
            return falla("--cambios prueba sobre copias: no se aprueba (aplica los arreglos con historia.py aplicar y repite)")
        try:
            cambios = leer_cambios_serie(a.cambios)
        except (OSError, ValueError) as ex:
            print("FALLA --cambios ilegible: %s" % ex)
            return 2
        rc, f, _ = completa_con_cambios(S, cambios)
        for x in f:
            print("FALLA", x)
        print("[serie completa --cambios] %s" % ({0: "con los arreglos pasa SE17 (en copias; aplícalos con historia.py aplicar)",
                                                  2: "cambio mal dado"}.get(rc, "%d falla(s) con los arreglos" % len(f))))
        return rc
    f, md = revisar_completa(S)
    trabajo = os.path.join(RAIZ, S["trabajo"])
    escribir_txt = os.path.join(trabajo, "serie_completa.md")
    with open(escribir_txt, "w", encoding="utf-8") as fh:
        fh.write("\n".join(md) + "\n")
    for x in f:
        print("FALLA", x)
    print("→ %s (la narración de toda la serie en orden: para el oyente y el crítico en «modo serie completa»)" % rel(escribir_txt))
    if a.aprobar:
        if f:
            return falla("SE17 la serie completa no se aprueba con fallas")
        S["guiones_revisados"] = {"fecha": datetime.date.today().isoformat(), "huella": huella_guiones(S)}
        guardar_serie(ruta, S, "serie completa revisada (SE17)")
        print("[serie completa] aprobada · huella %s: ya se pueden grabar las voces que faltan" % S["guiones_revisados"]["huella"])
    else:
        print("[serie completa] %s" % ("ok" if not f else "%d falla(s)" % len(f)))
    return 1 if f else 0


def voz_permitida(trabajo):
    """SE17: una parte nueva no se graba con voz hasta que la serie completa está revisada y sus guiones no cambiaron.
    Una historia suelta (video.json sin `serie`) no busca serie.json: el «no encuentro serie.json» asustaba (m240…m322)."""
    try:
        if not VD.serie_de(VD.estado(trabajo)).get("parte"):
            return None
    except (OSError, ValueError, KeyError, SystemExit):
        return None
    try:
        ruta, S = cargar_serie(trabajo)
    except SystemExit:
        return None
    n = VD.serie_de(VD.estado(trabajo)).get("parte")
    p = next((x for x in S["partes"] if x["n"] == n), None)
    if not p or p.get("estado") == "entregada" or "/_fixture" in rel(trabajo):
        return None
    r = S.get("guiones_revisados") or {}
    if not r:
        return ("SE17 la serie completa no está revisada: escribe y aprueba los guiones de TODAS las partes y corre "
                "python3 scripts/serie.py completa %s --check (y el crítico en «modo serie completa»); luego --aprobar" % rel(ruta))
    if r.get("huella") != huella_guiones(S):
        return ("SE17 un guion cambió después de la revisión de la serie completa: vuelve a correr serie.py completa %s --check --aprobar" % rel(ruta))
    return None


# ---------- M16 ----------
def revisar_serie(S, raiz_rel=None):
    f = []
    for k in ("version", "slug", "tema", "motor", "fecha", "carpeta", "trabajo", "paleta", "musica", "partes"):
        if k not in S:
            f.append("M16 serie.json sin %s" % k)
    if S.get("motor") not in MOTORES:
        f.append("M16 motor %r (historia|explica)" % S.get("motor"))
    ps = S.get("partes") or []
    rango = rango_partes(S.get("modo") == "caso", S.get("fecha"))
    if ps and not rango[0] <= len(ps) <= rango[1]:
        f.append("M16 %d partes (van %d–%d)" % (len(ps), *rango))
    if VD.serie_larga(S.get("fecha")) and S.get("objetivo_s") is not None:
        lo, hi = objetivo_rango(len(ps) or S.get("n_partes") or 3)
        if not (isinstance(S["objetivo_s"], int) and lo <= S["objetivo_s"] <= hi):
            f.append("M16 objetivo_s %r (van %d–%d s por parte con %d partes)" % (S["objetivo_s"], lo, hi, len(ps) or S.get("n_partes") or 3))
    for i, p in enumerate(ps, 1):
        if p.get("n") != i:
            f.append("M16 partes[%d].n = %r" % (i - 1, p.get("n")))
        if p.get("estado", "plan") not in ESTADOS_PARTE:
            f.append("M16 parte %d estado %r" % (i, p.get("estado")))
        if p.get("estado") == "entregada" and not (p.get("ruta") and os.path.isfile(os.path.join(RAIZ, p["ruta"], "guion.json"))):
            f.append("M16 parte %d entregada sin %s/guion.json" % (i, p.get("ruta")))
    return f


def cmd_check(a):
    ruta, S = cargar_serie(a.revisar)
    f = revisar_serie(S)
    for x in f:
        print("FALLA", x)
    print("[M16] %s" % ("ok" if not f else "%d fallas" % len(f)))
    return 1 if f else 0


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], epilog=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--revisar", metavar="SERIE", help="M16: el esquema de serie.json")
    sub = ap.add_subparsers(dest="cmd")
    q = sub.add_parser("preparar")
    q.add_argument("tema")
    q.add_argument("--partes", type=int, default=3, help="2–3 (desde el 2026-12-05; antes 3–5, caso 3–8)")
    q.add_argument("--duracion", type=int, help="el objetivo de cada parte en segundos (por defecto 240; 300 en caso o con 2 "
                   "partes): de ⌈600/partes⌉ a 300, y nunca más de 360 s reales")
    q.add_argument("--caso", action="store_true", help="modo caso: un caso complejo repartido por temas (SE10–SE12), 2–3 partes")
    q.add_argument("--motor", choices=MOTORES, default="historia")
    q.add_argument("--slug")
    q.add_argument("--paleta")
    q.add_argument("--carpeta", help="otra carpeta para la serie (pruebas y maqueta)")
    q.add_argument("--trabajo", help="otro TRABAJO para la investigación (pruebas y maqueta)")
    q.add_argument("--fixture", action="store_true")
    q.add_argument("--realizacion", choices=VD.REALIZACIONES, help="quién dibuja las partes: mesa (por defecto) o propio")
    q = sub.add_parser("plan")
    q.add_argument("trabajo")
    q.add_argument("--check", action="store_true", required=True)
    q.add_argument("--aprobar", action="store_true", help="el usuario aprobó el plan")
    q = sub.add_parser("eje", help="m433: suma un eje a una serie ya planeada (encuadre, consolidar, reparto por parte)")
    q.add_argument("trabajo")
    q.add_argument("eje", help="el prefijo del eje (ids eje-h01…)")
    q.add_argument("--nombre")
    q.add_argument("--pregunta", action="append", help="una pregunta del eje (repetible)")
    q.add_argument("--fuente", action="append", help="una fuente sugerida (repetible)")
    q.add_argument("--periodos", type=int, nargs="*", help="los periodos del encuadre que cubre")
    q.add_argument("--aplicar", action="store_true", help="modo caso: suma el reparto propuesto a partes[].hechos")
    q = sub.add_parser("cobertura")
    q.add_argument("trabajo")
    q.add_argument("--check", action="store_true", required=True)
    q = sub.add_parser("parte")
    q.add_argument("serie")
    q.add_argument("n", type=int)
    sub.add_parser("digesto").add_argument("serie")
    sub.add_parser("estado").add_argument("serie")
    sub.add_parser("guion-aprobado", help="el crítico aprobó el guion de la parte (habilita publicar la anterior)").add_argument("trabajo")
    q = sub.add_parser("completa", help="SE17: la serie entera antes de la voz (todas las partes con guion, cruces, puentes)")
    q.add_argument("serie")
    q.add_argument("--check", action="store_true", required=True)
    q.add_argument("--aprobar", action="store_true", help="0 fallas y el crítico la aprobó: habilita la voz de las partes")
    q.add_argument("--cambios", help='m434: {"N": [cambios de historia.py probar], …} (JSON o archivo): SE17 con los arreglos '
                   'aplicados sobre copias; no toca nada')
    q = sub.add_parser("renombrar", help="m134: el título de una parte en el plan, su TRABAJO, la anterior y los captions")
    q.add_argument("serie")
    q.add_argument("n", type=int)
    q.add_argument("titulo")
    q = sub.add_parser("entregar-parte")
    q.add_argument("trabajo")
    q.add_argument("--salida")
    a = ap.parse_args()
    if a.revisar:
        return cmd_check(a)
    fn = {"preparar": cmd_preparar, "plan": cmd_plan, "eje": cmd_eje, "cobertura": cmd_cobertura, "parte": cmd_parte, "digesto": cmd_digesto,
          "estado": cmd_estado, "entregar-parte": cmd_entregar_parte, "completa": cmd_completa, "renombrar": cmd_renombrar,
          "guion-aprobado": lambda a: marcar_guion(os.path.abspath(a.trabajo)) or 0}.get(a.cmd)
    if not fn:
        ap.print_help()
        return 2
    return fn(a)


if __name__ == "__main__":
    sys.exit(main())
