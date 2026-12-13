#!/usr/bin/env python3
"""Pruebas de `producir --entregar` (m592) y de la bitácora producir.log (m590), con un ejecutor inyectado: no corre ningún
paso de verdad, no entrega nada y no toca memoria/ (< 2 s).

  cadena       /video-3d con voz real: tiempos → escuchar → render → montar → revisar y, con --entregar, entregar → memoria.py --video3d
               <entrega> → costo.py --registrar (--pieza video3d-<slug>, --trabajo, --entrega) → validate.py, en ese orden
  solo-entrega con la cadena ya hecha, `producir --entregar` no rehace nada y corre solo la entrega
  falla        un paso de la entrega que falla detiene la cadena (exit 1) y no corre los siguientes; negativo: si `montar`
               falla, la entrega ni empieza
  regla 7      negativos: una maqueta (fixture), una corrida smoke y un TRABAJO con voz falsa no se entregan ni se
               registran: exit 1 SIN correr ningún paso; en un flujo que no es /video-3d, --entregar es uso incorrecto (2);
               con --hasta, también
  bitácora     cada paso corrido deja una línea JSON en <TRABAJO>/producir.log (paso, inicio, fin, segundos, codigo), los
               de la entrega incluidos; al repetir se añaden, no se pisan; lo que no se corre no aparece
  sin bandera  sin --entregar todo sigue como antes (la cadena termina en montar y dice «falta entregar»)

Uso: python3 scripts/pruebas/producir_entregar.py   · exit 0 ok · 1 falla
"""
import json
import os
import shutil
import sys
import tempfile

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import producir as P  # noqa: E402

F = []
TMP = tempfile.mkdtemp(prefix="producir_entregar_")
ENTREGA = "videos3d/2026-12-01-prueba-entrega"


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


def trabajo(nombre, voz_real=True, tipo3d=True, **estado):
    t = os.path.join(TMP, nombre)
    os.makedirs(os.path.join(t, "audio"))
    st = dict({"tipo": "video3d", "slug": "prueba-entrega", "tema": "Prueba", "estado": "preparado"}, **estado)
    json.dump(st if tipo3d else {"tipo": "historia", "realizacion": "mesa", "fixture": True}, open(os.path.join(t, "video3d.json" if tipo3d else "video.json"), "w"))
    json.dump({"escenas": []}, open(os.path.join(t, "guion.json"), "w"))
    json.dump({"escenas": []}, open(os.path.join(t, "locucion.json"), "w"))
    open(os.path.join(t, "audio", "voz_1.mp3"), "wb").write(b"voz")
    if voz_real:
        json.dump({"total": 732, "generaciones": {}}, open(os.path.join(t, "audio", "creditos.json"), "w"))
    return t


class Ejecutor:
    """Apunta cada comando; `entregar` deja la ruta de la entrega en video3d.json, como el de verdad; falla los de `fallan`."""

    def __init__(self, t, fallan=()):
        self.t, self.vistos, self.fallan = t, [], set(fallan)

    def nombre(self, cmd):
        return cmd[1] if cmd[0] == "video3d.py" else cmd[0][:-3]

    def __call__(self, cmd):
        self.vistos.append(list(cmd))
        n = self.nombre(cmd)
        if n in self.fallan:
            return 1
        if n == "entregar":
            p = os.path.join(self.t, "video3d.json")
            st = json.load(open(p))
            json.dump(dict(st, estado="listo", ruta=ENTREGA), open(p, "w"))
        return 0

    def pasos(self):
        return [self.nombre(c) for c in self.vistos]


def correr(t, *banderas, fallan=()):
    e, dicho = Ejecutor(t, fallan), []
    rc = P.correr(t, P.argumentos([t] + list(banderas)), ejecutar=e, decir=dicho.append)
    return rc, e, "\n".join(dicho)


def bitacora(t):
    p = os.path.join(t, P.BITACORA)
    return [json.loads(l) for l in open(p, encoding="utf-8")] if os.path.exists(p) else []


CADENA = ["tiempos", "escuchar", "render", "montar", "revisar"]
ENTREGAR = ["entregar", "memoria", "costo", "validate"]


