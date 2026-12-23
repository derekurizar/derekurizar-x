#!/usr/bin/env python3
"""check_docs.py — la documentación que guía a los agentes no se rompe ni engorda (D0–D10).

CLAUDE.md lo carga cada agente de cada corrida: se mantiene corto (reglas, decisiones, una línea por flujo) y el
detalle vive en referencias/ y en .claude/. Este script comprueba que al moverlo no se perdió nada y que lo que se
cita existe.

  D0  ningún identificador del CLAUDE.md largo (congelado en scripts/pruebas/claude_md_identificadores.txt) se perdió:
      cada uno está en CLAUDE.md, referencias/, .claude/ o en el código (scripts/, Makefile), o en
      scripts/pruebas/claude_md_retirados.txt con su motivo. Lo que el código ya hace cumplir no necesita su prosa.
  D1  CLAUDE.md ≤ 2,400 palabras (lo recibe entero cada agente de cada corrida)
  D2  toda ruta citada en CLAUDE.md existe
  D3  toda sección citada («Sección» en `archivo.md`) existe, en CLAUDE.md, los comandos y los agentes
  D4  anclas: las reglas y decisiones que deben poder encontrarse con grep donde les toca (ANCLAS); el ancla de una
      regla con código (`\bH26\b`) también vale si la regla vive en scripts/ (su tabla sale de `<flujo>.py reglas`)
  D5  todo comando, agente, workflow y script aparece en referencias/mapa.md
  D6  ninguna guía describe un flujo retirado (/noticias, /semana) salvo para decir que se retiró
  D7  guías por modo: cada referencias/roles/<rol>/<modo>.md está citado en el núcleo del rol y cada archivo que citan
      el núcleo o los workflows (guia('rol', 'modo')) existe
  D8  todo comando con una parada del usuario (elegir_gancho, «el usuario elige», «pregunta al usuario»,
      AskUserQuestion…) cita referencias/fragmentos/preguntas.md: las decisiones se preguntan con AskUserQuestion,
      no en texto (usuario, 2026-12-07); una skill cuenta entera (su SKILL.md y sus archivos)
  D9  toda skill (.claude/skills/<nombre>/SKILL.md) lleva `name` igual a su carpeta y `description` de ≤ 1,024 caracteres,
      su SKILL.md no pasa de 500 líneas, los archivos de su carpeta que cita existen y no hay ninguno sin citar
  D10 techo de palabras: ninguna guía, comando, agente ni skill pasa de su techo (scripts/pruebas/guias_techo.txt, el
      tamaño que tenía al congelarse; un archivo nuevo, hasta 1,500). Las guías crecían sin tope (de 50 mil a 237 mil
      palabras en dos meses) porque añadir una línea nunca fallaba: ahora entra una línea y sale otra. Subir un techo
      es un acto aparte que queda en el diff (--techo); --techos baja los de las guías que encogieron.

Uso:
  python3 scripts/check_docs.py                      corre D0–D10 (exit 1 con fallas)
  python3 scripts/check_docs.py --techos             baja el techo de cada guía que encogió y anota las nuevas (nunca sube)
  python3 scripts/check_docs.py --techo RUTA N       fija el techo de una guía en N palabras (subirlo es una decisión)
  python3 scripts/check_docs.py --pesos [N]          las N guías más largas con su techo (por defecto 25)
  python3 scripts/check_docs.py --congelar ARCHIVO   escribe la lista de identificadores de ARCHIVO (el CLAUDE.md largo)
  python3 scripts/check_docs.py --faltan             lista los identificadores de D0 que no están en ninguna parte
  python3 scripts/check_docs.py --raiz DIR           otra raíz (pruebas)
"""
import argparse
import glob
import os
import re
import sys

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PALABRAS_MAX = 2400
CONGELADOS = "scripts/pruebas/claude_md_identificadores.txt"
RETIRADOS = "scripts/pruebas/claude_md_retirados.txt"
TECHOS = "scripts/pruebas/guias_techo.txt"
TECHO_NUEVO = 1500   # palabras que puede traer una guía que todavía no tiene techo
HOLGURA = 5          # palabras sobre el techo que no fallan: cambiar una ruta o una bandera no obliga a contar sílabas
                     # (el techo es fijo, así que la holgura no se acumula)
