#!/usr/bin/env python3
"""sonido3d.py — el sonido del MUNDO de /video-3d (m608) y la forma de su música (m609). Lo usa scripts/video3d.py
(`montar`, `efectos`, `guion --check`, `preparar`, `digesto`); no tiene CLI propia salvo `--prueba` (lo que sonaría en
una maqueta, sin mezclar nada).

  camas_de(maqueta)              los tramos de cama de ambiente del video: [{desde, hasta, id, entra, sale, razon, mundo}]
  momentos(maqueta, T)           el evento del gancho, el clímax y el arranque del cierre (segundos) para la música
  envolvente(mom, D)             la expresión de `volume` de ffmpeg: respiro antes del gancho y del clímax, subida en el cierre
  pista_cama(…)                  segs/cama.wav: cada cama en bucle sin clic, a su nivel fijo, fundida con la transición
  avisos_rotacion(st, …)         m609: pista, paleta o primer efecto del gancho que repiten lo de los últimos videos 3D

Todo esto vale solo con `maqueta.oficio` ≥ 2 (los TRABAJOS desde video3d.OFICIO_DESDE): con oficio 1 la mezcla es la de
antes, byte a byte (lo coteja scripts/pruebas/sonido3d.py). Decisiones (referencias/flujo-video3d.md § «Sonido del mundo»):
- la cama por defecto: `mundo.sonido` manda («ninguno» la calla); si no, mientras llueve (llover, infiltrar, recargar,
  saturar) amb-lluvia; el MAPA (escala pais) va sin cama: no es un lugar donde se oiga algo, la música lo lleva sola; de
  noche amb-noche; ciudad amb-ciudad; un esquema CON `hora` (un lugar vivido), por receta (ciudad y carretera →
  amb-ciudad, campo → amb-campo, plaza → amb-pueblo, costa → amb-costa); un esquema sin `hora` suele ser un mecanismo (la
  Tierra en corte) y va sin cama. Río, viento, selva, fábrica y subsuelo solo si el director los pide (`mundo.sonido`).
- nivel fijo 26 LU bajo la voz (ganancia del catálogo, −21 dB sobre un archivo a −23 LUFS), sin ducking; 5 dB más baja en
  el gancho (la voz y el evento del cuadro cero no compiten con nada); fundido cruzado centrado en el corte del tramo con
  la duración de su transición (al menos 0.1 s: un corte seco no hace clic).
- la música: calla 0.7 s antes del clímax y vuelve con su golpe; en el gancho entra 0.7 s después del evento del cuadro
  cero (que suena solo); sube 3 dB desde que empieza la escena del cierre.
Solo stdlib y ffmpeg (vía video.py).
"""
import argparse
import json
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_tramos as TR  # noqa: E402

CATALOGO_SFX = os.path.join(RAIZ, "design", "sfx", "catalogo.json")
CALLA = M3.SFX_CALLA                       # «ninguno»
LLUEVE = ("llover", "infiltrar", "recargar", "saturar")   # eventos durante los cuales el mundo suena a lluvia
CAMA_RECETA = {"ciudad": "amb-ciudad", "carretera": "amb-ciudad", "campo": "amb-campo", "plaza": "amb-pueblo", "costa": "amb-costa"}
CAMA_BAJO_VOZ_LU = 26                      # documental: la ganancia del catálogo (−21 dB a −23 LUFS) deja la cama ahí
CAMA_GANCHO_DB = -5.0                      # la cama en el gancho, además de su nivel
CAMA_FUNDIDO_MIN_S = 0.1                   # un corte seco también funde (sin clic)
CAMA_LLUVIA_FUNDIDO_S = 1.0                # cuando empieza a llover dentro de un tramo
CAMA_ENTRA_S, CAMA_SALE_S = 0.3, 3.0       # al principio y al final del video (la música sale en 4 s)
RESPIRO_S, RESPIRO_RAMPA_S = 0.7, 0.12     # m609: la música calla antes del golpe
SUBIDA_DB, SUBIDA_RAMPA_S = 3.0, 1.0       # m609: la música sube en el cierre
ROTACION_N = 5                             # m609: los últimos videos 3D que se miran
ROTA_PISTA, ROTA_PALETA, ROTA_EFECTO = 2, 3, 2   # aviso desde estas veces en esa ventana (sin contar este)


