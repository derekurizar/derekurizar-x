# Lista de publicación (manual; la revisa /analyze-improve)

El framework nunca publica: lo hace el usuario. Estos son los problemas que la medición encontró después de subir los
videos y que ningún gate de render puede ver (AN6, AN7, AN12).

1. **Caption de `caption.md`, copiado tal cual** en cada plataforma (TikTok, Reels, Facebook, Shorts). Un título corto
   escrito a mano («Datos de la sequía…») pierde las palabras que la gente busca, y el autocorrector mete erratas
   (Facebook: «Tragedia en **coñac** de fuego»; «con**fu**ndador» en lugar de «cofundador» en las tres plataformas).
   → AN7 compara el título publicado con `caption.md` y el guion.
2. **YouTube Studio → Audiencia**: responder siempre «No, no está hecho para niños». Sin respuesta, el Short queda sin
   distribución (Gallo: 1 vista en YouTube y 1,000+ en TikTok). → AN6 avisa cuando una plataforma tiene < 5 % de las
   vistas de la mediana de la pieza.
3. **Restricciones por tema**: marcas de alcohol, armas o violencia pueden tener alcance limitado o restricción de edad.
   Revisar «Restricciones» en YouTube y el estado de la publicación en TikTok y Facebook si AN6 salta.
4. **Archivo por plataforma**: 9:16 para TikTok, Reels y Shorts; 4:5 para el feed de Instagram y Facebook.
5. **Hora** (hipótesis): las piezas con más alcance se subieron entre 08:30 y 09:30. Hay que confundirlo con el tema;
   AN12 lo mide cuando hay ≥ 10 piezas por franja.
6. **Una sola subida por pieza**: no volver a subir una pieza con otro título. La plataforma reparte la distribución
   entre las dos copias, y `vincular` las tiene que ligar a mano. Si aun así se sube de nuevo (ver abajo), se anota.

## A las 24 horas de publicar (m864, medición del 2026-12-11)

Cuatro comprobaciones, plataforma por plataforma. Cada una salió de algo que la medición encontró ya publicado:

1. **El título es el de `caption.md` de esa plataforma**, nunca una fecha ni el nombre del archivo. El largo de Bancafé
   quedó como «…quién perdió su dinerovideo» y un Short de la serie del tráfico como «13 November 2026» (el nombre que
   YouTube le puso al archivo). En una serie, cada parte lleva su número y ningún número se repite (dos Shorts salieron
   con «(5/6)»). → AN7.
2. **Todas las partes de una serie están en cada plataforma donde salió la parte 1.** De Árbenz 1954, TikTok solo tiene
   las partes 1 y 2: la parte 1 llevó 40,000 vistas a una serie que ahí no continúa. → `rendimiento --por parte` (una
   parte que falta se ve como un hueco en la fila).
3. **Ninguna publicación quedó «en revisión», privada o sin distribución.** TikTok Studio → Publicaciones: la columna de
   privacidad dice «Todo el mundo»; «Contenido en revisión · Solo yo» (Ron Zacapa: 94 % de sus vistas vino del perfil)
   se apela o se anota. Una pieza sin vistas en sus primeros tres días (Árbenz, parte 2) se revisa igual. → AN6.
4. **Facebook: anotar una segunda subida.** Las primeras subidas del 4 y 5 de diciembre quedaron en 430–719 vistas con
   distribución de −7× a −14×; la segunda subida de Kaminaljuyú, cinco días después, llegó a 22,278. Es un caso
   (n = 1) y las guías de terceros dicen que las resubidas pierden alcance: no es una regla. Si una primera subida queda
   bajo 1,000 vistas con distribución negativa y se decide subirla otra vez, se anota la fecha de la segunda subida para
   que el siguiente análisis pueda comparar las dos.

Lo publicado se registra por plataforma con `/agenda` (`agenda.py`, m224); esta lista no lo reemplaza.
