#!/usr/bin/env python3
"""Pruebas del workflow encargo3d.js (el 3D de un video de cliente) con agentes simulados: el arnés de video3d_workflow.py.

  recorrido   Dirección → Constructor → Guion → Crítica → Enriquecer → listo_para_storyboard, sin ganchos, cierres ni web
  privado     ninguna directiva manda buscar en la web; el constructor no recibe la ruta del TRABAJO (lleva el nombre del cliente)
              y sabe que el catálogo es público; el director y el crítico saben que el texto está cerrado
  paradas     elegir_estilo (y su reanudar: lo anterior sale de la caché), falta_en_la_ficha, construir y corregir
  ronda       solo corre Ronda → Crítica acotada: ni Dirección ni Enriquecer; lo que no se pudo vuelve al usuario
  args        rechaza un TRABAJO que no es de un encargo, un formato que no existe y una ronda sin notas

Uso: python3 scripts/pruebas/encargo3d_workflow.py   · exit 0 ok · 1 falla
"""
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import video3d_workflow as W  # noqa: E402

T = "sesiones/video3d-enc-cliente-secreto-01"
A = {"trabajo": T, "formatos": ["16:9", "1:1"]}
BRIEF = {"id": "b1", "mundo": "patio", "clase": "pieza", "escala": "esquema", "que_se_ve": "un tanque en corte", "frase": "Este tanque…", "similares": [{"tipo": "pila", "por_que_no": "no se abre"}]}
DIR = {"archivo": T + "/direccion.json", "propuestas": "ok", "idea_visual": "el gas viaja", "criterio": "mecanismo", "mundos": [{"id": "patio", "escala": "esquema"}],
       "estilo": {"id": "dia", "razon": "se ve de cerca", "confianza": "alta"}, "protagonista": "tanque", "frases": [{"frase": "Este tanque…", "verbo": "llenar"}], "briefs": [BRIEF]}
G = {"archivo": T + "/guion.json", "gate": "ok", "fallas": [], "escenas": 6, "estimado_s": 59.0, "briefs": [], "tipos_usados": ["pila"], "storyboard": T + "/storyboard_16x9/hoja_16x9.jpg", "aplicadas": []}
MOD = {"tipo": "tanque_corte", "clase": "pieza", "check": "ok", "registrado": True, "reutilizado": False, "fallas": []}
PUNT = {"claridad": 4, "concordancia": 4, "ritmo": 4, "cierre": 5}


def critica(detalle=5, falta="", faltas=(), veredicto="pasa", vuelta=1):
    return {"archivo": T + "/critica.json", "vuelta": vuelta, "veredicto": veredicto, "puntajes": PUNT, "faltas": list(faltas),
            "escenas": [{"mundo": "patio", "detalle": detalle, "vida": 5, "realismo": 5, "claridad": 5, "que_falta": falta}]}


BLOQ = {"escena": 2, "mundo": "patio", "regla": "3C11", "gravedad": "bloquea", "que": "patio pelado", "arreglo": "más piezas", "probado": True}
def lectura(faltas=(), vuelta=1):
    """La lectura de las propuestas antes de construir (fase «Propuestas»)."""
    return {"archivo": T + "/revision_propuestas.json", "vuelta": vuelta, "veredicto": "corregir" if any(x["gravedad"] == "bloquea" for x in faltas) else "pasa", "faltas": list(faltas)}


PR = {"escena": 3, "propuesta": "C", "regla": "PR1", "gravedad": "bloquea", "que": "el vaso vacío dice que falta agua", "arreglo": "que sea una carpeta sin ley"}
R = {"direccion": DIR, "propuestas-1": lectura(), "constructor-b1": MOD, "guion": G, "critica-1": critica(4, "gente trabajando"), "enriquecer": dict(G, aplicadas=[1, 6])}


def ok(cond, msg):
    if not cond:
        print("FALLA", msg)
        W.FALLAS.append(msg)


