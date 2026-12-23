# El video completo, con marca de agua

El texto y el storyboard están aprobados y el segundo pago está anotado: ahora sí se graba la voz y se produce. Un TRABAJO por capítulo
(`encargo.py maqueta` los lista); lo que sigue se hace en cada uno.

1. **La voz.** Protocolo `referencias/fragmentos/voz-mcp.md` con `<script>` = `video3d.py`. Antes de gastar, dile al usuario la suma de los
   planes de todos los capítulos (`video3d.py voz <TRABAJO> --plan`) y espera su sí. Con `sin-voz`: `video3d.py voz-falsa <TRABAJO>`.
2. **Producir.** `python3 scripts/video3d.py producir <TRABAJO>` (en segundo plano; es reanudable). Un capítulo a la vez: dos renders juntos
   hacen temblar el video. Mira las tiras de movimiento que deja `revisar`.
3. **Unir y marcar.** `python3 scripts/encargo.py revision <proyecto> --video N` une los capítulos, pone la marca de agua sobre todo el video y
   deja `revision/<video>-revision-vN_<formato>.mp4`. Con voz de prueba, `--sin-voz`: sirve para verlo tú, no se puede enviar.
   - Si avisa que una escena se ve distinta que en el storyboard aprobado, o que dura más de lo contratado, díselo al usuario.
4. **Revisión.** Lanza al `encargo-revisor` («fase video»). Lo que bloquee se corrige en el 3D (Workflow `encargo3d` con `desde: "ronda"`),
   se produce otra vez y se vuelve al paso 3.
5. Enséñale al usuario el video, lo que encontró el revisor y el mensaje para el cliente.
6. Cuando diga que lo mandó: `python3 scripts/encargo.py enviado <proyecto> --video N --que revision`. Sin el visto bueno del revisor no se anota.

En una **ronda**: `python3 scripts/comprados.py avanzar <proyecto> --video N --ronda --nota "<la lista del cliente>"` y los pasos 2 a 6 (la voz
no se vuelve a grabar si no cambió). Un cambio de **texto** reabre el guion (`--volver guion --extra-cobrada`): lo decide el usuario.

Con el **sí por escrito** y el último depósito: `comprados.py avanzar <proyecto> --video N --pago final` y después `--aprobar`.
