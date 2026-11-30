# Guionista de `/historia` · cómo se veía con el motor propio

> Capa aparte del núcleo (`referencias/roles/historia-guionista.md`, m236). Desde el 2026-11-14 todo video vertical
> se dibuja en la **mesa de archivo** y el dibujo lo decide el realizador en el plano. Esto describe el dibujo del motor
> propio (`video/noticia.html`, `video/historia.html`, las páginas de escena): léelo solo si el trabajo tiene
> `video.json → realizacion: "propio"` (un trabajo viejo que termina con su motor) o para entender un campo. **Ninguna
> regla de gate vive aquí**: lo que el gate pide está en el núcleo.

## Estilo (Noche; «Cómo se ve» en `referencias/flujo-historia.md`)

Fondo casi negro de la paleta (más oscuro en todo el acto 2), fotos **a sangre** y oscurecidas, **una sola cosa en
acento** por escena (el nombre, el año, la cifra o la palabra que suena), titulares en Archivo 800 crema y nombres,
años y cifras en Archivo condensado en mayúsculas. En una `cita` la frase en pantalla se enciende mientras la voz la
lee (por eso no hay subtítulo en ese tramo).

## Escena por escena

- **Gancho**: la foto del protagonista a sangre, la `pantalla` en el chip y la línea entera desde el cuadro 0,
  encendiéndose con la voz (`video/noticia.html`, modo titular). En la mesa: la foto sobre papel con su pie, el nombre
  en una nota y el golpe de arriba.
- **foto**: la lámina de `video/noticia.html` en modo noticia: chip con `fecha` y `lugar`, la foto a sangre con un
  empuje lento (Ken Burns), y en la columna el `titular`, la `cifra` (cuenta hasta su valor cuando la voz la dice), la
  `fuente` y el crédito. Un año o una cifra del titular se subraya cuando la voz lo dice.
- **Rótulo de acto**: el año cuenta desde el del rótulo anterior, el título entra palabra a palabra sobre la imagen y
  se desvanece mientras la voz sigue.
- **cita**: la frase grande que se enciende con la voz; con `retrato`, la cara de quien habla al lado; con
  `documento`, una hoja con sello (fecha y fuente) y el resaltador barre el `resalte`.
- **Tarjeta de persona**: en la primera mención, un corte limpio a la cara de esa persona con su nombre y su
  presentación (la arma el script).
- **`dividida`** `[foto_a, foto_b]`: dos personas frente a frente, una foto por mitad.
- **`ruta`** en una foto: el localizador se acerca a la zona, enciende cada departamento a su turno y un trazo los
  une en orden; con un solo `depto`, el localizador dice dónde queda (1.7 s tras entrar).
- **explica `continua`**: la pantalla sigue con corte invisible y solo entra lo nuevo.
- **`red`** sin estilo: organigrama por niveles; con `"estilo": "tablero"`, cada persona en un cuadrito tipo foto de
  expediente que entra cuando la voz la nombra y un hilo que une a dos cuando el hecho los relaciona. Cabe 3 × 2 en
  9:16 (hasta 6 personas cómodas; 8 como máximo). Sin tachas ni marcas sobre las caras.

## La cámara

Una foto lleva un solo empuje lento y, a lo más, un corte limpio a la cara de la persona que la voz nombra (la tarjeta
de persona). Las tarjetas, las animaciones y la red quedan quietas: se mueve lo de adentro. Transiciones limpias
(corte o fundido); nada de barridos ni empujes laterales. (En la mesa de archivo la cámara no se mueve nunca y no hay
transiciones.)

## Lo que medían los avisos del motor propio

V21 (el mapa `vias` quieto si la primera capa tarda), V22 (ningún cambio de plano a ± 0.4 s de una cifra, una tarjeta
de persona o el titular) y la variedad «por cada 4 fotos, una composición distinta» de H26 nacieron con este motor.
Mientras `guion --check` los marque, se cumplen en el guion (núcleo, «Recompensa, escalera e imagen»).
