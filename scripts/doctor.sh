#!/usr/bin/env bash
# Hilos · doctor: comprueba el entorno y reporta OK / AVISO / ERROR.
#
# Uso: bash scripts/doctor.sh [--voz]   (--voz: antes de una corrida con voz real; sin whisper la escucha V11 es ERROR, m313)
# Salida: 0 si no hay ERROR (los AVISO no fallan) · 1 con algún ERROR
set -u
VOZ_DOCTOR=0; [[ "${1:-}" == "--voz" ]] && VOZ_DOCTOR=1
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RAIZ"
ERRORES=0; AVISOS=0
ok()    { printf 'OK     %s\n' "$*"; }
aviso() { printf 'AVISO  %s\n' "$*"; AVISOS=$((AVISOS+1)); }
error() { printf 'ERROR  %s\n' "$*"; ERRORES=$((ERRORES+1)); }
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT

# node ≥ 22: lo pide HyperFrames, que dibuja la mesa de archivo (/historia, /serie, /explica, /video, /departamento, /sabias,
# /congreso), el 16:9 de /youtube-long y la maqueta 3D; el mínimo va en scripts/versiones.py (NODE_MIN). Las tarjetas de
# /hilo y /dato (Playwright) andan con 20, pero casi ningún video sale sin la mesa: por debajo de 22 es un ERROR.
NODE_MIN="$(python3 scripts/versiones.py node 2>/dev/null || echo 22)"
if command -v node >/dev/null; then
  NV="$(node --version | sed 's/^v//')"; NMAJ="${NV%%.*}"
  if [[ "$NMAJ" -ge "$NODE_MIN" ]]; then ok "node $NV (≥ $NODE_MIN: la mesa de archivo con HyperFrames)"
  else error "node $NV: se necesita ≥ $NODE_MIN (HyperFrames dibuja la mesa de archivo de /historia, /serie, /explica, /video, /departamento, /sabias y /congreso, el 16:9 de /youtube-long y la maqueta 3D; con 20–21 solo salen las tarjetas de /hilo y /dato)"; fi
else
  error "node no está instalado"
fi

# playwright
if node -e "require('playwright')" >/dev/null 2>&1; then
  PV="$(node -e "console.log(require('playwright/package.json').version)" 2>/dev/null || echo '?')"
  ok "playwright $PV disponible (node -e \"require('playwright')\")"
else
  error "playwright no se puede cargar: corre npm install (y npx playwright install chromium)"
fi

# python3 ≥ 3.9
if command -v python3 >/dev/null; then
  PYV="$(python3 -c 'import sys; print("%d.%d.%d" % sys.version_info[:3])')"
  if python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)'; then ok "python3 $PYV (≥ 3.9)"; else error "python3 $PYV: se necesita ≥ 3.9"; fi
else
  error "python3 no está instalado"
fi

# tipografías
FALTAN=""
for f in archivo-var.woff2 archivo-wdth.woff2 instrument-serif-400.woff2 instrument-serif-400i.woff2 jetbrains-mono-var.woff2; do
  [[ -s "design/fonts/$f" ]] || FALTAN="$FALTAN $f"
done
if [[ -z "$FALTAN" ]]; then ok "design/fonts/: los 5 woff2 presentes"; else error "design/fonts/: faltan$FALTAN"; fi

# render de prueba (plantilla cifra + checks R1–R6)
if [[ $ERRORES -eq 0 ]]; then
  if python3 scripts/nuevo_visual.py cifra "$TMP/t.html" >"$TMP/render.log" 2>&1 && node scripts/render.js "$TMP/t.html" --check >>"$TMP/render.log" 2>&1; then
    ok "render de prueba (cifra → PNG + checks R1–R6)"
  else
    error "render de prueba falló:"; sed 's/^/       /' "$TMP/render.log" | tail -8
  fi
else
  aviso "render de prueba omitido (hay errores previos)"
fi

# poppler: pdftotext (el texto de un PDF) y pdftoppm (la página de un documento como imagen)
if command -v pdftotext >/dev/null; then ok "pdftotext ($(pdftotext -v 2>&1 | head -1))"; else aviso "falta pdftotext (brew install poppler): make pdf no funcionará"; fi
if command -v pdftoppm >/dev/null; then ok "pdftoppm (la página de un documento como imagen: la pieza «documento» de la mesa y historia.py pagina)"; else aviso "falta pdftoppm (brew install poppler): la mesa dibuja los documentos sin la imagen de su página y historia.py pagina no funcionará"; fi
# swiftc: compila scripts/caras.swift (Vision de macOS) la primera vez que historia.py focos busca las caras de una foto
if command -v swiftc >/dev/null; then ok "swiftc (las caras de las fotos con Vision: historia.py focos)"; else aviso "sin swiftc (xcode-select --install): historia.py focos no detecta caras y los retratos se encuadran sin el foco de la cara"; fi