# el índice (lo exige D5 con cada script nuevo) y el historial (no lo lee ningún agente) no llevan techo
SIN_TECHO = ("referencias/mapa.md", "referencias/historial.md")
FLUJOS_RETIRADOS = ("noticias", "semana")
PREGUNTAS = "referencias/fragmentos/preguntas.md"
# lo que delata una parada del usuario en un comando (D8)
PARADA = re.compile(r"elegir_(?:gancho|cierre|estilo)|AskUserQuestion|[Ee]l usuario elige|[Pp]regunta\s+(?:al\s+usuario|siempre)|"
                    r"\b[Pp]regunta\s+(?:si|qué|cuál)\b|pregúntale|[Mm]uéstrale|[Ee]nséñale|[Ee]spera su sí")
GATE = re.compile(r"\b(?:[A-Z]{1,2}3?[A-Z]?-?C?\d{1,2}[a-z]?)\b")
# (expresión regular, archivo donde tiene que estar): lo que un agente busca con grep cuando duda de una regla
ANCLAS = [
    (r"en suma", "CLAUDE.md"),
    (r"no_confirmada", "CLAUDE.md"),
    (r"elige el gancho y el cierre", "CLAUDE.md"),
    (r"nunca anuncia", "referencias/promesas.md"),
    (r"\bP6\b", "referencias/promesas.md"),
    (r"bisagra", "referencias/promesas.md"),
    (r"\bR14\b", "referencias/ganchos.md"),
    (r"\bR5\b.*6 s", "referencias/ganchos.md"),
    (r"\bF9\b", "referencias/cierres.md"),
    (r"El Faraon 4", "referencias/flujo-video.md"),
    (r"\bV13\b", "referencias/flujo-video.md"),
    (r"\bV16\b", "referencias/flujo-video.md"),
    (r"\bV25\b", "referencias/flujo-video.md"),
    (r"\bV26\b", "referencias/flujo-video.md"),
    (r"CAMARA_QUIETA", "referencias/flujo-video.md"),
    (r"\bH12\b", "referencias/flujo-historia.md"),
    (r"\bH25\b", "referencias/flujo-historia.md"),
    (r"\bH26\b", "referencias/flujo-historia.md"),
    (r"\bH7b\b", "referencias/flujo-historia.md"),
    (r"\bH8m\b", "referencias/flujo-historia.md"),
    (r"legado", "referencias/flujo-historia.md"),
    (r"`vias`", "referencias/flujo-historia.md"),
    (r"\bSE9\b", "referencias/flujo-serie.md"),
    (r"\bSE14\b", "referencias/flujo-serie.md"),
    (r"\bSE15\b", "referencias/flujo-serie.md"),
    (r"\bSE17\b", "referencias/flujo-serie.md"),
    (r"fijada en mi perfil", "referencias/flujo-serie.md"),
    (r"\bE3\b", "referencias/flujo-explica.md"),
    (r"«Ejemplo»", "referencias/flujo-explica.md"),
    (r"\bS1\b", "referencias/flujo-sabias.md"),
    (r"\bD1\b", "referencias/flujo-departamento.md"),
    (r"\bCG1\b", "referencias/flujo-congreso.md"),
    (r"\bXH1\b", "referencias/flujo-express-historia.md"),
    (r"\bCA1\b", "referencias/flujo-carrusel.md"),
    (r"\bAN1\b", "referencias/flujo-analisis.md"),
    (r"\bAG1\b", "referencias/flujo-agenda.md"),
    (r"19:30", "referencias/flujo-agenda.md"),
    (r"\bMV8\b", "referencias/flujo-mesa.md"),
    (r"\bMV1\b", "referencias/flujo-mesa.md"),
    (r"--workers 1", "referencias/flujo-mesa.md"),
    (r"[Rr]epliegue", "referencias/flujo-mesa.md"),
    (r"\bYT13\b", "referencias/flujo-youtube.md"),
    (r"montaje\.json", "referencias/flujo-youtube.md"),
    (r"\bC3D1\b", "referencias/flujo-video3d.md"),
    (r"[Uu]n estilo por mundo", "referencias/flujo-video3d.md"),   # antes «un solo estilo por video» (usuario, 2026-11-16)
    (r"\bM3D1\b", "referencias/diseno/maqueta3d.md"),
    (r"Noche", "referencias/diseno/sistema.md"),
    (r"generations_count", "referencias/fragmentos/voz-mcp.md"),
    (r"--nodos", "referencias/fragmentos/voz-mcp.md"),
    (r"\bI1\b", "referencias/flujo-investigacion.md"),
    (r"AskUserQuestion", PREGUNTAS),
]