def leer(p):
    with open(p, encoding="utf-8") as fh:
        return json.load(fh)


def catalogo():
    """{id: entrada} de design/sfx/catalogo.json."""
    return {e["id"]: e for e in leer(CATALOGO_SFX)["efectos"]}


def ids_clase(clase):
    return sorted(i for i, e in catalogo().items() if e.get("clase", "interfaz") == clase)


def cama_de(mu, eventos=()):
    """La cama por defecto de un mundo → (id o None, razón)."""
    mu = mu or {}
    son = mu.get("sonido")
    if son:
        return (None if son == CALLA else son), "mundo.sonido"
    if any((e or {}).get("tipo") in LLUEVE for e in eventos):
        return "amb-lluvia", "llueve"
    esc = mu.get("escala") or "pais"
    if esc == "pais":
        return None, "mapa: la música sola"
    if mu.get("hora") == "noche":
        return "amb-noche", "de noche"
    if esc == "ciudad":
        return "amb-ciudad", "ciudad"
    if not mu.get("hora"):
        # un esquema sin hora suele ser un MECANISMO (la Tierra en corte, una planta por dentro): no tiene por qué sonar a
        # campo; el director le pone `sonido` si es un lugar vivido
        return None, "esquema sin `hora`: un mecanismo, sin cama salvo `sonido`"
    if mu.get("receta") in CAMA_RECETA:
        return CAMA_RECETA[mu["receta"]], "receta %s" % mu["receta"]
    return None, "sin cama por defecto (%s%s)" % (esc, " · " + mu["receta"] if mu.get("receta") else "")


def _tramos(maqueta):
    """[(id, mundo, desde, hasta, fundido de entrada, eventos)] en tiempos del video."""
    D = float(maqueta.get("duracion_s") or 0)
    if not TR.es_tramos(maqueta):
        return [(None, maqueta.get("mundo") or {}, 0.0, D, 0.0, maqueta.get("eventos") or [])]
    out, mundos = [], maqueta.get("mundos") or {}
    for n, tr in enumerate(maqueta["tramos"]):
        mu = tr.get("mundo")
        out.append((tr.get("id"), mundos.get(mu, {}) if isinstance(mu, str) else (mu or {}), float(tr["desde"]), float(tr["hasta"]),
                    TR.fundido(tr) if n else 0.0, tr.get("eventos") or []))
    return out


def camas_de(maqueta):
    """Los tramos de cama del video → [{desde, hasta, id, entra, sale, razon, mundo}]: cada uno con el fundido de entrada y de
    salida (centrado en el corte). Dos tramos seguidos con la misma cama son uno solo (el bucle sigue). Sin oficio ≥ 2: []."""
    if M3.oficio(maqueta) < 2:
        return []
    D = float(maqueta.get("duracion_s") or 0)
    trozos = []   # (desde, hasta, id, razon, mundo, fundido en el borde de entrada)
    for tid, mu, a, b, fun, evs in _tramos(maqueta):
        base, razon = cama_de(mu, ())
        lluvia = sorted(float(e["t"]) for e in evs if e.get("tipo") in LLUEVE and e.get("t") is not None)
        nombre = tid or "mundo"
        if lluvia and not mu.get("sonido"):
            t0 = max(a, lluvia[0])
            if t0 - a > CAMA_LLUVIA_FUNDIDO_S:
                trozos.append([a, t0, base, razon, nombre, fun])
                trozos.append([t0, b, "amb-lluvia", "llueve", nombre, CAMA_LLUVIA_FUNDIDO_S])
            else:
                trozos.append([a, b, "amb-lluvia", "llueve", nombre, fun])
        else:
            trozos.append([a, b, base, razon, nombre, fun])
    out = []
    for i, (a, b, cid, razon, nombre, fun) in enumerate(trozos):
        if out and out[-1]["id"] == cid and abs(out[-1]["hasta"] - a) < 1e-6:
            out[-1]["hasta"] = b
            continue
        out.append({"desde": a, "hasta": b, "id": cid, "razon": razon, "mundo": nombre, "fundido": max(fun, CAMA_FUNDIDO_MIN_S) if i else 0.0})
    camas = []
    for i, c in enumerate(out):
        w_in = c["fundido"] if i else CAMA_ENTRA_S
        w_out = out[i + 1]["fundido"] if i + 1 < len(out) else CAMA_SALE_S
        desde = c["desde"] - (w_in / 2 if i else 0.0)
        hasta = c["hasta"] + (w_out / 2 if i + 1 < len(out) else 0.0)
        camas.append({"desde": round(max(0.0, desde), 3), "hasta": round(min(D, hasta), 3), "id": c["id"], "entra": round(w_in, 3),
                      "sale": round(w_out, 3), "razon": c["razon"], "mundo": c["mundo"]})
    return camas