# /video: ffmpeg/ffprobe, los agentes, el workflow, el comando, las plantillas verticales, la música y los efectos fijos
if command -v ffmpeg >/dev/null && command -v ffprobe >/dev/null; then ok "ffmpeg y ffprobe ($(ffmpeg -version | head -1 | cut -d' ' -f1-3))"; else aviso "falta ffmpeg (brew install ffmpeg): /video no funcionará"; fi
if [[ -s design/iconos/catalogo.json ]]; then ok "design/iconos/: biblioteca fija de iconos ($(python3 -c "import json; print(len(json.load(open('design/iconos/catalogo.json'))['iconos']))") iconos)"; else aviso "falta design/iconos/catalogo.json (make iconos): /video no podrá usar iconos"; fi
# m309/m313: la escucha V11 (whisper.cpp) se salta EN SILENCIO si falta el binario o el modelo, así que aquí se avisa
# fuerte (y se repite al final); con --voz (make doctor VOZ=1, antes de una corrida con voz real) es ERROR. Un modelo
# cortado (una descarga interrumpida) es siempre ERROR: whisper-cli falla con él.
WH_MODELO="${HILOS_WHISPER:-sesiones/_descargas/whisper/ggml-small.bin}"; WH_TAM=487601967; WH_FALTA=""; WH_MSG=""
if ! command -v whisper-cli >/dev/null; then WH_FALTA="whisper-cli"; fi
if [[ ! -s "$WH_MODELO" ]]; then WH_FALTA="${WH_FALTA:+$WH_FALTA y }el modelo $WH_MODELO"
else
  WH_B="$(stat -f%z "$WH_MODELO" 2>/dev/null || stat -c%s "$WH_MODELO" 2>/dev/null || echo 0)"
  if [[ -z "${HILOS_WHISPER:-}" && "$WH_B" -ne "$WH_TAM" ]] || [[ "$WH_B" -lt 10000000 ]]; then
    error "el modelo de whisper $WH_MODELO pesa $WH_B bytes (va $WH_TAM): descarga cortada; bórralo y corre make whisper"; WH_FALTA="${WH_FALTA:+$WH_FALTA y }un modelo sano"
    WH_MSG="el modelo $WH_MODELO está cortado: la escucha V11 fallará (bórralo y corre make whisper)"
  fi
fi
if [[ -z "$WH_FALTA" ]]; then ok "whisper-cli y su modelo (escucha V11 de /video y de toda la mesa)"
else
  [[ -n "$WH_MSG" ]] || WH_MSG="FALTA $WH_FALTA: la escucha V11 se SALTARÁ en toda corrida con voz real (brew install whisper-cpp && make whisper)"
  if [[ "${VOZ_DOCTOR:-0}" == 1 ]]; then error "$WH_MSG"; elif [[ "$WH_FALTA" != *"modelo sano"* ]]; then aviso "$WH_MSG"; fi
fi
for f in scripts/video.py scripts/numeros_es.py scripts/video_grabar.js scripts/video_animar.js video/escena.html video/cierre.html video/golpe.html video/gancho.html video/comun.css video/comun.js video/explica.html video/animaciones/catalogo.json video/animaciones/cadena.js scripts/animaciones.py video/animar.js .claude/agents/video-gancho.md referencias/roles/video-gancho.md referencias/ganchos.md referencias/cierres.md .claude/agents/video-guionista.md .claude/agents/video-critico.md .claude/agents/video-animador.md referencias/roles/video-animador.md .claude/workflows/video.js .claude/commands/video.md referencias/roles/video-guionista.md referencias/roles/video-critico.md referencias/flujo-video.md design/musica/catalogo.json design/sfx/catalogo.json sesiones/_fixture_video/guion.json sesiones/_fixture_video/ganchos.json sesiones/_fixture_video/seleccion.json; do
  [[ -s "$f" ]] || aviso "falta $f (/video no estará disponible)"