def main():
    # ── cadena: todo de una vez
    t = trabajo("todo")
    rc, e, dicho = correr(t, "--entregar")
    ok(rc == 0 and e.pasos() == CADENA + ENTREGAR, "producir --entregar corre la cadena y la entrega en orden: rc %d · %s" % (rc, e.pasos()))
    rel_t = os.path.relpath(t, RAIZ)
    ok(e.vistos[5] == ["video3d.py", "entregar", rel_t], "entregar: %s" % e.vistos[5:6])
    ok(e.vistos[6] == ["memoria.py", "--video3d", ENTREGA], "memoria.py --video3d <la carpeta que dejó entregar>: %s" % e.vistos[6:7])
    ok(e.vistos[7] == ["costo.py", "--registrar", "--pieza", "video3d-prueba-entrega", "--flujo", "video3d", "--trabajo", rel_t, "--entrega", ENTREGA],
       "costo.py --registrar con la pieza, el flujo, el TRABAJO y la entrega: %s" % e.vistos[7:8])
    ok(e.vistos[8] == ["validate.py"], "y al final validate.py: %s" % e.vistos[8:9])
    ok("entregado y registrado: %s" % ENTREGA in dicho, "dice dónde quedó la entrega:\n%s" % dicho[-300:])
    b = bitacora(t)
    ok([x["paso"] for x in b] == CADENA + ["entrega-" + x for x in ENTREGAR], "producir.log: una línea por paso corrido, la entrega incluida: %s" % [x.get("paso") for x in b])
    ok(all(set(x) == {"paso", "inicio", "fin", "segundos", "codigo"} and x["codigo"] == 0 and x["segundos"] >= 0 and x["fin"] >= x["inicio"] for x in b),
       "cada línea trae paso, inicio, fin, segundos y codigo: %s" % b[:1])

    # ── solo-entrega: la cadena ya está hecha
    rc, e, dicho = correr(t, "--entregar")
    ok(rc == 0 and e.pasos() == ENTREGAR and "nada que hacer" in dicho, "con la cadena hecha, --entregar corre solo la entrega: %s" % e.pasos())
    ok(len(bitacora(t)) == 13, "al repetir, producir.log añade sus líneas y conserva las anteriores: %d" % len(bitacora(t)))
    rc, e, dicho = correr(t, "--pasos", "--entregar")
    ok(rc == 0 and not e.vistos and "montar → revisar → entregar → memoria → costo → validate" in dicho, "--pasos --entregar lista la cadena con la entrega y no corre nada: %s" % dicho)

    # ── falla: se detiene y no sigue
    t2 = trabajo("falla-costo")
    rc, e, dicho = correr(t2, "--entregar", fallan=("costo",))
    ok(rc == 1 and e.pasos() == CADENA + ["entregar", "memoria", "costo"] and "se detuvo en «costo»" in dicho, "negativo: si costo falla, exit 1 y validate no corre: rc %d · %s" % (rc, e.pasos()))
    ok(bitacora(t2)[-1] == dict(bitacora(t2)[-1], paso="entrega-costo", codigo=1), "el paso que falló queda en producir.log con su código: %s" % bitacora(t2)[-1])
    t3 = trabajo("falla-montar")
    rc, e, dicho = correr(t3, "--entregar", fallan=("montar",))
    ok(rc == 1 and e.pasos() == CADENA[:4] and "entregar" not in e.pasos(), "negativo: si montar falla, la entrega ni empieza: rc %d · %s" % (rc, e.pasos()))
    t4 = trabajo("sin-ruta")

    class SinRuta(Ejecutor):
        def __call__(self, cmd):
            self.vistos.append(list(cmd))
            return 0
    e = SinRuta(t4)
    dicho = []
    rc = P.correr(t4, P.argumentos([t4, "--entregar"]), ejecutar=e, decir=dicho.append)
    ok(rc == 1 and e.pasos() == CADENA + ["entregar"] and "no dejó la carpeta de entrega" in "\n".join(dicho), "negativo: sin la ruta de la entrega no registra nada: rc %d · %s" % (rc, e.pasos()))

    # ── regla 7: nunca en una maqueta, en smoke ni con voz falsa
    for nombre, kw, motivo in (("maqueta", {"fixture": True}, "maqueta de prueba"), ("smoke", {"smoke": True}, "maqueta de prueba")):
        tx = trabajo("r7-" + nombre, **kw)
        rc, e, dicho = correr(tx, "--entregar")
        ok(rc == 1 and not e.vistos and motivo in dicho and "regla de oro 7" in dicho, "negativo: %s con --entregar no corre nada: rc %d · %s · %s" % (nombre, rc, e.pasos(), dicho))
        ok(not bitacora(tx), "y no deja nada en producir.log")
    tf = trabajo("r7-voz-falsa", voz_real=False)
    rc, e, dicho = correr(tf, "--entregar")
    ok(rc == 1 and not e.vistos and "voz falsa" in dicho, "negativo: con voz falsa --entregar no corre nada: rc %d · %s · %s" % (rc, e.pasos(), dicho))
    carpeta = os.path.join(TMP, "_fixture_video3d", "trabajo")
    os.makedirs(os.path.dirname(carpeta))
    shutil.copytree(trabajo("r7-plantilla"), carpeta)
    rc, e, dicho = correr(carpeta, "--entregar")
    ok(rc == 1 and not e.vistos and "maqueta de prueba" in dicho, "negativo: un TRABAJO dentro de _fixture_* tampoco se entrega: rc %d · %s" % (rc, dicho))
    th = trabajo("r7-otro-flujo", tipo3d=False)
    rc, e, dicho = correr(th, "--entregar", "--borrador")
    ok(rc == 2 and not e.vistos and "--entregar es de /video-3d" in dicho, "negativo: en un flujo que no es /video-3d, --entregar es uso incorrecto (2): rc %d · %s" % (rc, dicho))
    rc, e, dicho = correr(trabajo("r7-hasta"), "--entregar", "--hasta", "render")
    ok(rc == 2 and not e.vistos, "negativo: --entregar con --hasta es uso incorrecto (2): rc %d · %s" % (rc, dicho))

    # ── sin bandera: como antes
    t5 = trabajo("sin-bandera")
    rc, e, dicho = correr(t5)
    ok(rc == 0 and e.pasos() == CADENA and "falta entregar" in dicho, "sin --entregar la cadena termina en montar y dice que falta entregar: %s · %s" % (e.pasos(), dicho[-160:]))
    tm = trabajo("sin-bandera-maqueta", voz_real=False, fixture=True)
    rc, e, dicho = correr(tm, "--sin-escucha")
    ok(rc == 0 and e.pasos() == ["tiempos", "render", "montar", "revisar"], "una maqueta se sigue produciendo sin --entregar: %s" % e.pasos())

    shutil.rmtree(TMP, ignore_errors=True)
    for x in F:
        print("FALLA", x)
    print("producir_entregar: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
    return 1 if F else 0


if __name__ == "__main__":
    sys.exit(main())
