# El storyboard de un video

El texto ya está aprobado y no cambia: aquí se construye el 3D y el cliente aprueba **cómo se ve y cómo suena**. La voz completa no se
graba todavía: se paga después de esta aprobación.

1. **Preparar.** `python3 scripts/encargo.py maqueta <proyecto> --video N` crea un TRABAJO por capítulo e imprime los `args` del Workflow de
   cada uno. Paleta (sale del color del cliente), música (`design/musica/catalogo.json`) y voz se cambian aquí, con sus opciones.
2. **El 3D.** Workflow `encargo3d`, un capítulo a la vez y en orden (el segundo reutiliza el mundo del primero). Según devuelva:
   - `elegir_estilo` → pregúntale al usuario con AskUserQuestion y reanuda con `args.estilo`; los demás capítulos usan ese mismo.
   - `falta_en_la_ficha` → un número sin su dato: es de la fase de guion. Cuéntaselo al usuario; no lo inventes ni lo quites.
   - `construir` o `corregir` → se resuelve reanudando como dice el propio retorno.
   - `listo_para_storyboard` → sigue. Lo que venga en `no_se_pudo` se lo cuentas al usuario tal cual.
3. **Los cuadros.** `python3 scripts/encargo.py cuadros <proyecto> --video N` saca tres momentos reales de cada escena. Mira
   `storyboard/cuadros/hoja.jpg` con el estándar alto de lo 3D: si algo se ve simple, vacío o no cuenta lo que dice la voz, corrígelo
   **antes** de enseñarlo (paso 2 con `desde: "ronda"` y tus notas).
   - Si dice que el catálogo público trae algo del cliente, se quita de ahí; nunca se da la vuelta.
4. **Revisión.** Lanza al `encargo-revisor` («fase storyboard»). Si bloquea, paso 2 con esas faltas como notas, y otra vez el 3.
5. **La muestra de voz.** Solo la primera oración del guion, con la voz del encargo y el protocolo de
   `referencias/fragmentos/voz-mcp.md` (un nodo; dile antes al usuario los créditos: ≈ 1 por carácter). Guárdala en
   `storyboard/muestra-voz.mp3`. Si el usuario la manda por su lado, `--sin-muestra`.
6. **El PDF.** `python3 scripts/encargo.py storyboard <proyecto> --video N` arma `storyboard/storyboard-vN.pdf` y la muestra de música. Mira
   **todas** las páginas de `storyboard/png/` y enséñaselo al usuario con su mensaje y la lista de adjuntos.
7. Cuando el usuario diga que lo mandó: `python3 scripts/encargo.py enviado <proyecto> --video N --que storyboard`.

En una **ronda**: `python3 scripts/comprados.py avanzar <proyecto> --video N --ronda --nota "<la lista del cliente>"`, y el Workflow con
`desde: "ronda"` y `notas` en los capítulos que toca; después, pasos 3 a 7. El PDF nuevo marca solo las escenas que cambiaron. Si lo que
pide cambia la **voz** o lo que se lee, no es una ronda de storyboard: es reabrir el guion, y lo decide el usuario.

Con el **sí por escrito** y el depósito: `comprados.py avanzar <proyecto> --video N --pago storyboard` y después `--aprobar`.
