# La entrega final y la garantía

1. `python3 scripts/encargo.py final <proyecto> --video N` deja en `final/` un MP4 por formato, sin marca de agua, y el `.srt`. Es **el mismo
   render** que aprobó el cliente: si el video cambió desde entonces, o si falta el último pago, no lo hace. No le des la vuelta.
2. Ábrelos: que no quede la marca, que el sonido esté completo y que el `.srt` vaya con la voz. Enséñale al usuario las rutas y el mensaje.
   Él sube los archivos y manda el enlace; tú no los subes a ningún lado.
3. Cuando diga que lo mandó: `python3 scripts/encargo.py enviado <proyecto> --video N --que final`.
4. Cuando el cliente confirme que los recibió: `python3 scripts/comprados.py avanzar <proyecto> --video N --aprobar`; empieza la garantía.

**En la garantía** solo entra un error técnico (el archivo no abre, un texto mal escrito, un corte de sonido): se corrige, se produce otra vez y
`encargo.py final … --correccion "<qué se corrigió>"` arma la versión nueva. Un cambio de gusto o de contenido es una ronda cobrada
(`--volver video --extra-cobrada`). Al vencer, `--aprobar` cierra el video; con todos cerrados, el proyecto.

Al cerrar: recuérdale al usuario guardar su copia de `videos-comprados/proyectos/<proyecto>/` (no está en GitHub) y pregúntale con
AskUserQuestion (`referencias/fragmentos/preguntas.md`) si quiere pedir permiso para el portafolio; sin permiso escrito, no se enseña.