done
# /historia: script, página de escena, agentes, workflow, comando, guías y maqueta (usa la voz, la música, los efectos, las
# tarjetas y la biblioteca de animaciones de /video); pdftotext para leer fuentes en PDF
for f in scripts/historia.py scripts/fuentes_web.py video/historia.html video/noticia.html video/animaciones/cronologia.js .claude/agents/historia-editor.md .claude/agents/historia-investigador.md .claude/agents/historia-verificador.md .claude/agents/historia-guionista.md .claude/agents/historia-oyente.md .claude/workflows/historia.js .claude/skills/historia/SKILL.md referencias/flujo-historia.md referencias/roles/historia-editor.md referencias/roles/historia-investigador.md referencias/roles/historia-verificador.md referencias/roles/historia-guionista.md referencias/roles/historia-oyente.md sesiones/_fixture_historia/guion.json sesiones/_fixture_historia/encuadre.json; do
  [[ -s "$f" ]] || aviso "falta $f (/historia no estará disponible)"
done
command -v pdftotext >/dev/null || aviso "falta pdftotext (brew install poppler): /historia no podrá leer fuentes en PDF"
# /youtube-long: script, páginas 16:9 (escenario y miniatura), agente, workflow, comando, guías y maqueta (usa la voz, la
# música, los efectos y las páginas de escena de /video y /historia)
HFV="$(python3 scripts/versiones.py hf 2>/dev/null || true)"; GSAPV="$(python3 scripts/versiones.py gsap 2>/dev/null || true)"; THREEV="$(python3 scripts/versiones.py three 2>/dev/null || true)"
for f in scripts/youtube.py scripts/youtube_hf.py scripts/mesa.py scripts/video_hf.py scripts/versiones.py "design/vendor/gsap-${GSAPV}.min.js" referencias/flujo-mesa.md .claude/workflows/plano.js .claude/agents/video-realizador.md referencias/roles/video-realizador.md video/escenario.html video/miniatura.html .claude/agents/youtube-editor.md .claude/agents/youtube-realizador.md .claude/workflows/youtube.js .claude/commands/youtube-long.md referencias/flujo-youtube.md referencias/roles/youtube-editor.md referencias/roles/youtube-realizador.md design/mapas/paises-50m.json design/grano-mesa.png sesiones/_fixture_youtube/montaje.json sesiones/_fixture_youtube/serie/serie.json; do
  [[ -s "$f" ]] || aviso "falta $f (/youtube-long no estará disponible)"
done
# HyperFrames dibuja y renderiza la mesa de archivo (el vertical de /historia, /serie, /explica, /video, /departamento, /sabias
# y /congreso, y el 16:9 de /youtube-long) y la maqueta 3D. Pide Node ≥ NODE_MIN; las versiones de HyperFrames, GSAP y
# three.js van fijadas en scripts/versiones.py, y solo ahí.
if [[ -z "$HFV" ]]; then error "scripts/versiones.py no dice la versión de HyperFrames (python3 scripts/versiones.py hf)"
elif [[ "${NMAJ:-0}" -ge "$NODE_MIN" ]] && npx --yes "hyperframes@${HFV}" --version >/dev/null 2>&1; then ok "hyperframes ${HFV} (la mesa de archivo: vertical y 16:9; la maqueta 3D)"
else aviso "sin hyperframes ${HFV} o node < ${NODE_MIN}: la mesa de archivo no podrá dibujar ni renderizar (/historia, /serie, /explica, /video, /departamento, /sabias, /congreso, /youtube-long) ni la maqueta 3D (npx --yes hyperframes@${HFV} --version)"; fi
# /video-3d y la maqueta 3D: scripts, motor three.js vendorizado, set de geodatos, guías y maqueta de prueba; Blender solo
# hace falta para los estilos arquitecto, diorama y papel
for f in scripts/video3d.py scripts/maqueta3d.py scripts/build_set3d.py video/maqueta/motor.js video/maqueta/capa.js video/maqueta/plantilla.html "design/vendor/three-${THREEV}/three.module.js" design/sets3d/estilos.json design/sets3d/guatemala/relieve.png design/sets3d/guatemala/lugares.json referencias/flujo-video3d.md referencias/diseno/maqueta3d.md .claude/commands/video-3d.md sesiones/_fixture_video3d/guion.json; do
  [[ -s "$f" ]] || aviso "falta $f (/video-3d no estará disponible)"