def leer(ruta):
    try:
        with open(ruta, encoding="utf-8") as f:
            return f.read()
    except (OSError, UnicodeDecodeError):
        return ""


def identificadores(texto):
    """Lo que un agente buscaría con grep: los tramos entre comillas invertidas de una sola palabra y los códigos de gate."""
    ids = set()
    for t in re.findall(r"`([^`\n]+)`", texto):
        t = t.strip()
        if t and " " not in t and len(t) >= 3:
            ids.add(t)
    ids.update(GATE.findall(texto))
    return ids


def docs(raiz):
    """Todo el texto donde un identificador puede vivir: CLAUDE.md, referencias/ y .claude/ (comandos, agentes, skills, reglas por ruta, workflows)."""
    rutas = [os.path.join(raiz, "CLAUDE.md")]
    for base in ("referencias", os.path.join(".claude", "commands"), os.path.join(".claude", "agents"), os.path.join(".claude", "skills"),
                 os.path.join(".claude", "rules"), os.path.join(".claude", "workflows")):
        for d, _, fs in os.walk(os.path.join(raiz, base)):
            rutas += [os.path.join(d, f) for f in fs if f.endswith((".md", ".js", ".json"))]
    return {os.path.relpath(r, raiz): leer(r) for r in sorted(rutas)}


def codigo(raiz):
    """El texto del código donde una regla puede vivir sin su prosa: scripts/ (sin las pruebas) y el Makefile."""
    rutas = [os.path.join(raiz, "Makefile")]
    for ext in ("*.py", "*.js", "*.sh", os.path.join("reglas", "*.json")):   # scripts/reglas/: el registro de las reglas
        rutas += glob.glob(os.path.join(raiz, "scripts", ext))
    return "\n".join(leer(r) for r in sorted(rutas))


def retirados(raiz):
    """identificador → motivo (una línea `identificador<TAB>motivo`; # comenta)."""
    r = {}
    for l in leer(os.path.join(raiz, RETIRADOS)).split("\n"):
        if l.strip() and not l.startswith("#"):
            k, _, v = l.partition("\t")
            r[k.strip()] = v.strip()
    return r


def d0(raiz, D):
    lista = [l.strip() for l in leer(os.path.join(raiz, CONGELADOS)).split("\n") if l.strip() and not l.startswith("#")]
    if not lista:
        return ["D0 falta %s (python3 scripts/check_docs.py --congelar <CLAUDE.md largo>)" % CONGELADOS], []
    todo = "\n".join(D.values()) + "\n" + codigo(raiz)
    fuera = retirados(raiz)
    faltan = [i for i in lista if i not in todo and i not in fuera]
    sin_motivo = [i for i, m in fuera.items() if not m]
    f = []
    if faltan:
        f.append("D0 %d identificador(es) del CLAUDE.md anterior no están en CLAUDE.md, referencias/, .claude/ ni scripts/: %s%s"
                 % (len(faltan), ", ".join(faltan[:12]), " …" if len(faltan) > 12 else ""))
    if sin_motivo:
        f.append("D0 %s: identificador(es) sin motivo: %s" % (RETIRADOS, ", ".join(sin_motivo[:8])))
    return f, faltan


