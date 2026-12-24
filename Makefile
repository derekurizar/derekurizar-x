# Hilos · @DerekUrizar — tooling
# `make help` lista los comandos.

SHELL := /bin/bash
GALERIA := templates/.galeria
PALETAS ?= cielo
ESTILO ?= noche
PALETA ?= cielo

.PHONY: help nuevo render visual catalogo validate tabla pdf ensamblar limpiar test doctor tablero costo contacto digesto fuentes ideas calendario informe informe-ejemplo informe-catalogo informe-fixture verificacion auditoria-rehacer podar podar-intermedios video-fixture video-fixture-4x5 historia-fixture explica-fixture sabias-fixture congreso-fixture express-historia-fixture carrusel-fixture departamento-fixture analisis-fixture agenda-fixture serie-fixture serie-explica-fixture youtube-fixture video-fixture-mesa video-fixture-maqueta video3d-fixture relieve-fixture express-fixture teatrino-fixture regresion-3d regresion-3d-base musica whisper iconos cotizacion comprados-fixture

help:
	@echo "make nuevo T=<plantilla> OUT=<ruta.html> [PALETA=cielo]  ensambla una tarjeta (base + plantilla)"
	@echo "make render FILE=<ruta.html> [OUT=<ruta.png>]            HTML -> PNG 1080x1080 @2x, sin checks"
	@echo "make visual FILE=<ruta.html> [OUT=<ruta.png>]            GATE: render + checks R1-R6 (exit 0 = pasa)"
	@echo "make catalogo [PALETAS=cielo|todas|a,b] [ESTILO=clasico]  ensambla y renderiza TODAS las plantillas en $(GALERIA)/ (Noche; clasico = /investigacion)"
	@echo "make ensamblar SESION=sesiones/<slug> [OUT=dir] [CHECK=1] sesion -> carpeta de hilo (hilos/) o de dato (datos/) segun guion.tipo"
	@echo "make validate                                            valida memoria/*.json y la integridad de hilos/ y datos/"
	@echo "make tabla URL=<xlsx|html|csv> [OUT=ruta]                descarga y convierte a CSV (sesiones/_descargas/)"
	@echo "make pdf URL=<pdf> [OUT=ruta.pdf]                         descarga y extrae texto (pdftotext -layout)"
	@echo "make test [RAPIDO=1]                                     pruebas: validate, catalogo, fixture, fixture dato, negativos, contar_x, sintaxis de los workflows"
	@echo "make doctor [VOZ=1]                                      comprueba node/playwright/python/fuentes/agentes (VOZ=1: sin whisper es ERROR)"
	@echo "make costo [RUN=wf_xxx]                                  tokens, herramientas y tiempo por agente de una corrida (default: la última)"
	@echo "make contacto DIR=<carpeta con tuit_N.png>               hoja de contacto contacto.png"
	@echo "make digesto SESION=sesiones/<slug> [PARA=guionista]     resumen compacto de la sesión para agentes"
	@echo "make fuentes TEMA=\"texto\"                                 catálogo de fuentes y series filtrado por tema"
	@echo "make ideas                                               banco de ideas (ideas/banco.json) y temas ya producidos"
	@echo "make calendario [DIAS=30]                                calendario editorial (ideas/calendario.json): próximas ocasiones para /fecha"
	@echo "make informe DIR=<carpeta con informe.json> [PAL=x]    informe de investigación: gates I1-I6, PDF Letter y checks P1-P5 (salida en DIR/salida)"
	@echo "make informe-ejemplo                                     construye investigacion/ejemplos/dengue-2026 (21 páginas)"
	@echo "make cotizacion P=<proyecto> [EXTRA=id] [URGENTE=1]       videos-comprados/: cotización en PDF de un video 3D por encargo (comprados.py cotizar)"
	@echo "make comprados-fixture                                   pruebas de videos-comprados/ (precio, fases, ficha, guion, storyboard, marca de agua y final, modo encargo 3D, PDF P1-P5)"
	@echo "make informe-catalogo [PAL=x]                            genera y renderiza investigacion/ejemplos/catalogo (todos los G.* en papel, panel y media página; PNG por página)"
	@echo "make informe-fixture                                     informe de prueba (8 páginas) sobre sesiones/_fixture/salida, sin agentes (requiere el fixture ensamblado)"
	@echo "make video-fixture [FPS=10]                              /video de prueba sin créditos (voz falsa) sobre sesiones/_fixture/salida → sesiones/_fixture_video/salida"
	@echo "make historia-fixture [FPS=10]                           /historia de prueba (maqueta: una panadería inventada, voz falsa, 0 créditos) → sesiones/_fixture_historia/trabajo/salida"
	@echo "make explica-fixture [FPS=10]                            /explica de prueba (maqueta: el interés compuesto con fuentes de ejemplo, voz falsa, 0 créditos) → sesiones/_fixture_explica/salida"
	@echo "make congreso-fixture [FPS=10]                           /congreso de prueba (la Ley de Ciberseguridad, iniciativa 6347, voz falsa, 0 créditos) → sesiones/_fixture_congreso/salida"
	@echo "make express-historia-fixture [FPS=10]                   /noticia-express-historia de prueba (un hecho SINTÉTICO ya verificado, voz falsa, 0 créditos) → sesiones/_fixture_express_historia/salida"
	@echo "make sabias-fixture [FPS=10]                             /sabias de prueba (el dato de sesiones/_fixture_dato, voz falsa, 0 créditos) → sesiones/_fixture_sabias/salida"
	@echo "make departamento-fixture [FPS=10]                       /departamento de prueba (perfil de Huehuetenango con cifras de maqueta → video corto con mapa y ranking en ventana, D1–D9, voz falsa) → sesiones/_fixture_departamento/salida"
	@echo "make video-fixture-mesa [FPS=10]                         la mesa de archivo de punta a punta con render real: la parte 1 de la maqueta de /serie por los comandos de siempre (plano MV1–MV14 → grabar → montar → revisar), 9:16 en HyperFrames y 4:5 sin render"
	@echo "make video-fixture-maqueta [FPS=10]                      la MAQUETA 3D dentro de la mesa de archivo: la maqueta de /serie con una mesa que lleva una maqueta (sesiones/_fixture_serie/parte-1/mesa_maqueta.json): gates MV15–MV19, clip real con maqueta3d.py en modo pieza, 9:16 en HyperFrames y 4:5 sin render"
	@echo "make youtube-fixture [FPS=10]                            /youtube-long de prueba: la parte 1 de La Espiga dos veces → montaje fijo (quitar, recortes, puente, promesa) YT1–YT8, voz falsa de lo nuevo, 16:9, miniatura y entrega"
	@echo "make serie-fixture [FPS=10]                              /serie de prueba (La Espiga en 3 partes, motor /historia): plan SE1–SE2, cobertura SE3, parte 1 con SE4–SE8, voz falsa, 9:16 y 4:5, entrega de la parte"
	@echo "make serie-explica-fixture [FPS=10]                      /serie de prueba con el motor /explica (temario del interés en 3 partes): lo mismo sobre la parte 1"
	@echo "make tablero [PUERTO=4680]                               el tablero local en el navegador: board de videos por estado, calendario y captions por red (escribe memoria/publicacion.json)"
	@echo "make agenda-fixture                                      /agenda de prueba: la semana del 4 al 8 de noviembre sobre una copia fija de los registros (AG1–AG9)"
	@echo "make analisis-fixture                                    /analyze-improve de prueba (3 piezas reales, sin Chrome ni web): importar → vincular → diagnostico; exige AN1, AN2, AN3, AN6, AN7"
	@echo "make teatrino-fixture                                    /teatrino de prueba (el satélite de sesiones/_fixture_teatrino, datos de mentira, voz falsa, 0 créditos): gates TG y TT, render 9:16 y 4:5 y montaje → sesiones/_fixture_teatrino/trabajo/salida"
	@echo "make relieve-fixture · make express-fixture               las sagas de /video-3d de prueba (m782, m834): el guion de un video entregado (homicidios por departamento; la alerta del 2026-12-05) por sus gates con voz falsa, sin render ni créditos"
	@echo "make regresion-3d [SOLO=<id>]                            los videos 3D ENTREGADOS no cambian (m820): lo que nombran está en git, construir da la misma maqueta y la imagen es la de la base (sesiones/_regresion/); make regresion-3d-base la dibuja ANTES de tocar el motor"
	@echo "make video3d-fixture                                     /video-3d de prueba (maqueta corta del terremoto de 1976, voz falsa, 0 créditos): C3D + M3D → tiempos → render 9:16 → montaje"
	@echo "make carrusel-fixture                                    /carrusel de prueba (hilo y dato de los fixtures: 4:5 y 9:16, CA1–CA12, 0 créditos) → sesiones/_fixture_carrusel/salida[_dato]"
	@echo "make musica                                              catálogo fijo de música de /video (design/musica/) y sus usos"
	@echo "make whisper                                             baja una vez el modelo ggml-small de whisper.cpp (escucha V11 de /video; antes: brew install whisper-cpp)"
	@echo "make iconos                                              biblioteca FIJA de iconos de /video (design/iconos/, Lucide; se baja UNA vez) y su check K3"
	@echo "make limpiar [SESION=sesiones/<slug>]                    borra $(GALERIA)/, salidas de _fixture y _fixture_dato y .playwright-mcp/ (o una sesión)"
	@echo "make podar-intermedios [SESION=sesiones/<slug>] [CONFIRMAR=1]  intermedios de render (segs*, clips*, hf/*/render, cuadros de revision/) de los trabajos YA entregados y registrados: los lista con su tamaño; CONFIRMAR=1 los borra (conserva audio, guiones, plano, escenas y fotos)"

