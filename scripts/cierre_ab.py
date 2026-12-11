#!/usr/bin/env python3
"""La prueba A/B de la cola del cierre (m861, /analyze-improve del 2026-12-11). Solo stdlib.

Lo medido (67 piezas de TikTok): al cierre llega el 11–12 % de la audiencia y cerca de la mitad se va antes del último
segundo. No es por la frase de la consecuencia (se va el 1.3 % por segundo, como en los 8 s anteriores): la fuga está en
la segunda mitad del cierre (3.6 %) y en los últimos 3 s (12.6 %), cuando la voz ya calló y «Sígueme en» sigue en pantalla
(la cola, 2.8 s). La cola de 2.8 s es una decisión del usuario (2026-11-18), así que esto es una PRUEBA, no un cambio:

  larga  como hoy: «Sígueme en» entra al terminar la voz (en la mesa) y se queda 2.8 s
  corta  «Sígueme en» entra sobre la última oración de la voz (en /video-3d ya entraba así) y la cola dura 1.0 s

Los próximos videos alternan hasta juntar POR_VARIANTE entregados de cada una; después todo vuelve a «larga» hasta que
el usuario decida con los números (`metricas.py rendimiento --por cola`). La variante se anota al aplicar el cierre
elegido (`cierres --usar`): en la mesa, `guion.cierre.cola`; en /video-3d, `guion.cierre_elegido.cola`. No hay archivo de
estado: lo que cuenta es lo ENTREGADO (los registros de memoria/ → el guion.json de cada entrega), así que una maqueta,
una corrida sin voz o un trabajo abandonado no gastan turno. Dos trabajos preparados a la vez pueden salir con la misma
variante; la prueba termina igual cuando cada una tiene sus POR_VARIANTE.

Uso:
  cierre_ab.py estado      las entregadas de cada variante desde AB_DESDE y la que toca
  cierre_ab.py siguiente   solo la que toca (corta | larga | «terminada»)

Exit: 0 ok · 2 uso incorrecto.
"""
import argparse
import json
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AB_DESDE = "2026-12-11"          # las piezas de antes no entran (ni tienen la variante anotada)
POR_VARIANTE = 3
VARIANTES = ("corta", "larga")
COLA_CORTA_S = 1.0               # la cola de la variante corta (la larga es video.COLA_CIERRE, 2.8 s)
SIGUE_TRAS_FINAL_S = 0.6         # mesa, variante corta: «Sígueme en» entra este rato después de la frase final
CIERRE_SERIE_CORTA_S = 10.0      # F10: con la cola corta, el cierre de una parte de serie (puente + invitación) cabe en 10 s
# los flujos que entran a la prueba: los que eligen cierre con `cierres --usar` y cierran con «Sígueme en» tras una frase
FLUJOS = ("video", "historia", "explica", "serie", "video3d")


def cola_de(g):
    """La variante anotada en un guion (mesa: cierre.cola; /video-3d: cierre_elegido.cola) → corta | larga | None."""
    for k in ("cierre", "cierre_elegido"):
        v = (g.get(k) or {}).get("cola") if isinstance(g.get(k), dict) else None
        if v in VARIANTES:
            return v
    return None


def segundos_cola(g, larga):
    """Los segundos de cola del cierre de ese guion: COLA_CORTA_S si lleva la variante corta; si no, `larga` (la del
    motor: video.COLA_CIERRE)."""
    return COLA_CORTA_S if cola_de(g) == "corta" else larga


def entregadas(raiz=None):
    """{corta: [pieza…], larga: [pieza…]} de lo entregado desde AB_DESDE con la variante anotada (los registros de
    memoria/ que lee metricas.piezas(); una parte de serie es una pieza)."""
    sys.path.insert(0, os.path.join(RAIZ, "scripts"))
    import metricas as MT
    raiz = raiz or MT.RAIZ
    out = {v: [] for v in VARIANTES}
    for p in MT.piezas():
        if p["flujo"] not in FLUJOS or str(p.get("fecha") or "") < AB_DESDE or not p.get("ruta"):
            continue
        ruta = os.path.join(raiz, p["ruta"], "guion.json")
        if not os.path.exists(ruta):
            continue
        try:
            with open(ruta, encoding="utf-8") as fh:
                v = cola_de(json.load(fh))
        except (OSError, ValueError):
            continue
        if v:
            out[v].append("%s:%s" % (p["flujo"], p["id"]))
    return out


def siguiente(raiz=None):
    """La variante que le toca al próximo video, o None si la prueba ya terminó (cada una tiene POR_VARIANTE entregadas):
    la que lleve menos; con empate, la corta (es la nueva)."""
    E = entregadas(raiz)
    n = {v: len(E[v]) for v in VARIANTES}
    if all(x >= POR_VARIANTE for x in n.values()):
        return None
    faltan = [v for v in VARIANTES if n[v] < POR_VARIANTE]
    return min(faltan, key=lambda v: (n[v], VARIANTES.index(v)))


def anotar(cierre, st, pedida=None, previa=None):
    """La variante de la cola para el cierre que se está aplicando (`cierres --usar`) → (variante | None, nota). `pedida`
    (--cola) manda; si el guion ya traía una (`previa`: se vuelve a elegir cierre), se conserva; una maqueta (`fixture`)
    o un flujo que no entra a la prueba no anotan nada (None = como hoy)."""
    if pedida in VARIANTES:
        return pedida, "cola %s (pedida con --cola)" % pedida
    if previa in VARIANTES:
        return previa, "cola %s (la que ya tenía este guion)" % previa
    tipo = (st or {}).get("tipo") or "video"
    if (st or {}).get("fixture") or tipo not in FLUJOS or (st or {}).get("modo") == "express":
        return None, ""
    v = siguiente()
    if v is None:
        return None, "la prueba A/B de la cola ya terminó (m861): cola de 2.8 s, como siempre"
    E = entregadas()
    return v, "prueba A/B de la cola del cierre (m861): a este video le toca la cola %s (entregadas: %d corta · %d larga de %d cada una)" % (
        v.upper(), len(E["corta"]), len(E["larga"]), POR_VARIANTE)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0], formatter_class=argparse.RawDescriptionHelpFormatter, epilog=__doc__)
    ap.add_argument("cmd", choices=("estado", "siguiente"))
    a = ap.parse_args()
    v = siguiente()
    if a.cmd == "siguiente":
        print(v or "terminada")
        return 0
    E = entregadas()
    for k in VARIANTES:
        print("%-5s %d de %d  %s" % (k, len(E[k]), POR_VARIANTE, ", ".join(E[k]) or "—"))
    print("siguiente: %s" % (v or "ninguna: la prueba terminó; compara con `python3 scripts/metricas.py rendimiento --por cola`"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