def d1(D):
    n = len(D.get("CLAUDE.md", "").split())
    return ["D1 CLAUDE.md tiene %d palabras (máximo %d): lo nuevo va a la guía de su flujo o a referencias/mapa.md" % (n, PALABRAS_MAX)] if n > PALABRAS_MAX else []


def existe(raiz, t):
    bases = ("", "referencias", "scripts", os.path.join(".claude", "commands"), os.path.join(".claude", "workflows"), os.path.join(".claude", "agents"))
    return any(os.path.exists(os.path.join(raiz, b, t)) for b in bases)


def d2(raiz, D):
    f = []
    for t in sorted(set(re.findall(r"`([^`\n]+)`", D.get("CLAUDE.md", "")))):
        t = t.strip().replace("\\|", "|")
        if " " in t or re.search(r"[<>*{}…|$]|N\b", t) or t.startswith(("/", "--", "http")):
            continue
        ruta = t.rstrip("/")
        con_barra = "/" in ruta
        es_archivo = re.search(r"\.(md|py|js|sh|json|html|css)$", ruta)
        if not con_barra and not (es_archivo and (ruta.startswith("flujo-") or ruta.endswith((".py", ".sh")))):
            continue
        if con_barra and not (es_archivo or t.endswith("/")):
            continue
        if not existe(raiz, ruta):
            f.append("D2 CLAUDE.md cita `%s`, que no existe" % t)
    return f


def d3(raiz, D):
    f = []
    for nombre, texto in D.items():
        if not (nombre == "CLAUDE.md" or nombre.startswith((os.path.join(".claude", "commands"), os.path.join(".claude", "agents")))):
            continue
        for sec, arch in re.findall(r"«([^»\n]{3,60})» (?:en|de|del) `([^`\n]+\.md)`", texto):
            arch = arch.strip()
            ruta = next((os.path.join(raiz, b, arch) for b in ("", "referencias", os.path.join("referencias", "roles")) if os.path.isfile(os.path.join(raiz, b, arch))), None)
            if not ruta:
                continue   # un archivo de sesión (caption.md, plano.md): no es una guía
            cuerpo = leer(ruta)
            titulos = [l for l in cuerpo.split("\n") if l.startswith("#") or l.lstrip("-> ").startswith("**")]
            if not any(sec.lower() in l.lower() for l in titulos):
                f.append("D3 %s cita «%s» en `%s`, y esa sección no existe" % (nombre, sec, arch))
    return f


def d4(raiz):
    f = []
    cod = None
    for patron, arch in ANCLAS:
        if re.search(patron, leer(os.path.join(raiz, arch))):
            continue
        if re.fullmatch(r"\\b[A-Za-z0-9]+\\b", patron):   # una regla con código: basta con que viva en el código
            cod = codigo(raiz) if cod is None else cod
            if re.search(patron, cod):
                continue
        f.append("D4 falta el ancla /%s/ en %s" % (patron, arch))
    return f


def con_techo(raiz):
    """ruta relativa → palabras de cada archivo que lleva techo: referencias/, comandos, agentes y skills (.md)."""
    out = {}
    for base in ("referencias", os.path.join(".claude", "commands"), os.path.join(".claude", "agents"), os.path.join(".claude", "skills"),
                 os.path.join(".claude", "rules")):
        for d, _, fs in os.walk(os.path.join(raiz, base)):
            for x in fs:
                rel = os.path.relpath(os.path.join(d, x), raiz).replace(os.sep, "/")
                if x.endswith(".md") and rel not in SIN_TECHO:
                    out[rel] = len(leer(os.path.join(d, x)).split())
    return out


