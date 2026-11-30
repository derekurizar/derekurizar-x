#!/usr/bin/env python3
"""Mejoras que cerró la sesión el 2026-11-20 fuera de los archivos de los agentes (sin render, sin red, sin créditos).

  m428  mesa.paginas_calendario: el mismo mes con días distintos pasa UNA hoja (antes no pasaba ninguna y MV4 fallaba)
  m421  video_hf.revisar_grabadas (MV26): la escena con audio de archivo real lleva su cita con `grabada` (positivo y negativo)
        y `audio` es una clave conocida de escena (V24, ESCENA_CLAVES de video.py)

Uso: python3 scripts/pruebas/mejoras_cierre_2026_11_20.py. Exit 0 ok · 1 falla.
"""
import os
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import mesa  # noqa: E402
import video  # noqa: E402
import video_hf  # noqa: E402

F = []


def ok(c, msg):
    print(("ok    " if c else "FALLA ") + msg)
    if not c:
        F.append(msg)


# m428
h = mesa.paginas_calendario("1954-06-20", "1954-06-27")
ok(len(h) == 1 and h[0][1] == "20", "m428: 20 → 27 de junio de 1954 pasa una hoja (la del 20)")
ok(mesa.paginas_calendario("1954-06-27", "1954-06-20") == [], "m428: hacia atrás en el mismo mes no pasa hojas")
ok(mesa.paginas_calendario("2009-05-10", "2009-05-10") == [], "m428: la misma fecha no pasa hojas")
ok(len(mesa.paginas_calendario("2009-05-10", "2009-08-14")) == 3, "m428: mayo → agosto sigue pasando 3 hojas")

# m421 · MV26
ctx = {"es": [{"palabras": []}, {"grabada": "Audio: Radio TGW, 27 de junio de 1954"}]}
sin = {"id": "m2", "golpes": [{"tipo": "cita", "_i": 1}]}
ok(any(x.startswith("MV26 m2 golpe 1") for x in video_hf.revisar_grabadas(ctx, [sin])), "MV26: cita de una escena con audio real sin `grabada` falla")
con = {"id": "m2", "golpes": [{"tipo": "cita", "_i": 1, "grabada": "Audio: Radio TGW, 27 de junio de 1954"}]}
ok(video_hf.revisar_grabadas(ctx, [con]) == [], "MV26 (negativo): con `grabada` pasa")
ok(any(x.startswith("MV26 E2") for x in video_hf.revisar_grabadas(ctx, [{"id": "m2", "golpes": []}])), "MV26: escena con audio real sin cita en el plano falla")
ok(video_hf.revisar_grabadas({"es": [{"palabras": []}]}, [sin]) == [], "MV26 (negativo): sin audio de archivo no exige nada")
ok(video.CLAVE_TIPO.get("audio") == "d", "V24: `audio` es una clave de escena de tipo objeto")

print("\n%d falla(s)" % len(F))
sys.exit(1 if F else 0)