nuevo:
	@test -n "$(T)" -a -n "$(OUT)" || { echo "Uso: make nuevo T=<plantilla> OUT=<ruta.html> [PALETA=cielo]"; exit 2; }
	python3 scripts/nuevo_visual.py $(T) $(OUT) --paleta $(PALETA)

render:
	@test -n "$(FILE)" || { echo "Uso: make render FILE=<ruta.html> [OUT=<ruta.png>]"; exit 2; }
	node scripts/render.js $(FILE) $(if $(OUT),--out $(OUT),)

visual:
	@test -n "$(FILE)" || { echo "Uso: make visual FILE=<ruta.html> [OUT=<ruta.png>]"; exit 2; }
	node scripts/render.js $(FILE) --check $(if $(OUT),--out $(OUT),)

catalogo:
	rm -rf $(GALERIA) && mkdir -p $(GALERIA)
	python3 scripts/nuevo_visual.py --galeria $(GALERIA) --paletas $(PALETAS) --estilo $(ESTILO)
	node scripts/render.js $(GALERIA)/*.html --check

ensamblar:
	@test -n "$(SESION)" || { echo "Uso: make ensamblar SESION=sesiones/<slug> [OUT=dir] [CHECK=1]"; exit 2; }
	python3 scripts/ensamblar.py $(SESION) $(if $(OUT),--salida $(OUT),) $(if $(CHECK),--check,)

validate:
	python3 scripts/validate.py

tabla:
	@test -n "$(URL)" || { echo "Uso: make tabla URL=<xlsx|html|csv> [OUT=ruta]"; exit 2; }
	python3 scripts/fetch_tabla.py "$(URL)" $(if $(OUT),--out $(OUT),)

pdf:
	@test -n "$(URL)" || { echo "Uso: make pdf URL=<pdf> [OUT=ruta.pdf]"; exit 2; }
	bash scripts/fetch_pdf.sh "$(URL)" $(OUT)

limpiar:
ifdef SESION
	@case "$(SESION)" in sesiones/_fixture*|sesiones/_descargas*|sesiones/|sesiones) echo "no se borra $(SESION)"; exit 2;; sesiones/*) rm -rf "$(SESION)" && echo "borrada $(SESION)";; *) echo "SESION debe empezar por sesiones/"; exit 2;; esac
else
	rm -rf $(GALERIA) sesiones/_fixture/salida sesiones/_fixture/informe sesiones/_fixture_dato/salida sesiones/_fixture_auditoria/informe sesiones/_fixture_video/trabajo sesiones/_fixture_video/salida .playwright-mcp
	rm -rf sesiones/fixture-[0-9]*
endif

# Sesiones que ningún registro de memoria/ menciona (huérfanas: corridas abandonadas o de prueba).
# Sin BORRAR=1 solo las lista; con BORRAR=1 las borra.
podar:
	@python3 scripts/validate.py --huerfanas $(if $(BORRAR),--borrar,)

# Intermedios de render de los trabajos de sesiones/ cuya pieza ya está ENTREGADA Y REGISTRADA en memoria/ (segs*, clips*,
# hf/*/render y su caché, los cuadros sueltos de revision/): lo que grabar, montar y revisar vuelven a generar. Conserva
# siempre audio/ (la voz cuesta créditos), los guiones, plano*.json, escenas.json, locucion.json, fotos/ y salida/.
# Sin CONFIRMAR=1 solo lista lo que borraría con su tamaño y el total; con CONFIRMAR=1 lo borra. SESION= limita a un trabajo.
podar-intermedios:
	@python3 scripts/podar_intermedios.py $(if $(CONFIRMAR),--borrar,) $(if $(SESION),--solo $(SESION),)