done
if [[ -x "${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}" ]] || command -v blender >/dev/null; then ok "Blender (estilos arquitecto, diorama y papel de la maqueta 3D)"; else aviso "sin Blender: la maqueta 3D solo podrá usar los estilos de three.js (noche, color, contorno, voxel, plano)"; fi
# /explica: script, pizarra, semilla de animación, agentes, workflow, comando, guías y maqueta (usa la voz, la música, los
# efectos, el render y la lectura de fuentes de /video y /historia)
for f in scripts/explica.py video/cuenta.html video/animaciones/bola-nieve.js .claude/agents/explica-editor.md .claude/agents/explica-investigador.md .claude/agents/explica-verificador.md .claude/agents/explica-guionista.md .claude/workflows/explica.js .claude/commands/explica.md referencias/flujo-explica.md referencias/roles/explica-editor.md referencias/roles/explica-investigador.md referencias/roles/explica-verificador.md referencias/roles/explica-guionista.md sesiones/_fixture_explica/guion.json sesiones/_fixture_explica/encuadre.json; do
  [[ -s "$f" ]] || aviso "falta $f (/explica no estará disponible)"
done
# /congreso: script, escena hemiciclo, captura del sitio, padrón, comando, guía y maqueta (sin agentes propios: la sesión
# captura con Chrome y escribe el guion; usa la voz, la música, los efectos y el render de /video y las escenas de /historia)
for f in scripts/congreso.py video/hemiciclo.html referencias/congreso/captura.js referencias/congreso/captura.md referencias/congreso/diputados.json .claude/commands/congreso.md referencias/flujo-congreso.md sesiones/_fixture_congreso/guion.json sesiones/_fixture_congreso/votacion.json; do
  [[ -s "$f" ]] || aviso "falta $f (/congreso no estará disponible)"
done
[[ -s sesiones/_congreso/base/votos.csv ]] || aviso "falta sesiones/_congreso/base/votos.csv (la base de votaciones de /congreso: se siembra con la de sesiones/como-vota-el-congreso/base y crece con congreso.py importar)"
for id in whoosh tic pulso impacto grave riser resolucion foco voto mazo sello whip papel marcador obturador polaroid teclas campanilla cuerda hojas carpeta alfiler escaner casete lampara roce disco; do
  [[ -s "design/sfx/$id.wav" ]] || aviso "falta design/sfx/$id.wav (biblioteca FIJA de efectos: se genera UNA vez con scripts/sfx.py --importar; /video montar no funcionará)"
done

# agentes y workflow
NAG="$(ls .claude/agents/hilo-*.md 2>/dev/null | wc -l | tr -d ' ')"
if [[ "$NAG" -eq 6 ]]; then ok ".claude/agents/: 6 archivos hilo-*.md"; else error ".claude/agents/: hay $NAG hilo-*.md (deben ser 6: editor, investigador, verificador, guionista, visualista, productor)"; fi
# los agentes de los videos: cada uno con su archivo y con `name:` igual al nombre del archivo (así lo llama su workflow; con
# otro nombre Claude Code lo registra distinto y el workflow no lo encuentra)
AGV="video-critico video-gancho video-guionista video-animador video-realizador historia-editor historia-investigador historia-verificador historia-guionista historia-oyente explica-editor explica-investigador explica-verificador explica-guionista youtube-editor youtube-realizador"
NAV=0; MALV=""
for a in $AGV; do
  NAV=$((NAV+1))
  if [[ ! -s ".claude/agents/$a.md" ]]; then MALV="$MALV $a(falta)"
  elif ! sed -n '1,12p' ".claude/agents/$a.md" | grep -qx "name: $a"; then MALV="$MALV $a(sin «name: $a»)"; fi
done
if [[ -z "$MALV" ]]; then ok ".claude/agents/: los $NAV agentes de video (video-*, historia-*, explica-*, youtube-*) con su name"; else error ".claude/agents/: agentes de video que faltan o no se registran con su nombre:$MALV (de $NAV: $AGV)"; fi
if [[ -s .claude/workflows/hilo.js ]]; then ok ".claude/workflows/hilo.js presente"; else error "falta .claude/workflows/hilo.js"; fi
if [[ -f .claude/commands/hilo.md ]]; then ok ".claude/commands/hilo.md presente"; else aviso "falta .claude/commands/hilo.md (/hilo no estará disponible)"; fi
for f in .claude/agents/ideas-explorador.md .claude/workflows/ideas.js .claude/commands/ideas.md; do
  if [[ -s "$f" ]]; then ok "$f presente"; else aviso "falta $f (/ideas no estará disponible)"; fi
done
# /dato reutiliza los seis agentes hilo-*: solo necesita su workflow, su comando, la vista previa y el fixture.
for f in .claude/workflows/dato.js .claude/commands/dato.md templates/dato.html sesiones/_fixture_dato/guion.json; do
  if [[ -s "$f" ]]; then ok "$f presente"; else aviso "falta $f (/dato no estará disponible)"; fi