def techos(raiz):
    t = {}
    for l in leer(os.path.join(raiz, TECHOS)).split("\n"):
        if l.strip() and not l.startswith("#"):
            k, _, v = l.partition("\t")
            if v.strip().isdigit():
                t[k.strip()] = int(v)
    return t


def escribir_techos(raiz, t):
    with open(os.path.join(raiz, TECHOS), "w", encoding="utf-8") as f:
        f.write("# Techo de palabras de cada guía, comando, agente y skill (D10 de scripts/check_docs.py): ruta<TAB>palabras.\n"
                "# Lo escribe check_docs.py: --techos solo baja (y anota las nuevas); --techo RUTA N lo fija a propósito.\n")
        f.write("".join("%s\t%d\n" % kv for kv in sorted(t.items())))


def d10(raiz):
    t = techos(raiz)
    if not t:
        return ["D10 falta %s (python3 scripts/check_docs.py --techos)" % TECHOS]
    f = []
    for rel, n in sorted(con_techo(raiz).items()):
        tope = t.get(rel, TECHO_NUEVO)
        if n > tope + (HOLGURA if rel in t else 0):
            f.append("D10 %s tiene %d palabras (techo %d%s): quita o funde %d palabras; lo que el código ya comprueba no necesita "
                     "su prosa, y el historial va a referencias/historial.md. Si de verdad debe crecer: check_docs.py --techo %s %d"
                     % (rel, n, tope, "" if rel in t else ", el de una guía nueva", n - tope, rel, n))
    return f


def skills(raiz):
    return sorted(os.path.basename(os.path.dirname(r)) for r in glob.glob(os.path.join(raiz, ".claude", "skills", "*", "SKILL.md")))


def d5(raiz):
    mapa = leer(os.path.join(raiz, "referencias", "mapa.md"))
    if not mapa:
        return ["D5 falta referencias/mapa.md"]
    f = ["D5 skill %s no aparece en referencias/mapa.md" % s for s in skills(raiz) if ".claude/skills/%s/" % s not in mapa]
    grupos = (("comando", os.path.join(".claude", "commands", "*.md")), ("agente", os.path.join(".claude", "agents", "*.md")),
              ("workflow", os.path.join(".claude", "workflows", "*.js")), ("script", os.path.join("scripts", "*.py")),
              ("script", os.path.join("scripts", "*.js")), ("script", os.path.join("scripts", "*.sh")))
    for tipo, patron in grupos:
        for r in sorted(glob.glob(os.path.join(raiz, patron))):
            base = os.path.basename(r)
            nombre = base if tipo in ("script", "workflow") else base[:-3]
            # los agentes se listan también agrupados: `hilo-*.md`, `noticias-{a,b}.md`
            grupo = tipo == "agente" and re.search(r"%s-(\*|\{[^}]*%s[^}]*\})" % (re.escape(nombre.split("-")[0]), re.escape(nombre.split("-", 1)[-1])), mapa)
            if nombre not in mapa and not grupo:
                f.append("D5 %s %s no aparece en referencias/mapa.md" % (tipo, base))
    return f


def d6(D):
    f = []
    patron = re.compile(r"(?<![\w.])/(%s)\b(?![./\w-])" % "|".join(FLUJOS_RETIRADOS))
    for nombre, texto in D.items():
        for n, l in enumerate(texto.split("\n"), 1):
            if patron.search(l) and not re.search(r"retir|histórico", l, re.I):
                f.append("D6 %s:%d describe un flujo retirado (/%s)" % (nombre, n, patron.search(l).group(1)))
    return f


