#!/usr/bin/env python3
"""`historia.py estado`: en qué paso va un TRABAJO, por lo que hay en su carpeta (lo lee la skill /historia para abrir
solo el archivo de ese paso). Un TRABAJO fabricado por cada paso, sin agentes ni red.

  · carpeta vacía → preparar · sin historia.json → guion (lanzar el Workflow) · con ganchos sin elegir → guion (elegir)
  · crítica «corregir» sin nada más → guion (preguntar) · la misma crítica vieja con cierres.json, con el cierre elegido
    o con voz NO detiene (m1046: el Workflow aprobó después con los arreglos probados y no reescribió critica.json)
  · guion aprobado sin cierre elegido → guion (elegir cierre) · con cierre y sin voz → voz · con voz → producir (y dice si
    falta el plano) · con los dos formatos en salida/ → entrega
  · el archivo de la skill que nombra cada paso existe

Uso: python3 scripts/pruebas/historia_estado.py · exit 0 ok · 1 falla
"""
import json
import os
import shutil
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import historia as HI  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="historia_estado_")


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def trabajo(nombre, **archivos):
    t = os.path.join(TMP, nombre)
    os.makedirs(t)
    for ruta, contenido in archivos.items():
        p = os.path.join(t, ruta.replace("__", "/"))
        os.makedirs(os.path.dirname(p), exist_ok=True)
        with open(p, "wb" if isinstance(contenido, bytes) else "w") as f:
            f.write(contenido if isinstance(contenido, (bytes, str)) else json.dumps(contenido))
    return t


V = {"tipo": "historia", "realizacion": "mesa", "slug": "prueba-estado", "fecha": "2000-01-01"}
H = {"hechos": []}
G = {"escenas": [], "cierre": {"texto": "Fin.", "final": "Fin."}}
G_CIERRE = {"escenas": [], "cierre": {"texto": "Fin.", "final": "Fin.", "id": "c1", "elegido_por": "usuario"}}
CORREGIR, PASA = {"veredicto": "corregir"}, {"veredicto": "pasa"}
try:
    paso = lambda t: HI.estado_de(t)  # noqa: E731
    ok(paso(trabajo("vacio"))[0] == "preparar", "una carpeta sin video.json está en preparar")
    ok(paso(trabajo("sin-historia", **{"video.json": V}))[0] == "guion" and "Workflow" in paso(os.path.join(TMP, "sin-historia"))[1], "sin historia.json: lanzar el Workflow")
    t = trabajo("ganchos", **{"video.json": V, "historia.json": H, "ganchos.json": {"candidatos": [], "recomendado": "g1"}})
    ok(paso(t)[0] == "guion" and "elige el gancho" in paso(t)[1], "con ganchos sin elegir: el usuario elige el gancho: %s" % (paso(t),))
    t = trabajo("corregir", **{"video.json": V, "historia.json": H, "guion.json": G, "critica.json": CORREGIR})
    ok(paso(t)[0] == "guion" and "no aprobó" in paso(t)[1], "una crítica «corregir» sin nada después detiene: %s" % (paso(t),))
    t = trabajo("probados", **{"video.json": V, "historia.json": H, "guion.json": G, "critica.json": CORREGIR, "cierres.json": {"candidatos": []}})
    ok(paso(t)[0] == "guion" and "elige el cierre" in paso(t)[1], "m1046: la crítica vieja con cierres.json ya escrito no detiene: toca elegir el cierre: %s" % (paso(t),))
    t = trabajo("aprobado", **{"video.json": V, "historia.json": H, "guion.json": G, "critica.json": PASA})
    ok(paso(t)[0] == "guion" and "elige el cierre" in paso(t)[1], "guion aprobado sin cierre elegido: elegir el cierre")
    t = trabajo("con-cierre", **{"video.json": V, "historia.json": H, "guion.json": G_CIERRE, "critica.json": CORREGIR})
    ok(paso(t)[0] == "voz", "m1046: con el cierre elegido toca la voz aunque critica.json diga corregir: %s" % (paso(t),))
    t = trabajo("con-voz", **{"video.json": V, "historia.json": H, "guion.json": G_CIERRE, "critica.json": CORREGIR, "audio__voz_1.mp3": b"x"})
    ok(paso(t)[0] == "producir" and "falta el plano" in paso(t)[1], "con voz y sin plano: producir, y dice que falta el plano: %s" % (paso(t),))
    t = trabajo("con-plano", **{"video.json": V, "historia.json": H, "guion.json": G_CIERRE, "audio__voz_1.mp3": b"x", "plano.json": {"mesas": []}})
    ok(paso(t)[0] == "producir" and "falta el plano" not in paso(t)[1], "con voz y plano: seguir con producir")
    t = trabajo("producido", **{"video.json": V, "historia.json": H, "guion.json": G_CIERRE, "audio__voz_1.mp3": b"x", "plano.json": {"mesas": []},
                                "salida__video.mp4": b"x", "salida__video_4x5.mp4": b"x"})
    ok(paso(t)[0] == "entrega", "con los dos formatos en salida/: entrega: %s" % (paso(t),))
    skill = os.path.join(RAIZ, ".claude", "skills", "historia")
    ok(all(os.path.isfile(os.path.join(skill, p)) for p in HI.PASOS_SKILL.values()), "cada paso nombra un archivo de la skill que existe")
finally:
    shutil.rmtree(TMP, ignore_errors=True)

for x in F:
    print("FALLA " + x)
print("historia_estado: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
