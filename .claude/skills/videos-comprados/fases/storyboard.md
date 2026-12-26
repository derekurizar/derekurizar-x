# El storyboard de un video

El texto ya no cambia: el cliente aprueba **cómo se ve y cómo suena**, eligiendo entre dos o tres maneras de animar cada escena. La voz
completa se graba después.

**Ensayo** (guion sin aprobar): `python3 scripts/comprados.py ensayo <proyecto>` deja la copia `<proyecto>-ensayo`, con el guion revisado
como aprobado. Ahí todo sale sellado, no se cobra y `enviado` solo simula el envío (para ensayar una ronda).

1. **Preparar.** `python3 scripts/encargo.py maqueta <proyecto> --video N` (abajo, `…` son esos dos argumentos) crea un TRABAJO por capítulo e imprime los `args` del Workflow
   y lo que cuesta. Paleta, música (`--musica-alt`: dos más para elegir) y voz: pregúntale al usuario.
2. **Las propuestas.** Workflow `encargo3d` con `hasta: "propuestas"`: el capítulo 1 y, con su `estilo`, los demás a la vez. El director
   propone (`propuestas.json`, EN4) y el crítico las lee antes de construir. `encargo.py propuestas …`
   las junta con sus piezas nuevas y su costo: enséñaselo al usuario y pregunta si se construye.
3. **El 3D.** Reanuda cada capítulo, en orden. Según devuelva:
   - `elegir_estilo` → pregúntale al usuario y reanuda con `args.estilo`.
   - `corregir_propuestas` → nada se construyó: decide con el usuario.
   - `falta_en_la_ficha` → un número sin su dato: es del guion; no lo inventes.
   - `construir` o `corregir` → reanuda como dice el retorno.
   - `listo_para_storyboard` → sigue; `no_se_pudo`, al usuario tal cual.
4. **Los cuadros.** `encargo.py cuadros …` saca tres momentos reales de cada escena (`--capitulo K`: un
   avance sellado). Mira `storyboard/cuadros/hoja.jpg` con el estándar alto de lo 3D: lo simple o vacío se
   corrige **antes** de enseñarlo (paso 3 con `desde: "ronda"` y tus notas). `encargo.py estilos … --estilos contorno,plano` suma el
   mismo cuadro en otros estilos.
5. **Revisión.** `encargo-revisor` («fase storyboard»). Si bloquea, paso 3 con sus faltas como notas, y otra vez el 4.
6. **La muestra de voz.** La primera oración del guion, con la voz del encargo y `referencias/fragmentos/voz-mcp.md` (dile antes al
   usuario los créditos: ≈ 1 por carácter), en `storyboard/muestra-voz.mp3`. Si va aparte o es un ensayo, `--sin-muestra`.
7. **El PDF.** `encargo.py storyboard …` arma `storyboard/storyboard-vN.pdf` y la muestra de música.
   Mira **todas** sus páginas (`storyboard/png/`) y enséñaselo con su mensaje y sus adjuntos.
8. Cuando lo mande: `encargo.py enviado … --que storyboard`.

En una **ronda**: `comprados.py avanzar … --ronda --nota "<la lista del cliente>"`. Las propuestas que marcó: `encargo.py elegir … 7=B 12=C`,
que imprime los `args`; lo demás (también otro estilo), el Workflow con `desde: "ronda"` y `notas`. Después, pasos 4 a 8. Cambiar la
**voz** o lo que se lee reabre el guion: lo decide el usuario.

Con el **sí por escrito** y el depósito: `comprados.py avanzar … --pago storyboard` y `--aprobar`.
