# El storyboard de un video

El texto ya no cambia: se construye el 3D y el cliente aprueba **cómo se ve y cómo suena**, eligiendo entre dos o tres maneras de animar
cada escena. La voz completa se graba después.

**Ensayo** (guion sin aprobar): `python3 scripts/comprados.py ensayo <proyecto>` deja la copia `<proyecto>-ensayo`, con el guion revisado
como aprobado. Los pasos 1 a 6 corren sobre ella: sale sellado, no se manda ni se cobra, y lo construido sirve al storyboard real.

1. **Preparar.** `python3 scripts/encargo.py maqueta <proyecto> --video N` crea un TRABAJO por capítulo e imprime los `args` del Workflow.
   Paleta, música (`--musica-alt`: dos más para que el cliente elija) y voz: pregúntale al usuario.
2. **El 3D.** Workflow `encargo3d`, un capítulo a la vez y en orden. El director propone primero (`propuestas.json`, EN4; tipos en
   `videos-comprados/animaciones.json`) y construye la recomendada. Según devuelva:
   - `elegir_estilo` → pregúntale al usuario con AskUserQuestion y reanuda con `args.estilo`; los demás capítulos usan ese mismo.
   - `falta_en_la_ficha` → un número sin su dato: es de la fase de guion. Cuéntaselo al usuario; no lo inventes ni lo quites.
   - `construir` o `corregir` → reanuda como dice el retorno.
   - `listo_para_storyboard` → sigue. Lo que venga en `no_se_pudo` se lo cuentas al usuario tal cual.
3. **Los cuadros.** `python3 scripts/encargo.py cuadros <proyecto> --video N` saca tres momentos reales de cada escena (`--capitulo K`: un
   avance sellado de lo que ya está). Mira
   `storyboard/cuadros/hoja.jpg` con el estándar alto de lo 3D: lo simple, lo vacío o lo que no cuente la voz se corrige **antes** de
   enseñarlo (paso 2 con `desde: "ronda"` y tus notas).
4. **Revisión.** `encargo-revisor` («fase storyboard»). Si bloquea, paso 2 con sus faltas como notas, y otra vez el 3.
5. **La muestra de voz.** La primera oración del guion, con la voz del encargo y `referencias/fragmentos/voz-mcp.md` (dile antes al
   usuario los créditos: ≈ 1 por carácter), en `storyboard/muestra-voz.mp3`. Si va aparte o es un ensayo, `--sin-muestra`.
6. **El PDF.** `python3 scripts/encargo.py storyboard <proyecto> --video N` arma `storyboard/storyboard-vN.pdf` y la muestra de música.
   Mira **todas** las páginas de `storyboard/png/` y enséñaselo con su mensaje y sus adjuntos.
7. Cuando lo mande: `python3 scripts/encargo.py enviado <proyecto> --video N --que storyboard`.

En una **ronda**: `python3 scripts/comprados.py avanzar <proyecto> --video N --ronda --nota "<la lista del cliente>"`. Las propuestas que
marcó van con `python3 scripts/encargo.py elegir <proyecto> --video N 7=B 12=C`, que imprime los `args` por capítulo; lo demás, el Workflow
con `desde: "ronda"` y `notas`. Después, pasos 3 a 7. Cambiar la **voz** o lo que se lee es reabrir el guion: lo decide el usuario.

Con el **sí por escrito** y el depósito: `comprados.py avanzar <proyecto> --video N --pago storyboard` y `--aprobar`.