done

# /carrusel: script, renderizador, plantillas de las láminas, comando y maqueta (sin agentes)
for f in scripts/carrusel.py scripts/carrusel.js templates/carrusel/lamina.html templates/carrusel/carrusel.css .claude/commands/carrusel.md sesiones/_fixture_carrusel/carrusel.json; do
  if [[ -s "$f" ]]; then ok "$f presente"; else aviso "falta $f (/carrusel no estará disponible)"; fi
done

# /fecha: calendario editorial, su script y su comando
for f in scripts/calendario.py .claude/commands/fecha.md ideas/calendario.json; do
  if [[ -s "$f" ]]; then ok "$f presente"; else aviso "falta $f (/fecha no estará disponible)"; fi
done
for f in .claude/commands/vs.md .claude/commands/mapa.md .claude/commands/antes.md; do
  [[ -s "$f" ]] || aviso "falta $f (alias de /dato)"
done

# /investigacion: agente redactor, workflow, comando, fixture del informe y catálogo de gráficos del informe
for f in .claude/agents/informe-redactor.md .claude/agents/informe-revisor.md scripts/revision.py scripts/verificacion.py scripts/workflow_comun.js scripts/armar_workflows.py sesiones/_fixture_auditoria/compromisos.json referencias/roles/revisor.md referencias/roles/guionista-dato.md .claude/workflows/investigacion.js .claude/commands/investigacion.md sesiones/_fixture/informe.json scripts/catalogo_informe.py referencias/roles/redactor.md; do
  if [[ -s "$f" ]]; then ok "$f presente"; else aviso "falta $f (/investigacion no estará disponible)"; fi
done

# informes de investigación: base, renderers, ejemplo y marcadores del bloque H en la base de tarjetas
for f in investigacion/base.html investigacion/paginas/_comun.js investigacion/graficos/_comun.js investigacion/ejemplos/dengue-2026/informe.json scripts/informe.py scripts/render_informe.js scripts/fuentes_ruta.js; do
  if [[ -s "$f" ]]; then ok "$f presente"; else aviso "falta $f (los informes de investigacion/ no estarán disponibles)"; fi
done
if grep -q "// H:INICIO" templates/base.html && grep -q "// H:FIN" templates/base.html; then ok "templates/base.html marca el bloque H (H:INICIO/H:FIN) para los informes"; else error "templates/base.html sin // H:INICIO … // H:FIN: scripts/informe.py no puede extraer los helpers"; fi

# memoria y tokens
for f in memoria/fuentes.json memoria/hilos.json design/tokens.json ideas/banco.json; do
  if python3 -c "import json,sys; json.load(open('$f', encoding='utf-8'))" 2>/dev/null; then ok "$f es JSON válido"; else error "$f falta o no es JSON válido"; fi
done
if [[ -e memoria/datos.json ]]; then
  if python3 -c "import json; json.load(open('memoria/datos.json', encoding='utf-8'))" 2>/dev/null; then ok "memoria/datos.json es JSON válido"; else error "memoria/datos.json no es JSON válido"; fi
else
  ok "memoria/datos.json ausente (memoria.py lo crea al registrar el primer dato)"
fi
if [[ -e memoria/informes.json ]]; then
  if python3 -c "import json; json.load(open('memoria/informes.json', encoding='utf-8'))" 2>/dev/null; then ok "memoria/informes.json es JSON válido"; else error "memoria/informes.json no es JSON válido"; fi
else
  ok "memoria/informes.json ausente (memoria.py lo crea al registrar el primer informe)"
fi

# residuos
if [[ -d .playwright-mcp ]]; then aviso ".playwright-mcp/ presente (capturas del MCP de Playwright): bórralo, no forma parte del repo"; fi
NAJ="$(ls sesiones/*/visuales/*.ajuste.json 2>/dev/null | wc -l | tr -d ' ')"
[[ "$NAJ" -gt 0 ]] && aviso "$NAJ ajuste(s) sin consolidar en sesiones/*/visuales/ (materializar.py --consolidar)"

echo
echo "Recuerda: si acabas de crear o editar agentes en .claude/agents/, reinicia Claude Code para que los registre."
[[ -n "$WH_FALTA" ]] && echo "!!! WHISPER: $WH_MSG"
echo "[doctor] $ERRORES error(es) · $AVISOS aviso(s)"
[[ $ERRORES -eq 0 ]] || exit 1
exit 0
