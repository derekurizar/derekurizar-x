#!/usr/bin/env python3
"""Ola 7 del 2026-12-10 · el núcleo de la maqueta 3D y la herramienta del constructor (sin render):

  m659 m772 m713   con oficio ≥ 3, lo que una malla hunde (uHund por grupo) también se hunde en el pase de sombras: cada malla
                   con grupos lleva un gemelo de profundidad con sus MISMOS uniformes; con oficio 1 y 2, el pase de siempre
                   (scene.overrideMaterial): ningún entregado cambia (la imagen la vigila `make regresion-3d`)
  m636 m831        `maqueta_modulo.py check` avisa (NÚCLEO) de la pieza gobernada por un evento que no publica su estado ni
                   lee su fase, del módulo que lee ctx.cuadro.fases directamente y del que busca su evento en ctx.M.eventos
  m830             el tope de 0.6 s por cuadro del constructor se avisa (antes solo desde 3 s)
  m771 m816 m827   check --maqueta respeta los tiempos de la maqueta propia; `fase` escribe su reloj; el espejo del temario
Uso: python3 scripts/pruebas/nucleo_ola7.py · exit 0 ok · 1 falla
"""
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(RAIZ, "scripts"))
import maqueta3d as M3  # noqa: E402
import maqueta_modulo as MM  # noqa: E402

F = []


def ok(cond, que):
    if not cond:
        F.append(que)
    return bool(cond)


motor = open(os.path.join(RAIZ, "video", "maqueta", "motor.js"), encoding="utf-8").read()
ok("function gemeloSombra(mat)" in motor and "uniforms: { uHund: mat.uniforms.uHund }" in motor, "sombras: el gemelo de profundidad comparte el uniforme uHund de su malla")
pase = motor[motor.index("function pasarSombras()"):motor.index("U_SOMBRA.tSombra.value = S.rt.depthTexture")]
ok(re.search(r"if \(\(M\.oficio \|\| 1\) >= 3\) \{", pase) and "} else scene.overrideMaterial = S.mat;" in pase,
   "sombras: el gemelo solo con oficio ≥ 3; con oficio 1 y 2, scene.overrideMaterial como siempre")
ok("for (const [o, mat0] of cambiados) o.material = mat0;" in pase, "sombras: cada malla recupera su material tras el pase")
ok(M3.OFICIO_MAX >= 3, "el oficio 3 existe")

# los avisos del núcleo
gob = {t for f_ in M3.vocabulario().values() if f_.get("clase") == "evento" for t, _ in MM.necesita_de(f_)}
ok("mapadato" in gob and any("no publica su estado" in a for a in MM.avisos_nucleo("pieza", "piezas", "mapadato")) == (not MM.RE_PUBLICA.search(MM.sin_comentarios(M3.cargar_texto(os.path.join(M3.MOTOR, "piezas", "mapadato.js")))) and not MM.RE_LEE_FASE.search(MM.sin_comentarios(M3.cargar_texto(os.path.join(M3.MOTOR, "piezas", "mapadato.js"))))),
   "m636: una pieza gobernada por un evento avisa si no publica ni lee su fase")
ok(not any("no publica su estado" in a for a in MM.avisos_nucleo("pieza", "piezas", "ruta")), "m636 (negativo): una pieza que ningún evento gobierna no avisa")
con_fases = [t for t in ("callecorte", "hidroelectrica", "casacorte") if any("cuadro.fases" in a for a in MM.avisos_nucleo("pieza", "piezas", t))]
ok(con_fases, "m831: leer ctx.cuadro.fases directamente avisa")
ok(MM.RE_PUBLICA.search("MAQ.PILA = { pilas: {} }") and MM.RE_PUBLICA.search("ctx.publicarCasas(id, l)") and MM.RE_LEE_FASE.search("const k = ctx.fase(p.id, 'llenar')")
   and not MM.RE_PUBLICA.search("const x = MAQ.PILA.pilas[id]"), "m636: qué cuenta como publicar y como leer una fase")
ok(MM.S_POR_CUADRO_TOPE == 0.6 < MM.S_POR_CUADRO_AVISO and "pasa el tope del constructor" in open(os.path.join(RAIZ, "scripts", "maqueta_modulo.py"), encoding="utf-8").read(),
   "m830: el tope de 0.6 s por cuadro se avisa")

src_mm = open(os.path.join(RAIZ, "scripts", "maqueta_modulo.py"), encoding="utf-8").read()
ok("propios_t = (m.get(\"_prueba\") or {}).get(\"tiempos\")" in src_mm, "m771: check --maqueta respeta los `_prueba.tiempos` de la maqueta propia")
fase_js = open(os.path.join(RAIZ, "video", "maqueta", "eventos", "fase.js"), encoding="utf-8").read()
ok("ctx.reloj(e.pieza, e.nombre, Math.min(t - e.t" in fase_js, "m816: el evento `fase` escribe también el reloj de su fase")
import video3d as V3  # noqa: E402
import serie as SR  # noqa: E402
ok(V3.SR_TEMARIO_PALABRAS == SR.TEMARIO_PALABRAS, "m827: el espejo SR_TEMARIO_PALABRAS de video3d.py es el de serie.py")

for x in F:
    print("FALLA", x)
print("nucleo_ola7: %s" % ("ok" if not F else "%d falla(s)" % len(F)))
sys.exit(1 if F else 0)
