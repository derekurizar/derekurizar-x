#!/usr/bin/env python3
"""Pruebas de F11 (usuario, 2026-12-15: «que lo que dice la voz al final en el cierre, sea el texto del cierre también»):
la frase final es la última oración de la voz y cada conclusión del `resumen`, un recorte literal de la voz anterior, en
orden; la fecha de corte (`video.CIERRE_DICHO_DESDE`) y el código C3D8 del 3D. Sin red. Exit 0 ok · 1 falla."""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import video as VD  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)


VOZ = "Salud y Educación pierden fondos; los Codedes reciben casi el doble. ¿Quién decide en qué obra termina ese dinero?"
FIN = "¿Quién decide en qué obra termina ese dinero?"
bien = {"texto": VOZ, "final": FIN, "resumen": ["Salud y Educación pierden fondos", "Los Codedes reciben casi el doble"]}
ok(VD.cierre_dicho(bien) == [], "un cierre con final y resumen dichos pasa: %s" % VD.cierre_dicho(bien))
ok(VD.cierre_dicho(dict(bien, resumen=["Salud y Educación pierden", "Codedes, casi el doble"])) == [],
   "un recorte más corto de la voz pasa")
f = VD.cierre_dicho(dict(bien, resumen=["Salud pierde fondos", "Los Codedes reciben el doble"]))
ok(len(f) == 1 and "Salud pierde" in f[0], "acortar sí, conjugar distinto no: %s" % f)
f = VD.cierre_dicho(dict(bien, final="Ahora el Congreso decide qué obra se paga."))
ok(len(f) == 1 and f[0].startswith("F11") and "última oración" in f[0], "un final distinto de la última oración falla: %s" % f)
f = VD.cierre_dicho(dict(bien, resumen=["Salud y Educación pierden", "Los Codedes, 94.5 % más"]))
ok(len(f) == 1 and "no es lo que dice la voz" in f[0], "una conclusión reescrita falla: %s" % f)
f = VD.cierre_dicho(dict(bien, resumen=["Los Codedes reciben casi el doble", "Salud y Educación pierden fondos"]))
ok(len(f) == 1 and "orden" in f[0], "conclusiones en otro orden fallan: %s" % f)
f = VD.cierre_dicho(dict(bien, resumen=["Quién decide en qué obra", "Salud y Educación"]))
ok(len(f) == 1 and "Quién" in f[0], "una conclusión tomada de la frase final no cuenta (va antes de ella): %s" % f)
# la invitación de una serie va aparte: la frase final es la última oración antes de ella
inv = {"texto": "Los Codedes salieron ganando. ¿Podía él frenar ese presupuesto? Sígueme: en la tercera parte, el veto.",
       "final": "¿Podía él frenar ese presupuesto?", "invitacion": "Sígueme: en la tercera parte, el veto.", "resumen": []}
ok(VD.cierre_dicho(inv) == [], "la invitación de una serie no cuenta como última oración: %s" % VD.cierre_dicho(inv))
# 3D: el código y la fecha de corte
f = VD.cierre_dicho({"texto": "Conred aclara que su estudio no es una declaratoria de alto riesgo.",
                     "final": "Ahora el informe sirve al Conap para ordenar el turismo."}, cod="C3D8")
ok(len(f) == 1 and f[0].startswith("C3D8"), "en 3D la falla es C3D8: %s" % f)
ok(VD.cierre_dicho_rige({"fecha": VD.CIERRE_DICHO_DESDE}) and VD.cierre_dicho_rige({}), "rige desde la fecha y sin fecha")
ok(not VD.cierre_dicho_rige({"fecha": "2026-12-14"}), "lo empezado antes conserva sus reglas")

for x in F:
    print("FALLA", x)
print("cierre_dicho: %d falla(s)" % len(F))
sys.exit(1 if F else 0)