def d7(raiz, D):
    f = []
    roles = os.path.join(raiz, "referencias", "roles")
    for d in sorted(glob.glob(os.path.join(roles, "*", ""))):
        rol = os.path.basename(d.rstrip(os.sep))
        nucleo = leer(os.path.join(roles, rol + ".md"))
        if not nucleo:
            f.append("D7 referencias/roles/%s/ no tiene su núcleo referencias/roles/%s.md" % (rol, rol))
            continue
        for m in sorted(glob.glob(os.path.join(d, "*.md"))):
            if os.path.basename(m) not in nucleo:
                f.append("D7 referencias/roles/%s/%s no está citado en el núcleo del rol" % (rol, os.path.basename(m)))
        for cita in set(re.findall(r"`(?:referencias/roles/%s/)?([a-z0-9-]+\.md)`" % re.escape(rol), nucleo)):
            if cita != rol + ".md" and re.search(r"roles/%s/`|`referencias/roles/%s/%s`" % (re.escape(rol), re.escape(rol), re.escape(cita)), nucleo) \
                    and not os.path.isfile(os.path.join(d, cita)) and not existe(raiz, cita):
                f.append("D7 el núcleo de %s cita %s, que no existe en referencias/roles/%s/" % (rol, cita, rol))
    for nombre, texto in D.items():
        if not nombre.endswith(".js"):
            continue
        for rol, modos in re.findall(r"guia\('([a-z-]+)'((?:,\s*'[a-z0-9-]+')+)\)", texto):
            for modo in re.findall(r"'([a-z0-9-]+)'", modos):
                if not os.path.isfile(os.path.join(roles, rol, modo + ".md")):
                    f.append("D7 %s pide guia('%s', '%s') y referencias/roles/%s/%s.md no existe" % (nombre, rol, modo, rol, modo))
    return f


def d8(D):
    f = []
    por_skill = {}   # una skill se lee por partes: vale que cualquiera de sus archivos cite preguntas.md
    for nombre, texto in sorted(D.items()):
        if nombre.startswith(os.path.join(".claude", "skills") + os.sep):
            por_skill.setdefault(nombre.split(os.sep)[2], []).append(texto)
    for s, textos in por_skill.items():
        m = PARADA.search("\n".join(textos))
        if m and "fragmentos/preguntas.md" not in "\n".join(textos):
            f.append("D8 la skill %s tiene una parada del usuario («%s») y no cita %s" % (s, m.group(0), PREGUNTAS))
    for nombre, texto in sorted(D.items()):
        if not (nombre.startswith(os.path.join(".claude", "commands") + os.sep) and nombre.endswith(".md")):
            continue
        m = PARADA.search(texto)
        if m and PREGUNTAS not in texto and "fragmentos/preguntas.md" not in texto:
            f.append("D8 %s tiene una parada del usuario («%s») y no cita %s (se pregunta con AskUserQuestion)"
                     % (nombre, m.group(0), PREGUNTAS))
    return f