def momentos(maqueta, T=None):
    """m609 · {gancho, climax, cierre} en segundos (None si no hay): el primer evento que SUENA antes de
    video3d.EVENTO_GANCHO_S; el clímax (entre el 40 % del video y 2 s antes del cierre, el evento con sonido del mundo más
    tardío o, si no hay ninguno, el efecto con más ganancia, el primero si empatan); el arranque de la escena del cierre
    (tiempos.json) o, sin tiempos, el segundo de la frase final."""
    cat = catalogo()
    D = float(maqueta.get("duracion_s") or 0)
    of = M3.oficio(maqueta)
    evs = sorted(((float(e["t"]), M3.sfx_de(e, of)) for _, _, _, _, _, ev in _tramos(maqueta) for e in ev if e.get("t") is not None),
                 key=lambda x: x[0])
    suenan = [(t, s) for t, s in evs if s and s in cat]
    gancho = next((t for t, _ in suenan if t <= 1.0), None)
    C = maqueta.get("capa") or {}
    cierre = None
    if T and T.get("escenas"):
        cierre = float(T["escenas"][-1]["off"])
    elif (C.get("cierre") or {}).get("t") is not None:
        cierre = float(C["cierre"]["t"])
    tope = (cierre if cierre is not None else D) - 2.0
    cand = [(t, s) for t, s in suenan if 0.4 * D <= t < tope]
    mundo = [(t, s) for t, s in cand if cat[s].get("clase") == "evento"]
    climax = None
    if mundo:
        climax = mundo[-1][0]
    elif cand:
        climax = max(cand, key=lambda x: (cat[x[1]].get("ganancia_db", -40), -x[0]))[0]
    return {"gancho": gancho, "climax": climax, "cierre": cierre}


def envolvente(mom, D):
    """La ganancia de la música en el tiempo (expresión de `volume` con eval=frame) o None si no hay nada que hacer."""
    partes = []
    r = RESPIRO_RAMPA_S
    if mom.get("gancho") is not None:
        g = mom["gancho"]
        a, b = (0.0, g + RESPIRO_S) if g < 0.5 else (g - RESPIRO_S, g)
        partes.append("min(1,max(0,(%.3f-t)/%.3f)+max(0,(t-%.3f)/%.3f))" % (a, r, b, r) if a > 0 else "clip((t-%.3f)/%.3f,0,1)" % (b, r))
    if mom.get("climax") is not None:
        c = mom["climax"]
        partes.append("min(1,max(0,(%.3f-t)/%.3f)+max(0,(t-%.3f)/%.3f))" % (c - RESPIRO_S, r, c, r))
    if mom.get("cierre") is not None and mom["cierre"] < D:
        partes.append("(1+%.4f*clip((t-%.3f)/%.3f,0,1))" % (10 ** (SUBIDA_DB / 20) - 1, mom["cierre"], SUBIDA_RAMPA_S))
    return "*".join(partes) or None