test:
	RAPIDO=$(RAPIDO) bash scripts/test.sh

doctor:   # VOZ=1: antes de una corrida con voz real, sin whisper la escucha V11 es ERROR (m313)
	bash scripts/doctor.sh $(if $(VOZ),--voz,)

costo:
	python3 scripts/costo.py $(if $(RUN),--run $(RUN),--ultimo)

contacto:
	@test -n "$(DIR)" || { echo "Uso: make contacto DIR=<carpeta>"; exit 2; }
	node scripts/contacto.js $(DIR)

digesto:
	@test -n "$(SESION)" || { echo "Uso: make digesto SESION=sesiones/<slug> [PARA=guionista|verificador|productor] [EJE=x]"; exit 2; }
	python3 scripts/digesto.py $(SESION) $(if $(PARA),--para $(PARA),) $(if $(EJE),--eje $(EJE),)

fuentes:
	@test -n "$(TEMA)" || { echo "Uso: make fuentes TEMA=\"texto\""; exit 2; }
	python3 scripts/fuentes.py --tema "$(TEMA)" --series

ideas:
	python3 scripts/ideas.py --resumen

calendario:
	python3 scripts/calendario.py --proximas $(if $(DIAS),$(DIAS),30)

.PHONY: trending trending-fixture trending-pulso
trending:
	python3 scripts/trending.py top $(if $(N),--n $(N),)

# el pulso en la terminal (unos 15 s, sin Claude ni Chrome): baja los feeds y dice lo nuevo, lo que subio y como van las
# opciones de la manana; los candidatos y su puntuacion de 0 a 100 los pone /trending pulso
trending-pulso:
	@python3 scripts/trending.py pulso --bajar

trending-fixture:
	python3 scripts/pruebas/trending.py --demo

informe:
	@test -n "$(DIR)" || { echo "Uso: make informe DIR=<carpeta con informe.json> [PAL=paleta]"; exit 2; }
	python3 scripts/informe.py $(DIR) --check $(if $(PAL),--paleta $(PAL),)

verificacion:
	@test -n "$(SESION)" || { echo "Uso: make verificacion SESION=sesiones/<slug> [EJE=prefijo]"; exit 2; }
	python3 scripts/verificacion.py $(SESION) $(if $(EJE),--eje $(EJE),)