def d9(raiz):
    f = []
    for s in skills(raiz):
        base = os.path.join(raiz, ".claude", "skills", s)
        texto = leer(os.path.join(base, "SKILL.md"))
        cab = re.match(r"---\n(.*?)\n---\n", texto, re.S)
        campos = dict(re.findall(r"^([a-z-]+):\s*(.+)$", cab.group(1), re.M)) if cab else {}
        if campos.get("name") != s:
            f.append("D9 skill %s: `name` es el nombre de su carpeta" % s)
        if not 0 < len(campos.get("description", "")) <= 1024:
            f.append("D9 skill %s: `description` va de 1 a 1,024 caracteres" % s)
        if texto.count("\n") > 500:
            f.append("D9 skill %s: SKILL.md pasa de 500 líneas (el detalle va a sus archivos)" % s)
        propios = {os.path.relpath(os.path.join(d, x), base) for d, _, fs in os.walk(base) for x in fs if not x.startswith(".")} - {"SKILL.md"}
        citados = {c for c in re.findall(r"`([\w./-]+\.\w+)`", texto) if c.split("/")[0] in {p.split(os.sep)[0] for p in propios} | {"fases"}}
        f += ["D9 skill %s cita %s, que no existe" % (s, c) for c in sorted(citados - propios)]
        f += ["D9 skill %s: %s no está citado en SKILL.md" % (s, p) for p in sorted(propios - citados)]
    return f


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--congelar", metavar="ARCHIVO", help="escribe la lista de identificadores de ese CLAUDE.md")
    ap.add_argument("--faltan", action="store_true", help="lista los identificadores de D0 que faltan, uno por línea")
    ap.add_argument("--techos", action="store_true", help="baja el techo de las guías que encogieron y anota las nuevas (nunca sube)")
    ap.add_argument("--techo", nargs=2, metavar=("RUTA", "N"), help="fija el techo de una guía en N palabras")
    ap.add_argument("--pesos", nargs="?", const=25, type=int, metavar="N", help="las N guías más largas con su techo")
    ap.add_argument("--raiz", default=RAIZ)
    a = ap.parse_args()
    raiz = os.path.abspath(a.raiz)
    if a.techos or a.techo:
        t, ahora = techos(raiz), con_techo(raiz)
        if a.techo:
            rel, n = a.techo[0].replace(os.sep, "/"), a.techo[1]
            if rel not in ahora or not n.isdigit():
                print("FALLA  --techo RUTA N: %s no es una guía con techo, o %r no es un número" % (rel, n))
                return 2
            print("techo de %s: %s → %s palabras (tiene %d)" % (rel, t.get(rel, "nuevo"), n, ahora[rel]))
            t[rel] = int(n)
        else:
            bajan = {k: v for k, v in ahora.items() if k in t and v < t[k]}
            nuevas = {k: v for k, v in ahora.items() if k not in t}
            quitadas = [k for k in t if k not in ahora]
            # la primera vez se congela lo que hay; después, una guía nueva entra con su tamaño solo hasta TECHO_NUEVO
            primera = not t
            t = {k: min(t.get(k, v if primera else max(TECHO_NUEVO, 0)), v) for k, v in ahora.items()}
            print("techos: %d guías · %d bajaron (−%d palabras) · %d nuevas · %d ya no existen" % (
                len(t), len(bajan), sum(techos(raiz)[k] - v for k, v in bajan.items()), len(nuevas), len(quitadas)))
        escribir_techos(raiz, t)
        return 0
    if a.pesos:
        t, ahora = techos(raiz), con_techo(raiz)
        for rel, n in sorted(ahora.items(), key=lambda kv: -kv[1])[:a.pesos]:
            print("%6d  techo %6s  %s" % (n, t.get(rel, "nuevo"), rel))
        print("[pesos] %d guías · %d palabras en total (techo total %d)" % (len(ahora), sum(ahora.values()), sum(t.get(k, v) for k, v in ahora.items())))
        return 0
    if a.congelar:
        ids = sorted(identificadores(leer(a.congelar)))
        if not ids:
            print("FALLA  %s no trae identificadores" % a.congelar)
            return 2
        destino = os.path.join(raiz, CONGELADOS)
        with open(destino, "w", encoding="utf-8") as f:
            f.write("# Identificadores del CLAUDE.md largo (2026-11-14), congelados para D0 de scripts/check_docs.py.\n")
            f.write("\n".join(ids) + "\n")
        print("escrito %s (%d identificadores)" % (CONGELADOS, len(ids)))
        return 0
    D = docs(raiz)
    f0, faltan = d0(raiz, D)
    if a.faltan:
        print("\n".join(faltan))
        return 1 if faltan else 0
    fallas = f0 + d1(D) + d2(raiz, D) + d3(raiz, D) + d4(raiz) + d5(raiz) + d6(D) + d7(raiz, D) + d8(D) + d9(raiz) + d10(raiz)
    for x in fallas:
        print("FALLA  " + x)
    print("[check_docs] %d falla(s) · CLAUDE.md %d palabras" % (len(fallas), len(D.get("CLAUDE.md", "").split())))
    return 1 if fallas else 0


if __name__ == "__main__":
    sys.exit(main())