def main():
    caso = lambda nombre, args, **mas: {"nombre": nombre, "archivo": "encargo3d.js", "args": dict(A, **args), "respuestas": dict(R, **mas)}  # noqa: E731
    dudoso = dict(DIR, estilo={"id": "dia", "razon": "…", "confianza": "baja", "candidatos": ["dia", "plano"]})
    m3d = dict(G, gate="falla", fallas=["M3D4 patio: el tanque no se abre"], briefs=[BRIEF])
    mal = critica(3, "todo", [BLOQ], "corregir")
    X = W.correr([
        caso("todo", {}),
        caso("estilo", {}, direccion=dudoso), caso("estilo-sigue", {"estilo": "plano"}, direccion=dudoso),
        caso("ficha", {}, guion=dict(G, gate="falla", fallas=["V2"], faltan_datos=["70 · escena 3"])),
        caso("construir", {}, **{"guion": m3d, "guion-construido": m3d, "guion-construido-2": m3d}),
        caso("corregir", {}, **{"critica-1": mal, "correccion-1": G, "critica-2": dict(mal, vuelta=2)}),
        caso("propuestas-flojas", {}, **{"propuestas-1": lectura([PR]), "propuestas-correccion-1": DIR, "propuestas-2": lectura([dict(PR, gravedad="mejora")], 2)}),
        caso("propuestas-malas", {}, **{"propuestas-1": lectura([PR]), "propuestas-correccion-1": DIR, "propuestas-2": lectura([PR], 2)}),
        caso("hasta-propuestas", {"hasta": "propuestas"}), caso("propuestas-vistas", {"propuestas_vistas": True}),
        caso("mal-hasta", {"hasta": "guion"}), caso("hasta-en-ronda", {"hasta": "propuestas", "desde": "ronda", "notas": "x"}),
        caso("ronda", {"desde": "ronda", "notas": "que el tanque sea verde"}, ronda=dict(G, no_se_pudo=["cambiar la frase 3: el texto está aprobado"]), **{"critica-1": critica(4, "gente")}),
        caso("mal-trabajo", {"trabajo": "sesiones/video3d-otro"}), caso("mal-formato", {"formatos": ["21:9"]}), caso("sin-notas", {"desde": "ronda"}),
    ])
    et = lambda n: [x["label"] for x in X[n]["llamadas"]]  # noqa: E731
    ret = lambda n: X[n].get("retorno") or {}  # noqa: E731
    ok(ret("todo").get("veredicto") == "listo_para_storyboard" and et("todo") == ["direccion", "propuestas-1", "constructor-b1", "guion", "critica-1", "enriquecer"],
       "recorrido: %s" % (X["todo"].get("error") or et("todo")))
    ok(ret("todo").get("hojas") == [T + "/storyboard_16x9/hoja_16x9.jpg", T + "/storyboard_1x1/hoja_1x1.jpg"], "las hojas de los formatos contratados: %s" % ret("todo").get("hojas"))
    P = {x["label"]: x["prompt"] for x in X["todo"]["llamadas"]}
    ok(all(not re.search(r"historia\.py leer|segunda fuente|ganchos|cierres --usar", p) for p in P.values()), "ninguna directiva busca en la web ni pide ganchos")
    ok("secreto" not in P["constructor-b1"] and "CATÁLOGO ES PÚBLICO" in P["constructor-b1"], "el constructor no sabe de quién es el video y sabe que el catálogo es público")
    ok(all("encargo.md" in P[k] and "sin búsquedas web" in P[k] for k in ("direccion", "guion", "enriquecer")), "el director lee encargo.md y no busca")
    ok("texto CERRADO" in P["direccion"] and "texto CERRADO" in P["guion"] and "EL TEXTO ESTÁ CERRADO" in P["critica-1"], "el texto está cerrado para el director y el crítico")
    ok("tanque_corte" in P["guion"], "el guion recibe lo que construyó el constructor")
    ok("propuestas.json" in P["direccion"] and "encargo3d.py propuestas" in P["direccion"] and "Lo que se construye en cada escena" in P["guion"],
       "el director propone 2 o 3 animaciones por escena antes de dirigir (EN4) y construye la que toca")
    ok("propuestas " + T + " --hoja" in P["propuestas-1"] and "ANTES de que se construya" in P["propuestas-1"] and "EL TEXTO ESTÁ CERRADO" in P["propuestas-1"] and "secreto" not in P["propuestas-1"].replace(T, ""),
       "las propuestas se leen antes de construir, con una sola hoja y sin saber de quién es el video")
    ok(et("propuestas-flojas")[:5] == ["direccion", "propuestas-1", "propuestas-correccion-1", "propuestas-2", "constructor-b1"] and ret("propuestas-flojas").get("veredicto") == "listo_para_storyboard"
       and len(ret("propuestas-flojas").get("mejoras_propuestas") or []) == 1, "una propuesta que bloquea → el director la corrige y se vuelve a leer antes de construir: %s" % (X["propuestas-flojas"].get("error") or et("propuestas-flojas")))
    PF = {x["label"]: x["prompt"] for x in X["propuestas-flojas"]["llamadas"]}
    ok("el vaso vacío" in PF["propuestas-correccion-1"] and "MODO PROPUESTAS" in PF["propuestas-correccion-1"] and "ACOTADA" in PF["propuestas-2"], "la corrección lleva la falta y la segunda lectura va acotada")
    ok(ret("propuestas-malas").get("veredicto") == "corregir_propuestas" and "constructor-b1" not in et("propuestas-malas") and ret("propuestas-malas").get("reanudar", {}).get("propuestas_vistas") is True
       and len(ret("propuestas-malas").get("faltas_pendientes") or []) == 1, "siguen flojas tras una corrección → corregir_propuestas, sin construir nada: %s" % (X["propuestas-malas"].get("error") or et("propuestas-malas")))
    ok(ret("hasta-propuestas").get("veredicto") == "propuestas_listas" and et("hasta-propuestas") == ["direccion", "propuestas-1"] and "hasta" not in ret("hasta-propuestas").get("reanudar", {"hasta": 1})
       and len(ret("hasta-propuestas").get("piezas_nuevas") or []) == 1, "hasta: propuestas → para antes de construir y dice las piezas que pide: %s" % (X["hasta-propuestas"].get("error") or et("hasta-propuestas")))
    ok(et("propuestas-vistas")[:2] == ["direccion", "constructor-b1"], "propuestas_vistas: el usuario ya las aceptó y no se leen otra vez")
    ok("args.hasta" in (X["mal-hasta"].get("error") or "") and "args.hasta" in (X["hasta-en-ronda"].get("error") or ""), "hasta solo vale «propuestas» y no en una ronda")
    ok(ret("estilo").get("veredicto") == "elegir_estilo" and et("estilo") == ["direccion"], "confianza baja → elegir_estilo: %s" % (X["estilo"].get("error") or et("estilo")))
    ok(ret("estilo-sigue").get("veredicto") == "listo_para_storyboard" and ret("estilo-sigue").get("estilo") == "plano", "con el estilo elegido sigue hasta el final")
    ok(ret("ficha").get("veredicto") == "falta_en_la_ficha" and ret("ficha").get("reanudar", {}).get("reintento") == {"guion": 1}, "un número sin dato → falta_en_la_ficha con su reintento")
    ok(ret("construir").get("veredicto") == "construir" and et("construir").count("constructor-b1") == 3, "solo M3D tras dos vueltas del constructor → construir: %s" % et("construir"))
    ok(ret("corregir").get("veredicto") == "corregir" and len(ret("corregir").get("faltas_pendientes") or []) == 1 and "enriquecer" not in et("corregir"), "dos críticas que bloquean → corregir: %s" % (X["corregir"].get("error") or et("corregir")))
    ok(et("ronda") == ["ronda", "critica-1"] and ret("ronda").get("no_se_pudo") and ret("ronda").get("veredicto") == "listo_para_storyboard",
       "la ronda solo cambia lo pedido y lo revisa: %s" % (X["ronda"].get("error") or et("ronda")))
    ok("que el tanque sea verde" in X["ronda"]["llamadas"][0]["prompt"] and "ACOTADA" in X["ronda"]["llamadas"][1]["prompt"], "la ronda lleva las notas del cliente y su crítica es acotada")
    for n in ("mal-trabajo", "mal-formato", "sin-notas"):
        ok("args." in (X[n].get("error") or "") and not X[n]["llamadas"], "%s se rechaza sin lanzar agentes" % n)
    print("encargo3d_workflow: %s" % ("ok" if not W.FALLAS else "%d falla(s)" % len(W.FALLAS)))
    return 1 if W.FALLAS else 0


if __name__ == "__main__":
    sys.exit(main())