def pista_cama(camas, D, gancho_fin, segs, ff):
    """segs/cama.wav con las camas del video (o None si no hay ninguna): cada una en bucle exacto (`-stream_loop`: el
    archivo ya cierra su costura, K2), a la ganancia del catálogo, fundida con su transición y en su segundo; en el gancho,
    CAMA_GANCHO_DB más baja. `ff` es video.ff."""
    cat = catalogo()
    suenan = [c for c in camas if c["id"]]
    if not suenan:
        return None
    entradas, fc = [], ""
    for j, c in enumerate(suenan):
        dur = max(0.05, c["hasta"] - c["desde"])
        entradas += ["-stream_loop", "-1", "-i", os.path.join(RAIZ, "design", "sfx", cat[c["id"]]["archivo"])]
        fc += ("[%d:a]atrim=0:%.3f,asetpts=N/SR/TB,aformat=channel_layouts=stereo,volume=%ddB,afade=t=in:st=0:d=%.3f:curve=qsin,"
               "afade=t=out:st=%.3f:d=%.3f:curve=qsin,adelay=%dS:all=1[c%d];" % (
                   j, dur, cat[c["id"]]["ganancia_db"], min(c["entra"], dur / 2), max(0.0, dur - min(c["sale"], dur / 2)), min(c["sale"], dur / 2),
                   int(round(c["desde"] * 48000)), j))
    fc += "".join("[c%d]" % j for j in range(len(suenan)))
    fc += "amix=inputs=%d:duration=longest:normalize=0,apad=whole_dur=%.3f,atrim=0:%.3f" % (len(suenan), D, D)
    if gancho_fin:
        k = 10 ** (CAMA_GANCHO_DB / 20)
        fc += ",volume='%.4f+%.4f*clip((t-%.3f)/0.5,0,1)':eval=frame" % (k, 1 - k, gancho_fin)
    fc += "[cama]"
    out = os.path.join(segs, "cama.wav")
    ff(*entradas, "-filter_complex", fc, "-map", "[cama]", "-ar", "48000", out)
    return out


def _primer_efecto(m):
    lista = M3.efectos_de(m)
    return next((s for t, s in lista if t <= 1.0), None)


def avisos_rotacion(st, primer=None, hechos=None):
    """m609 · avisos (nunca fallas) cuando la pista, la paleta o el primer efecto del gancho repiten lo de los últimos
    ROTACION_N videos 3D de memoria/videos3d.json. La música va por TEMA (H8m) y la paleta por tinte (H8p): el aviso dice
    qué otra pista del MISMO tema sonó menos; rotar es dentro de lo que el tema permite. `primer`: el primer efecto del gancho
    de este video (None si aún no se sabe)."""
    if st.get("fixture"):
        return []
    if hechos is None:
        reg = os.path.join(RAIZ, "memoria", "videos3d.json")
        hechos = (leer(reg).get("videos3d") or []) if os.path.exists(reg) else []
    previos = [v for v in hechos if v.get("slug") != st.get("slug")][-ROTACION_N:]
    if not previos:
        return []
    n, out = len(previos), []
    pista = st.get("musica")
    veces = sum(1 for v in previos if v.get("musica") == pista)
    if pista and veces >= ROTA_PISTA:
        cat = leer(os.path.join(RAIZ, "design", "musica", "catalogo.json"))["pistas"]
        tema = st.get("musica_tema")
        otras = [p["id"] for p in cat if p["id"] != pista and (tema in (p.get("temas") or []) if tema else p.get("paleta") == st.get("paleta"))]
        usos = {o: sum(1 for v in previos if v.get("musica") == o) for o in otras}
        alt = sorted(otras, key=lambda o: (usos[o], o))
        out.append("ROTACIÓN la música «%s» sonó en %d de los últimos %d videos 3D; %s" % (
            pista, veces, n, ("dentro del tema «%s» rota a %s (preparar --musica-tema elige la menos usada; para forzar, "
                              "video3d.json → musica)" % (tema or st.get("paleta"), ", ".join("%s (%d)" % (o, usos[o]) for o in alt[:3])))
            if alt else "el tema no tiene otra pista: déjala y varía el primer efecto y la paleta del gancho"))
    pal = st.get("paleta")
    veces = sum(1 for v in previos if v.get("paleta") == pal)
    if pal and veces >= ROTA_PALETA:
        out.append("ROTACIÓN la paleta «%s» va en %d de los últimos %d videos 3D: si el tinte del tema admite otra (H8p), úsala" % (pal, veces, n))
    if primer:
        vistos = []
        for v in previos:
            ruta = os.path.join(RAIZ, v.get("ruta") or "", "maqueta.json")
            if v.get("ruta") and os.path.exists(ruta):
                try:
                    vistos.append(_primer_efecto(leer(ruta)))
                except (OSError, ValueError, KeyError, TypeError):
                    pass
        veces = sum(1 for x in vistos if x == primer)
        if veces >= ROTA_EFECTO:
            out.append("ROTACIÓN el gancho abre con «%s», como %d de los últimos %d videos 3D: el evento del cuadro cero puede sonar "
                       "con el de su ficha (sin `sfx`) o con otro efecto" % (primer, veces, len(vistos)))
    return out