# Rehace una auditoría sobre su sesión tras corregir evaluaciones o verificaciones a mano (sin agentes):
# validar cada eje → puntaje → fichas en el informe → informe.py --check → J1–J5 → avisos R1–R6.
auditoria-rehacer:
	@test -n "$(SESION)" || { echo "Uso: make auditoria-rehacer SESION=sesiones/<slug> [DIR=investigacion/<fecha>-<slug>]"; exit 2; }
	@for f in $(SESION)/evaluacion_*.json; do e=$$(basename $$f .json); e=$${e#evaluacion_}; out=$$(python3 scripts/auditoria.py $(SESION) --validar $$e --verificacion) || { echo "$$out"; exit 1; }; echo "$$out" | tail -1; done
	python3 scripts/auditoria.py $(SESION) --calcular
	python3 scripts/auditoria.py $(SESION) --insertar $(SESION)/informe.json
	python3 scripts/informe.py $(SESION) --check --salida $(SESION)/informe --png $(SESION)/informe/png
	python3 scripts/auditoria.py $(SESION) --justificar $(SESION)/informe.json
	python3 scripts/revision.py $(SESION) --avisos
	@if [ -n "$(DIR)" ]; then cp $(SESION)/informe.json $(DIR)/informe.json && python3 scripts/informe.py $(DIR) --check; fi

informe-ejemplo:
	python3 scripts/informe.py investigacion/ejemplos/dengue-2026 --check

# videos-comprados/: videos 3D por encargo (scripts/comprados.py; guía en videos-comprados/README.md)
cotizacion:
	@test -n "$(P)" || (echo "uso: make cotizacion P=<proyecto> [EXTRA=id] [URGENTE=1]" && exit 2)
	python3 scripts/comprados.py cotizar $(P) $(if $(EXTRA),--extra $(EXTRA),) $(if $(URGENTE),--urgente,)

comprados-fixture:
	python3 scripts/pruebas/comprados.py
	python3 scripts/pruebas/encargo.py
	python3 scripts/pruebas/encargo3d.py
	python3 scripts/pruebas/encargo_entregas.py
	python3 scripts/pruebas/encargo3d_workflow.py

informe-fixture:
	python3 scripts/informe.py sesiones/_fixture --check --salida sesiones/_fixture/informe --png sesiones/_fixture/informe/png

# /video de prueba: hilo del fixture, guion v2 (gancho, golpe con calculo, enlaces, promesa), duración «prueba» (45 s), voz
# falsa (tono por palabra, 0 créditos), todos los gates V1–V10.
FPS ?= 10
VF := sesiones/_fixture_video
video-fixture:
	@test -s sesiones/_fixture/salida/hilo.json || { echo "Primero: python3 scripts/materializar.py sesiones/_fixture && python3 scripts/ensamblar.py sesiones/_fixture --check"; exit 2; }
	rm -rf $(VF)/trabajo $(VF)/salida
	python3 scripts/video.py preparar sesiones/_fixture/salida --duracion prueba --trabajo $(VF)/trabajo --permitir-borrador --sin-rotacion --realizacion propio > /dev/null
	cp $(VF)/guion.json $(VF)/ganchos.json $(VF)/seleccion.json $(VF)/trabajo/
	python3 scripts/video.py ganchos $(VF)/trabajo --check
	python3 scripts/video.py ganchos $(VF)/trabajo --usar
	python3 scripts/video.py guion $(VF)/trabajo --check
	python3 scripts/video.py voz-falsa $(VF)/trabajo
	python3 scripts/video.py tiempos $(VF)/trabajo
	python3 scripts/video.py grabar $(VF)/trabajo --fps $(FPS)
	python3 scripts/video.py montar $(VF)/trabajo
	python3 scripts/video.py revisar $(VF)/trabajo
	python3 scripts/video.py grabar $(VF)/trabajo --fps $(FPS) --formato 4:5
	python3 scripts/video.py montar $(VF)/trabajo --formato 4:5
	python3 scripts/video.py revisar $(VF)/trabajo --formato 4:5
	python3 scripts/video.py entregar $(VF)/trabajo --salida $(VF)/salida

whisper:   # V11: whisper.cpp local; el binario viene de Homebrew (brew install whisper-cpp), el modelo se baja aquí
	@# m309: la descarga (~488 MB) a veces se corta (ContentTooShortError): hasta 3 intentos y luego se comprueba el tamaño
	@ok=0; for i in 1 2 3; do \
	  if python3 scripts/video.py whisper; then ok=1; break; fi; \
	  echo "make whisper: el intento $$i falló; reintento en 5 s"; sleep 5; \
	done; [ $$ok = 1 ] || { echo "ERROR: no se pudo bajar el modelo de whisper tras 3 intentos"; exit 1; }
	@m="$${HILOS_WHISPER:-sesiones/_descargas/whisper/ggml-small.bin}"; \
	b=$$(stat -f%z "$$m" 2>/dev/null || stat -c%s "$$m" 2>/dev/null || echo 0); \
	if [ -z "$$HILOS_WHISPER" ] && [ "$$b" != 487601967 ]; then \
	  echo "ERROR: $$m pesa $$b bytes (va 487601967): descarga cortada; bórralo y corre make whisper otra vez"; exit 1; \
	fi; echo "modelo de whisper: $$m ($$b bytes) · OK"
	@command -v whisper-cli >/dev/null || echo "AVISO: falta whisper-cli (brew install whisper-cpp): sin él la escucha V11 se salta"

iconos:   # K3: biblioteca fija de iconos (Lucide, tag fijado en scripts/iconos.py); importar solo si falta el catálogo
	@test -s design/iconos/catalogo.json || python3 scripts/iconos.py --importar
	python3 scripts/iconos.py --check

video-fixture-4x5:   # sobre el trabajo que dejó video-fixture: vuelve a grabar solo la versión 1080×1350 del feed
	python3 scripts/video.py grabar $(VF)/trabajo --fps $(FPS) --formato 4:5
	python3 scripts/video.py montar $(VF)/trabajo --formato 4:5
	python3 scripts/video.py revisar $(VF)/trabajo --formato 4:5
	python3 scripts/video.py entregar $(VF)/trabajo --salida $(VF)/salida

HF := sesiones/_fixture_historia
escenas-prueba:   # las escenas con archivos reales de /historia (vias, lupa, deptos, pagina, cortina, archivo, bandos) grabadas con su constructor: TIPO=vias [CASO=zoom], o todas
	python3 scripts/escena_prueba.py $(if $(TIPO),$(TIPO) $(if $(CASO),--caso $(CASO)),--todas)

# Las maquetas de los flujos que dibuja la mesa de archivo no renderizan con HyperFrames (MESA_RENDER=0: un doble de la duración exacta;
# el proyecto sí pasa `hyperframes check`). El render real lo prueba `make video-fixture-mesa`.
historia-fixture serie-fixture explica-fixture serie-explica-fixture sabias-fixture congreso-fixture express-historia-fixture departamento-fixture: export MESA_RENDER = 0
historia-fixture:   # maqueta de /historia: hechos verificados de ejemplo, fotos generadas, voz falsa, 9:16 y 4:5
	rm -rf $(HF)/trabajo
	python3 scripts/historia.py preparar "La panadería La Espiga de Xela (historia de ejemplo)" --slug la-espiga-maqueta --trabajo $(HF)/trabajo --fixture
	python3 scripts/historia.py hechos $(HF)/trabajo --check
	python3 scripts/historia.py consolidar $(HF)/trabajo
	python3 scripts/historia.py ganchos $(HF)/trabajo --check
	python3 scripts/historia.py ganchos $(HF)/trabajo --usar
	python3 scripts/historia.py guion $(HF)/trabajo --check
	python3 scripts/historia.py voz-falsa $(HF)/trabajo
	python3 scripts/historia.py tiempos $(HF)/trabajo
	python3 scripts/historia.py grabar $(HF)/trabajo --fps $(FPS)
	python3 scripts/historia.py montar $(HF)/trabajo
	python3 scripts/historia.py revisar $(HF)/trabajo
	python3 scripts/historia.py grabar $(HF)/trabajo --fps $(FPS) --formato 4:5
	python3 scripts/historia.py montar $(HF)/trabajo --formato 4:5
	python3 scripts/historia.py revisar $(HF)/trabajo --formato 4:5

EF := sesiones/_fixture_explica
explica-fixture:   # maqueta de /explica: el interés compuesto con fuentes de ejemplo, ejemplos calculados, voz falsa, 9:16 y 4:5
	rm -rf $(EF)/trabajo $(EF)/salida
	python3 scripts/explica.py preparar "Interés compuesto (maqueta)" --slug interes-compuesto-maqueta --trabajo $(EF)/trabajo --fixture
	python3 scripts/explica.py encuadre $(EF)/trabajo --check
	python3 scripts/explica.py afirmaciones $(EF)/trabajo --check
	python3 scripts/explica.py consolidar $(EF)/trabajo
	python3 scripts/explica.py ganchos $(EF)/trabajo --check
	python3 scripts/explica.py ganchos $(EF)/trabajo --usar
	python3 scripts/explica.py narracion $(EF)/trabajo --check
	python3 scripts/explica.py guion $(EF)/trabajo --check
	python3 scripts/explica.py voz-falsa $(EF)/trabajo
	python3 scripts/explica.py tiempos $(EF)/trabajo
	python3 scripts/explica.py grabar $(EF)/trabajo --fps $(FPS)
	python3 scripts/explica.py montar $(EF)/trabajo
	python3 scripts/explica.py revisar $(EF)/trabajo
	python3 scripts/explica.py grabar $(EF)/trabajo --fps $(FPS) --formato 4:5
	python3 scripts/explica.py montar $(EF)/trabajo --formato 4:5
	python3 scripts/explica.py revisar $(EF)/trabajo --formato 4:5
	python3 scripts/explica.py entregar $(EF)/trabajo --salida $(EF)/salida

SF := sesiones/_fixture_sabias
sabias-fixture:   # maqueta de /sabias: el dato de prueba de /dato, guion fijo, voz falsa, 9:16 y 4:5
	rm -rf $(SF)/trabajo $(SF)/salida
	python3 scripts/materializar.py sesiones/_fixture_dato > /dev/null
	python3 scripts/ensamblar.py sesiones/_fixture_dato --check > /dev/null
	python3 scripts/sabias.py preparar sesiones/_fixture_dato/salida --trabajo $(SF)/trabajo --fixture > /dev/null
	cp $(SF)/guion.json $(SF)/trabajo/
	python3 scripts/sabias.py guion $(SF)/trabajo --check
	python3 scripts/sabias.py voz-falsa $(SF)/trabajo
	python3 scripts/sabias.py tiempos $(SF)/trabajo
	python3 scripts/sabias.py grabar $(SF)/trabajo --fps $(FPS)
	python3 scripts/sabias.py montar $(SF)/trabajo
	python3 scripts/sabias.py revisar $(SF)/trabajo
	python3 scripts/sabias.py grabar $(SF)/trabajo --fps $(FPS) --formato 4:5
	python3 scripts/sabias.py montar $(SF)/trabajo --formato 4:5
	python3 scripts/sabias.py revisar $(SF)/trabajo --formato 4:5
	python3 scripts/sabias.py entregar $(SF)/trabajo --salida $(SF)/salida

regresion-3d:   # m820: los entregados de /video-3d no cambian si se vuelven a renderizar (git + datos + imagen contra la base)
	python3 scripts/pruebas/entregados_estables.py git $(if $(SOLO),--solo $(SOLO),)
	python3 scripts/pruebas/entregados_estables.py datos $(if $(SOLO),--solo $(SOLO),)
	python3 scripts/pruebas/entregados_estables.py check $(if $(SOLO),--solo $(SOLO),)

regresion-3d-base:   # los cuadros de referencia de cada entregado con el código de HOY (los que falten; REHACER=1 los rehace)
	python3 scripts/pruebas/entregados_estables.py base $(if $(SOLO),--solo $(SOLO),) $(if $(REHACER),--rehacer,)

# m834, m782 (2026-12-10) · las maquetas de las sagas: el guion, los datos y la verificación de un video YA entregado, por los
# gates del modo (RL1–RL7 de /relieve; NX1–NX10 de /noticia-express, con el reloj fijo en el día del hecho) con voz falsa.
# Sin render: lo que prueban es que el modo sigue aceptando un guion que ya se entregó.
RLF := sesiones/_fixture_relieve
relieve-fixture:
	rm -rf $(RLF)/trabajo
	mkdir -p $(RLF)/trabajo/base $(RLF)/trabajo/audio
	cp $(RLF)/guion.json $(RLF)/video3d.json $(RLF)/forma.json $(RLF)/verificacion_*.json $(RLF)/trabajo/
	cp $(RLF)/datos.json $(RLF)/trabajo/base/datos.json
	python3 scripts/video3d.py guion $(RLF)/trabajo --check
	python3 scripts/video3d.py voz-falsa $(RLF)/trabajo
	python3 scripts/video3d.py tiempos $(RLF)/trabajo

# /teatrino (2026-12-24) · la maqueta del modo: el satélite del fixture por toda la cadena con voz falsa (≈ 2 min, 0 créditos)
TTF := sesiones/_fixture_teatrino
teatrino-fixture:
	rm -rf $(TTF)/trabajo
	mkdir -p $(TTF)/trabajo/base
	cp $(TTF)/teatro.json $(TTF)/objeto.json $(TTF)/video3d.json $(TTF)/ganchos.json $(TTF)/cierres.json $(TTF)/trabajo/
	cp $(TTF)/base/datos.json $(TTF)/trabajo/base/datos.json
	python3 scripts/teatrino_objeto.py lista
	python3 scripts/teatrino.py ganchos $(TTF)/trabajo --check
	python3 scripts/teatrino.py cierres $(TTF)/trabajo --check
	python3 scripts/teatrino.py teatro $(TTF)/trabajo --check
	python3 scripts/teatrino.py voz-falsa $(TTF)/trabajo
	python3 scripts/teatrino.py producir $(TTF)/trabajo
	python3 scripts/teatrino.py entregar $(TTF)/trabajo --salida $(TTF)/trabajo/entrega

NXF := sesiones/_fixture_express
express-fixture: export EXPRESS_AHORA = 2026-12-05T23:30
express-fixture:
	rm -rf $(NXF)/trabajo
	mkdir -p $(NXF)/trabajo/base $(NXF)/trabajo/audio
	cp $(NXF)/guion.json $(NXF)/video3d.json $(NXF)/evento.json $(NXF)/verificacion_*.json $(NXF)/trabajo/
	cp $(NXF)/datos.json $(NXF)/trabajo/base/datos.json
	python3 scripts/express.py evento $(NXF)/trabajo --check
	python3 scripts/video3d.py guion $(NXF)/trabajo --check
	python3 scripts/video3d.py voz-falsa $(NXF)/trabajo
	python3 scripts/video3d.py tiempos $(NXF)/trabajo

V3F := sesiones/_fixture_video3d
video3d-fixture:   # maqueta de /video-3d: guion fijo sobre el set real, voz falsa, render 9:16 con el motor three.js y montaje
	rm -rf $(V3F)/trabajo
	mkdir -p $(V3F)/trabajo/base $(V3F)/trabajo/audio
	cp $(V3F)/guion.json $(V3F)/video3d.json $(V3F)/trabajo/
	cp $(V3F)/datos.json $(V3F)/trabajo/base/datos.json
	python3 scripts/video3d.py guion $(V3F)/trabajo --check
	python3 scripts/video3d.py voz-falsa $(V3F)/trabajo
	python3 scripts/video3d.py tiempos $(V3F)/trabajo
	python3 scripts/video3d.py render $(V3F)/trabajo --formato 9:16
	python3 scripts/video3d.py montar $(V3F)/trabajo --formato 9:16
	@echo "abre: $(V3F)/trabajo/salida/video.mp4"

CGF := sesiones/_fixture_congreso
congreso-fixture:   # maqueta de /congreso: votación, ley y fotos de la 6347 congeladas, guion fijo, voz falsa, 9:16 y 4:5
	rm -rf $(CGF)/trabajo $(CGF)/salida
	python3 scripts/congreso.py preparar 6347 --semilla $(CGF) --trabajo $(CGF)/trabajo --paleta obsidiana --fixture > /dev/null
	python3 scripts/congreso.py ley $(CGF)/trabajo --check
	cp $(CGF)/guion.json $(CGF)/trabajo/
	python3 scripts/congreso.py guion $(CGF)/trabajo --check
	python3 scripts/congreso.py voz-falsa $(CGF)/trabajo
	python3 scripts/congreso.py tiempos $(CGF)/trabajo
	python3 scripts/congreso.py grabar $(CGF)/trabajo --fps $(FPS)
	python3 scripts/congreso.py montar $(CGF)/trabajo
	python3 scripts/congreso.py revisar $(CGF)/trabajo
	python3 scripts/congreso.py grabar $(CGF)/trabajo --fps $(FPS) --formato 4:5
	python3 scripts/congreso.py montar $(CGF)/trabajo --formato 4:5
	python3 scripts/congreso.py revisar $(CGF)/trabajo --formato 4:5
	python3 scripts/congreso.py entregar $(CGF)/trabajo --salida $(CGF)/salida

XHF := sesiones/_fixture_express_historia
express-historia-fixture: export EXPRESS_AHORA = 2026-03-10T15:30
express-historia-fixture:   # maqueta de /noticia-express-historia: un hecho SINTÉTICO con sus fuentes, su foto y su guion fijos, voz falsa, 9:16 y 4:5
	rm -rf $(XHF)/trabajo $(XHF)/salida
	python3 scripts/express_historia.py preparar junta-directiva-congreso --tema "El Congreso de Guatemala eligió a su Junta Directiva (maqueta)" --musica-tema politica --semilla $(XHF) --trabajo $(XHF)/trabajo --fixture
	python3 scripts/express.py evento $(XHF)/trabajo --check
	python3 scripts/express_historia.py fotos $(XHF)/trabajo --check
	python3 scripts/express_historia.py ganchos $(XHF)/trabajo --check
	python3 scripts/express_historia.py cierres $(XHF)/trabajo --check
	python3 scripts/express_historia.py guion $(XHF)/trabajo --check
	python3 scripts/express_historia.py voz-falsa $(XHF)/trabajo
	python3 scripts/express_historia.py tiempos $(XHF)/trabajo
	python3 scripts/express_historia.py grabar $(XHF)/trabajo --fps $(FPS)
	python3 scripts/express_historia.py montar $(XHF)/trabajo
	python3 scripts/express_historia.py revisar $(XHF)/trabajo
	python3 scripts/express_historia.py grabar $(XHF)/trabajo --fps $(FPS) --formato 4:5
	python3 scripts/express_historia.py montar $(XHF)/trabajo --formato 4:5
	python3 scripts/express_historia.py revisar $(XHF)/trabajo --formato 4:5
	python3 scripts/express_historia.py entregar $(XHF)/trabajo --salida $(XHF)/salida

SER := sesiones/_fixture_serie
serie-fixture:   # maqueta de /serie (motor /historia): plan, investigación compartida, parte 1 con su guion fijo, voz falsa, 9:16 y 4:5
	rm -rf $(SER)/trabajo $(SER)/salida
	python3 scripts/serie.py preparar "La Espiga (serie de ejemplo)" --slug la-espiga-serie-maqueta --partes 3 --trabajo $(SER)/trabajo --carpeta $(SER)/salida --fixture
	python3 scripts/historia.py hechos $(SER)/trabajo --check
	python3 scripts/serie.py plan $(SER)/trabajo --check --aprobar
	python3 scripts/serie.py cobertura $(SER)/trabajo --check
	python3 scripts/serie.py digesto $(SER)/salida > /dev/null
	python3 scripts/serie.py parte $(SER)/salida 1
	cp $(SER)/parte-1/ganchos.json $(SER)/parte-1/seleccion.json $(SER)/parte-1/guion.json $(SER)/trabajo/parte-1/
	python3 scripts/historia.py ganchos $(SER)/trabajo/parte-1 --check
	python3 scripts/historia.py ganchos $(SER)/trabajo/parte-1 --usar
	python3 scripts/historia.py narracion $(SER)/trabajo/parte-1 --check
	python3 scripts/historia.py guion $(SER)/trabajo/parte-1 --check
	python3 scripts/serie.py guion-aprobado $(SER)/trabajo/parte-1
	python3 scripts/historia.py voz-falsa $(SER)/trabajo/parte-1
	python3 scripts/historia.py tiempos $(SER)/trabajo/parte-1
	python3 scripts/historia.py grabar $(SER)/trabajo/parte-1 --fps $(FPS)
	python3 scripts/historia.py montar $(SER)/trabajo/parte-1
	python3 scripts/historia.py revisar $(SER)/trabajo/parte-1
	python3 scripts/historia.py grabar $(SER)/trabajo/parte-1 --fps $(FPS) --formato 4:5
	python3 scripts/historia.py montar $(SER)/trabajo/parte-1 --formato 4:5
	python3 scripts/historia.py revisar $(SER)/trabajo/parte-1 --formato 4:5
	python3 scripts/serie.py entregar-parte $(SER)/trabajo/parte-1
	python3 scripts/serie.py --revisar $(SER)/salida
	python3 scripts/memoria.py --serie $(SER)/salida --dry-run > /dev/null

MESA := sesiones/_fixture_mesa
video-fixture-mesa: serie-fixture   # la mesa de archivo de punta a punta, con render real: la parte 1 de la maqueta de /serie (misma voz falsa), 9:16 en HyperFrames (draft) y 4:5 sin render
	rm -rf $(MESA)
	python3 scripts/video_hf.py piloto $(SER)/trabajo/parte-1 --trabajo $(MESA)/trabajo --fixture
	python3 scripts/historia.py plano $(MESA)/trabajo --borrador --check --hoja
	MESA_RENDER=1 MESA_CALIDAD=draft python3 scripts/historia.py grabar $(MESA)/trabajo --fps $(FPS)
	python3 scripts/historia.py montar $(MESA)/trabajo
	python3 scripts/historia.py revisar $(MESA)/trabajo
	MESA_RENDER=0 python3 scripts/historia.py grabar $(MESA)/trabajo --fps $(FPS) --formato 4:5
	python3 scripts/historia.py montar $(MESA)/trabajo --formato 4:5
	python3 scripts/historia.py revisar $(MESA)/trabajo --formato 4:5

MAQ := sesiones/_fixture_maqueta
video-fixture-maqueta: serie-fixture   # la maqueta 3D como pieza de la mesa: el plano de la maqueta de /serie con la mesa de e5 cambiada por una con «maqueta»; el clip se renderiza de verdad (maqueta3d.py pieza, 950×1040) y el 4:5 lo reusa
	rm -rf $(MAQ)
	python3 scripts/video_hf.py piloto $(SER)/trabajo/parte-1 --trabajo $(MAQ)/trabajo --fixture
	python3 scripts/video_hf.py plano $(MAQ)/trabajo --auto --borrador --con $(SER)/parte-1/mesa_maqueta.json --check --hoja
	MESA_RENDER=1 MESA_CALIDAD=draft python3 scripts/historia.py grabar $(MAQ)/trabajo --fps $(FPS)
	python3 scripts/historia.py montar $(MAQ)/trabajo
	python3 scripts/historia.py revisar $(MAQ)/trabajo
	MESA_RENDER=0 python3 scripts/historia.py grabar $(MAQ)/trabajo --fps $(FPS) --formato 4:5
	python3 scripts/historia.py montar $(MAQ)/trabajo --formato 4:5
	python3 scripts/historia.py revisar $(MAQ)/trabajo --formato 4:5

YT := sesiones/_fixture_youtube
youtube-fixture: serie-fixture   # maqueta de /youtube-long: la parte 1 de la maqueta de /serie dos veces, montaje fijo, voz falsa de lo nuevo, 16:9
	rm -rf $(YT)/trabajo $(YT)/salida
	python3 scripts/youtube.py preparar $(YT)/serie --trabajo $(YT)/trabajo --fixture > /dev/null
	cp $(YT)/montaje.json $(YT)/trabajo/
	python3 scripts/youtube.py montaje $(YT)/trabajo --check
	python3 scripts/youtube.py digesto $(YT)/trabajo --para oyente > /dev/null
	python3 scripts/youtube.py resumen $(YT)/trabajo > /dev/null
	python3 scripts/youtube.py voz $(YT)/trabajo --falsa
	python3 scripts/youtube.py tiempos $(YT)/trabajo
	python3 scripts/youtube.py armar $(YT)/trabajo
	python3 scripts/youtube.py plano $(YT)/trabajo --borrador --check --hoja
	python3 scripts/youtube.py grabar $(YT)/trabajo --fps $(FPS)
	python3 scripts/youtube.py proyecto $(YT)/trabajo
	python3 scripts/youtube.py audio $(YT)/trabajo
	python3 scripts/youtube.py render $(YT)/trabajo --calidad draft
	python3 scripts/youtube.py montar $(YT)/trabajo
	python3 scripts/youtube.py miniatura $(YT)/trabajo --texto "Un horno, cinco panaderías" --foto ori-f01 --chip "La Espiga"
	python3 scripts/youtube.py teaser $(YT)/trabajo
	python3 scripts/youtube.py entregar $(YT)/trabajo --salida $(YT)/salida
	python3 scripts/memoria.py --youtube $(YT)/salida --dry-run > /dev/null

SX := sesiones/_fixture_serie_explica
serie-explica-fixture:   # maqueta de /serie con el motor /explica (temario): plan, cobertura, parte 1 con su guion fijo, voz falsa, 9:16 y 4:5
	rm -rf $(SX)/trabajo $(SX)/salida
	python3 scripts/serie.py preparar "Cómo crece el dinero (temario de ejemplo)" --slug dinero-temario-maqueta --motor explica --partes 3 --trabajo $(SX)/trabajo --carpeta $(SX)/salida --fixture
	python3 scripts/explica.py afirmaciones $(SX)/trabajo --check
	python3 scripts/serie.py plan $(SX)/trabajo --check --aprobar
	python3 scripts/serie.py cobertura $(SX)/trabajo --check
	python3 scripts/serie.py parte $(SX)/salida 1
	cp $(SX)/parte-1/ganchos.json $(SX)/parte-1/seleccion.json $(SX)/parte-1/guion.json $(SX)/trabajo/parte-1/
	python3 scripts/explica.py ganchos $(SX)/trabajo/parte-1 --check
	python3 scripts/explica.py ganchos $(SX)/trabajo/parte-1 --usar
	python3 scripts/explica.py narracion $(SX)/trabajo/parte-1 --check
	python3 scripts/explica.py guion $(SX)/trabajo/parte-1 --check
	python3 scripts/explica.py voz-falsa $(SX)/trabajo/parte-1
	python3 scripts/explica.py tiempos $(SX)/trabajo/parte-1
	python3 scripts/explica.py grabar $(SX)/trabajo/parte-1 --fps $(FPS)
	python3 scripts/explica.py montar $(SX)/trabajo/parte-1
	python3 scripts/explica.py revisar $(SX)/trabajo/parte-1
	python3 scripts/explica.py grabar $(SX)/trabajo/parte-1 --fps $(FPS) --formato 4:5
	python3 scripts/explica.py montar $(SX)/trabajo/parte-1 --formato 4:5
	python3 scripts/explica.py revisar $(SX)/trabajo/parte-1 --formato 4:5
	python3 scripts/serie.py entregar-parte $(SX)/trabajo/parte-1
	python3 scripts/serie.py --revisar $(SX)/salida

PUERTO ?= 4680
tablero:
	@python3 scripts/tablero.py servir --puerto $(PUERTO) --abrir

AG := sesiones/_fixture_agenda
agenda-fixture:   # maqueta de /agenda: registros congelados (sesiones/_fixture_agenda/memoria), miércoles 4 → domingo 8 de noviembre de 2026
	rm -rf $(AG)/salida
	python3 scripts/agenda.py plan --desde 2026-11-04 --memoria $(AG)/memoria --dir $(AG)/salida
	python3 scripts/agenda.py --check --dir $(AG)/salida
	python3 scripts/agenda.py hoy --fecha 2026-11-05 --dir $(AG)/salida > /dev/null
	grep -q "Órdenes de trabajo" $(AG)/salida/agenda.html

FA := sesiones/_fixture_analisis
analisis-fixture:   # maqueta de /analyze-improve: capturas de 3 piezas reales (una subida de 1 vista, una errata) en un metricas.json aparte
	rm -rf $(FA)/salida && mkdir -p $(FA)/salida
	python3 scripts/metricas.py --metricas $(FA)/salida/metricas.json importar $(FA)/captura_*.json
	python3 scripts/metricas.py --metricas $(FA)/salida/metricas.json vincular --fijar facebook-202610241515 video:2026-10-03-desnutricion-aguda-2026
	python3 scripts/metricas.py --metricas $(FA)/salida/metricas.json vincular
	python3 scripts/metricas.py --metricas $(FA)/salida/metricas.json --check
	python3 scripts/metricas.py --metricas $(FA)/salida/metricas.json alinear la-cajita-feliz-se-invento-en-guatemala
	python3 scripts/metricas.py --metricas $(FA)/salida/metricas.json diagnostico --json --mejoras $(FA)/salida/mejoras.json > $(FA)/salida/diagnostico.json
	python3 -c "import json,sys; d=json.load(open('$(FA)/salida/diagnostico.json')); e=json.load(open('$(FA)/esperado.json'))['esperado']; c={h['codigo'] for h in d['hallazgos']}; f=[x for x in e if x not in c]; print('[analisis-fixture] códigos:', ' '.join(sorted(c))); sys.exit('faltan ' + ' '.join(f) if f else 0)"
	python3 scripts/memoria.py --mejoras $(FA)/salida/mejoras.json --dry-run > /dev/null

CF := sesiones/_fixture_carrusel
carrusel-fixture:   # maqueta de /carrusel: el hilo y el dato de prueba, carrusel.json fijo, 4:5 y 9:16, entrega con --salida
	rm -rf $(CF)/trabajo $(CF)/trabajo_dato $(CF)/salida $(CF)/salida_dato
	@test -s sesiones/_fixture/salida/hilo.json || { python3 scripts/materializar.py sesiones/_fixture > /dev/null && python3 scripts/ensamblar.py sesiones/_fixture --check > /dev/null; }
	@test -s sesiones/_fixture_dato/salida/dato.json || { python3 scripts/materializar.py sesiones/_fixture_dato > /dev/null && python3 scripts/ensamblar.py sesiones/_fixture_dato --check > /dev/null; }
	python3 scripts/carrusel.py preparar sesiones/_fixture/salida --trabajo $(CF)/trabajo --fixture > /dev/null
	cp $(CF)/carrusel.json $(CF)/trabajo/
	python3 scripts/carrusel.py guion $(CF)/trabajo --check
	python3 scripts/carrusel.py render $(CF)/trabajo
	python3 scripts/carrusel.py render $(CF)/trabajo --formato 9:16
	python3 scripts/carrusel.py entregar $(CF)/trabajo --salida $(CF)/salida
	python3 scripts/carrusel.py preparar sesiones/_fixture_dato/salida --trabajo $(CF)/trabajo_dato --fixture > /dev/null
	cp $(CF)/carrusel_dato.json $(CF)/trabajo_dato/carrusel.json
	python3 scripts/carrusel.py guion $(CF)/trabajo_dato --check
	python3 scripts/carrusel.py render $(CF)/trabajo_dato
	python3 scripts/carrusel.py entregar $(CF)/trabajo_dato --salida $(CF)/salida_dato

DF := sesiones/_fixture_departamento
departamento-fixture:   # maqueta de /departamento: hilo perfil de Huehuetenango (cifras de maqueta) → /video corto con D1–D9, 9:16 y 4:5
	rm -rf $(DF)/trabajo $(DF)/salida sesiones/_fixture_perfil/salida
	python3 scripts/materializar.py sesiones/_fixture_perfil > /dev/null
	python3 scripts/ensamblar.py sesiones/_fixture_perfil --check --salida sesiones/_fixture_perfil/salida > /dev/null
	python3 scripts/video.py preparar sesiones/_fixture_perfil/salida --duracion corto --trabajo $(DF)/trabajo --permitir-borrador --sin-rotacion > /dev/null
	cp $(DF)/guion.json $(DF)/ganchos.json $(DF)/seleccion.json $(DF)/trabajo/
	python3 scripts/video.py ganchos $(DF)/trabajo --check
	python3 scripts/video.py ganchos $(DF)/trabajo --usar
	python3 scripts/video.py guion $(DF)/trabajo --check
	python3 scripts/video.py voz-falsa $(DF)/trabajo
	python3 scripts/video.py tiempos $(DF)/trabajo
	python3 scripts/video.py grabar $(DF)/trabajo --fps $(FPS)
	python3 scripts/video.py montar $(DF)/trabajo
	python3 scripts/video.py revisar $(DF)/trabajo
	python3 scripts/video.py grabar $(DF)/trabajo --fps $(FPS) --formato 4:5
	python3 scripts/video.py montar $(DF)/trabajo --formato 4:5
	python3 scripts/video.py revisar $(DF)/trabajo --formato 4:5
	python3 scripts/video.py entregar $(DF)/trabajo --salida $(DF)/salida

musica:
	@python3 scripts/video.py musica

informe-catalogo:
	python3 scripts/catalogo_informe.py $(if $(PAL),--paleta $(PAL),)
	python3 scripts/informe.py investigacion/ejemplos/catalogo --check --png investigacion/ejemplos/catalogo/salida/png