def lineas_sonido(maqueta):
    """Para `video3d.py efectos` y el digesto: las camas (con su razón) y los sonidos por defecto que pondrán las fichas."""
    out = []
    of = M3.oficio(maqueta)
    if of < 2:
        return ["camas: ninguna (oficio 1: la mezcla es la de siempre, sin camas ni sonidos por defecto)"]
    camas = camas_de(maqueta)
    if not camas:
        out.append("camas: ninguna")
    for c in camas:
        out.append("  cama %6.2f–%6.2f s  %-12s %s (%s)" % (c["desde"], c["hasta"], c["id"] or "—", c["mundo"], c["razon"]))
    return out


def lineas_digesto():
    """El sonido del mundo para el digesto del director y del crítico (m608), en pocas líneas."""
    cat = catalogo()
    por = {}
    for t, f in sorted(M3.vocabulario().items()):
        if f.get("clase") == "evento" and f.get("sfx"):
            por.setdefault(f["sfx"], []).append(t)
    return ["## Sonido del mundo (m608; solo con oficio ≥ 2, los TRABAJOS nuevos)", "",
            "- Un evento físico SIN `sfx` suena solo con el de su ficha: " + "; ".join("%s ← %s" % (k, ", ".join(v)) for k, v in sorted(por.items())) +
            ". No le pongas uno de interfaz (whoosh, grave…) encima por costumbre; `sfx: \"ninguno\"` lo calla.",
            "- Cama de cada mundo (`mundos.<id>.sonido`, uno de: %s; o \"ninguno\"). Sin ella: mientras llueve amb-lluvia, el mapa sin cama, "
            "de noche amb-noche, ciudad amb-ciudad, un esquema CON `hora` por su receta (campo, plaza → amb-pueblo, costa) y un esquema sin "
            "`hora` (un mecanismo) sin cama. Va %d LU bajo la voz, fija, y se funde con la transición." % (", ".join(ids_clase("ambiente")), CAMA_BAJO_VOZ_LU),
            "- La música calla %.1f s antes del clímax (el último evento con sonido del mundo desde el 40 %% del video) y entra tras el golpe del "
            "gancho; sube %g dB en el cierre. `video3d.py efectos TRABAJO` lo lista todo." % (RESPIRO_S, SUBIDA_DB)] + \
        (["- Sonidos de evento que puedes pedir en `sfx`: " + ", ".join(ids_clase("evento"))] if cat else [])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("maqueta", help="maqueta.json (la de un TRABAJO o un piloto)")
    ap.add_argument("--tiempos", help="tiempos.json (para el arranque del cierre)")
    a = ap.parse_args()
    m = leer(a.maqueta)
    T = leer(a.tiempos) if a.tiempos else None
    print("oficio %d · %.1f s" % (M3.oficio(m), float(m.get("duracion_s") or 0)))
    print("\n".join(lineas_sonido(m)))
    print("efectos: %s" % ", ".join("%.2f %s" % (t, s) for t, s in M3.efectos_de(m)))
    if M3.oficio(m) >= 2:
        mom = momentos(m, T)
        print("música: gancho %s · clímax %s · cierre %s" % tuple("%.2f s" % mom[k] if mom[k] is not None else "—" for k in ("gancho", "climax", "cierre")))
    return 0


if __name__ == "__main__":
    sys.exit(main())
