---
name: "Giancarlo Larios"
description: "Portafolio bilingüe con una escultura ASCII y un planeta de seis barrios sobre el horizonte índigo de Astra."
colors:
  hud: "#ffba94"
  amber: "#ffd0ad"
  obsidian: "#090918"
  panel: "#1c1932"
  ivory: "#fff8f4"
  muted: "#c8c6de"
  line: "#aca3da42"
typography:
  display:
    fontFamily: "Manrope, Manrope Fallback, sans-serif"
    fontSize: "clamp(3rem, min(7.5vw, 13svh), 6rem)"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "-0.04em"
  signature:
    fontFamily: "Bodoni, Bodoni Fallback, serif"
    fontSize: "1em"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.04em"
  headline:
    fontFamily: "Manrope, Manrope Fallback, sans-serif"
    fontSize: "clamp(2.1rem, 4vw, 4.1rem)"
    fontWeight: 650
    lineHeight: 1.05
    letterSpacing: "-0.04em"
  title:
    fontFamily: "Manrope, Manrope Fallback, sans-serif"
    fontSize: "clamp(2.1rem, 4vw, 3.6rem)"
    fontWeight: 650
    lineHeight: 1.05
    letterSpacing: "-0.04em"
  body:
    fontFamily: "Manrope, Manrope Fallback, sans-serif"
    fontSize: "clamp(1rem, 1.23vw, 1.2rem)"
    fontWeight: 400
    lineHeight: 1.6
  story:
    fontFamily: "Manrope, Manrope Fallback, sans-serif"
    fontSize: "clamp(1rem, 1.39vw, 1.25rem)"
    fontWeight: 400
    lineHeight: 1.65
  label:
    fontFamily: "Plex, Plex Fallback, monospace"
    fontSize: "0.8rem"
    fontWeight: 400
rounded:
  button: "40px"
  choice: "28px"
  circle: "50%"
  screen: "16px"
  capture: "12px"
  preview: "8px"
  search: "6px"
  close: "32px"
spacing:
  head: "clamp(72px, 10svh, 96px)"
  foot: "clamp(76px, 11svh, 110px)"
  index: "66px"
  actions: "14px"
  compact: "8px"
  columns: "6%"
components:
  brand:
    textColor: "{colors.ivory}"
  button-primary:
    backgroundColor: "{colors.hud}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.button}"
    padding: "0 clamp(18px, 1.75vw, 28px)"
  button-primary-hover:
    backgroundColor: "{colors.amber}"
  button-secondary:
    backgroundColor: "#100f2b66"
    textColor: "{colors.ivory}"
    rounded: "{rounded.button}"
    padding: "0 clamp(18px, 1.75vw, 28px)"
  index:
    textColor: "{colors.muted}"
    height: "{spacing.index}"
  index-current:
    textColor: "{colors.hud}"
  index-select:
    backgroundColor: "{colors.obsidian}"
    textColor: "{colors.hud}"
    height: "44px"
    width: "100%"
  magnify:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ivory}"
    rounded: "{rounded.close}"
    padding: "0 18px"
  direction:
    textColor: "{colors.ivory}"
    rounded: "{rounded.circle}"
  direction-hover:
    textColor: "{colors.hud}"
  choice:
    backgroundColor: "#10141c"
    textColor: "{colors.ivory}"
    rounded: "{rounded.choice}"
    padding: "6px 13px"
  choice-selected:
    backgroundColor: "#362638"
    textColor: "{colors.hud}"
  search:
    backgroundColor: "{colors.obsidian}"
    textColor: "{colors.ivory}"
    rounded: "{rounded.search}"
    height: "48px"
    width: "100%"
    padding: "0 12px 0 44px"
  close:
    backgroundColor: "{colors.ivory}"
    textColor: "{colors.obsidian}"
    rounded: "{rounded.close}"
    padding: "0 18px"
  close-hover:
    backgroundColor: "{colors.hud}"
  motion:
    textColor: "{colors.ivory}"
  name:
    typography: "{typography.display}"
    textColor: "{colors.ivory}"
---

# Design System: Giancarlo Larios

## Overview

**Creative North Star** · «El horizonte de Astra»

Un horizonte índigo cruza la pantalla detrás del nombre de Giancarlo Larios. Dos órbitas finas rodean un nudo de caracteres violetas y melocotón. El apellido en cursiva y el punto de color cierran la firma.

Al bajar, la escultura deja paso a un planeta de fieltro y vinilo con un barrio por proyecto. Giancarlo camina de uno a otro mientras los proyectos alternan imagen y texto. La mitad inferior del planeta sigue escrita con caracteres: lo que se ve en 3D es código a medio compilar. Cada ficha empieza dentro de su barrio, con algo que tocar. En las páginas de lectura, el horizonte queda atenuado y las líneas finas separan los temas.

**Key Characteristics**

- Nombre en dos líneas y punto melocotón.
- Escultura ASCII en Canvas sobre un cielo continuo.
- Un planeta, seis barrios y un solo personaje que los recorre.
- Índices numéricos, controles circulares y capturas sin recortes.

## Colors

El marfil y la lavanda sostienen la lectura sobre el índigo. El melocotón señala dónde actuar y el ámbar da énfasis a las palabras.

### Primary

- **Melocotón** (`#ffba94`) identifica el monograma, el punto de la firma, la acción principal, el foco, el idioma actual y el progreso.

### Secondary

- **Ámbar claro** (`#ffd0ad`) distingue fechas, tipos de proyecto y títulos en cursiva. Aclara el botón principal al pasar el puntero.

### Neutral

- **Obsidiana** (`#090918`) cubre el fondo, la cabecera al desplazarse y el texto del botón principal.
- **Índigo de panel** (`#1c1932`) enmarca la vista previa flotante y respalda el enlace de salto al contenido.
- **Marfil** (`#fff8f4`) ilumina títulos, enlaces y etiquetas de acción.
- **Lavanda** (`#c8c6de`) reúne descripciones, ubicación, pies de imagen y opciones de navegación inactivas.
- **Violeta translúcido** (`#aca3da42`) dibuja separadores y la parte pendiente de la línea de progreso.

La escultura tiene su propia escala de diez tintas, desde `#5445aa` hasta `#fff9f1`. Cada nivel de luz corresponde a un signo de `.:+x*%#8@&`. Esta escala pertenece al dibujo en Canvas.

## Typography

**Manrope** (`sans-serif`) da forma al nombre, la navegación y los párrafos. **Bodoni Moda** (`Bodoni, serif`) introduce el contraste de la cursiva. **IBM Plex Mono** (`Plex, monospace`) alinea cifras y contadores. Las tres se sirven en WOFF2 local. Cada una tiene de respaldo una letra del sistema ajustada a su medida (`Manrope Fallback`, `Bodoni Fallback` y `Plex Fallback`), para que el texto no salte si la red va lenta.

### Hierarchy

- **Nombre** en Manrope 600 con interlineado 1 y ajuste de −0,04 em. El apellido hereda el tamaño y cambia a Bodoni 500 cursiva. Hasta 800 px de ancho, el nombre usa `clamp(3rem, min(16vw, 8.8svh), 5rem)`.
- **Proyectos y secciones** en Manrope 650, interlineado 1,05 y ajuste de −0,04 em. Los títulos de proyecto crecen hasta 4,1 rem en el recorrido y hasta 4,9 rem en su ficha. Los de sección alcanzan 3,6 rem y los de cada demo, 1,6 rem. En el relato de cada caso, los subtítulos en Bodoni 500 cursiva tienen interlineado 1,25.
- **Lectura** en Manrope. Los resúmenes ocupan hasta 40 caracteres tipográficos (`40ch`, interlineado 1,6), los casos hasta `67ch` (1,65) y el texto del CV hasta `52ch` (1,6).
- **Numeración** en Plex 400 a 0,8 rem en el índice de proyectos y a 0,84 rem en la barra inferior. Los nombres de los proyectos se mantienen en Manrope.

## Layout

El contenido se centra en el 86 % del ancho, con un máximo de 1320 px. Hasta 1050 px ocupa el 91 %. La portada reserva la altura de la cabecera y la barra inferior dentro de `100svh`. Esas medidas también compensan la posición de los enlaces internos.

- **Portada.** En escritorio, el nombre ocupa la izquierda y la escultura la derecha. Hasta 800 px, el dibujo queda encima de la firma centrada y la navegación pasa a una segunda fila. Si la altura es de 550 px o menos y hay al menos 560 px de ancho, la firma vuelve a la izquierda.
- **Proyectos.** Las columnas de texto e imagen miden `0.85fr` y `1.2fr` y las separa un 6 %. Los proyectos pares invierten sus posiciones. En vertical o hasta 800 px, la imagen precede al texto y deja 12 px de separación. Entre un proyecto y el siguiente quedan `16svh`, para que el planeta tenga sitio al girar. Al girar el móvil o cambiar la ventana se conserva el proyecto, no la altura.
- **Fichas.** El barrio ocupa la primera pantalla. Su texto y su demo van a la izquierda, en una columna de `min(32rem, 43vw)`, y el 3D se apaga antes de tocarla. En vertical o hasta 800 px, el barrio queda arriba y fijo, con el 54 % del alto, y el texto pasa por debajo. El encuadre de cada barrio está en `barrio.css` y depende solo de la ventana, para que el viaje desde la portada termine donde la ficha empieza.
- **Lectura.** Debajo del barrio, los casos emplean columnas de `0.91fr` y `1.18fr` separadas un 6 %. La demostración se centra y admite hasta 960 px. El CV deja un 8 % entre el resumen y el documento. Los casos pasan a una columna a 830 px y el CV a 860 px.
- **Cierre.** Trayectoria y contacto comparten una fila de `1.6fr 1fr`. Hasta 740 px y con más de 550 px de alto se apilan. Las líneas de 1 px separan las experiencias y los enlaces.

## Elevation & Depth

El fondo fijo de Super Motion Studio utiliza `/sky.webp` y, en portada, `/sky.mp4` cuando el vídeo puede reproducirse. El cielo se encuadra al 73 % horizontal y al centro vertical. El degradado oscurece la izquierda en escritorio y la parte inferior en móvil. En las páginas interiores, el cielo tiene una opacidad de 0,32.

**The Astra Rule.** Al recorrer los proyectos, la captura debe quedar por delante de la escultura y del planeta. El barrio asoma por encima y el resto la rodea. Junto al texto, el planeta se desvanece.

La noche del planeta está horneada: luz cenital violeta, un contraluz cálido y farolas que se encienden al llegar. Lo que se mueve proyecta sombra en vivo. A21 es el único barrio donde amanece.

**Shadow Vocabulary**

- El vídeo en el recorrido proyecta una sombra amplia (`0 20px 60px -20px #030313aa`).
- La miniatura de 280 × 180 px junto al puntero lleva una sombra más corta (`0 18px 32px #0006`).
- Las capturas admiten una inclinación de hasta 3° por eje con puntero preciso y movimiento activo. El visor cubre el fondo con `#050512f5`.

## Shapes

Las acciones principales y secundarias tienen extremos redondos (40 px de radio). Las opciones de la galería usan 28 px y las flechas son circulares. Los marcos de galería tienen 16 px de radio, las capturas del recorrido 10 px y el campo de búsqueda 6 px. Los iconos SVG comparten un área de 24 × 24 unidades, trazo redondeado y color heredado.

## Components

### Firma y escultura ASCII

El monograma GL de la cabecera acompaña a «ceviche-mixto». En la primera entrada sin ancla, los caracteres del monograma se dispersan y forman el nudo en Canvas. Una tecla, un toque o el desplazamiento omiten la apertura. Las superficies del nudo, el anillo, el toro de Clifford y el lazo comparten puntos para conservar la continuidad del movimiento.

El botón orbital permite pausar las animaciones durante la sesión. Una diagonal indica la pausa. Con `prefers-reduced-motion: reduce`, el control se oculta, la figura queda estática en cada parada y se conserva la navegación por anclas.

### Demos de las fichas

Los mandos van sueltos sobre el cielo, sin caja que los agrupe. Cada demo tiene un título que dice qué se hace, una línea de contexto, los mandos y una frase de estado. Todo lo que se arrastra tiene también un mando de teclado, y los datos de ejemplo se identifican como tales. Cada barrio usa su tinta en los mandos y el melocotón se reserva para la acción principal.

La respuesta se ve en dos sitios: la pieza del barrio se mueve y el texto lo cuenta. En pausa solo cambia el resultado, sin recorrido.

### Viajes

Entrar en una ficha es un único plano: la captura y el texto se apartan, la cámara baja al barrio y la página siguiente empieza en ese mismo encuadre. Entre fichas, el planeta gira un barrio. Un viaje dura menos de dos segundos y Escape lo salta.

### Acciones

Un botón melocotón da prioridad a la acción principal de cada grupo. La alternativa lleva texto marfil, fondo `#100f2b66` y un borde de 1 px que se vuelve melocotón al pasar el puntero. Los botones del grupo dejan 14 px entre sí en escritorio y 8 px en móvil. Su altura mínima parte de 54 px, baja a 48 px hasta 800 px de ancho y a 44 px en ventanas de hasta 600 px de alto.

### Navegación

La cabecera mantiene a mano el idioma y el acceso a las secciones. La barra inferior de la portada muestra tres destinos, una línea de progreso de 1 px y dos flechas. En los extremos, la flecha desactivada conserva una opacidad de 0,38.

El índice de proyectos subraya la selección y muestra los nombres junto a su número. A 1120 px de ancho o menos, un selector nativo de 44 px de alto permite elegir el proyecto por nombre. A 800 px o menos, el índice pasa de 66 a 48 px de alto.

### Galería y visor

Una lupa circular señala las capturas ampliables. Los selectores se ajustan a varias filas con separaciones de 8 px. Tanto el puntero como `aria-pressed="true"` destacan la opción en melocotón sobre `#362638`.

Dentro del visor, «Ampliar» y «Ajustar» alternan en el botón izquierdo. También se puede pulsar la imagen para cambiar la escala. Al ampliar, la imagen se desplaza dentro de su propia área y «Cerrar» se mantiene fijo arriba a la derecha. El botón de cierre pasa de marfil a melocotón al recibir el puntero.

### Buscador de ejemplo

El campo de GRADEO deja 44 px a la izquierda para la lupa. La leyenda identifica los nombres ficticios y la columna numérica alinea los porcentajes en Plex. Una región de al menos 108 px recibe hasta tres resultados y anuncia la consulta vacía o sin coincidencias.

### CV y contacto

El botón de descarga se sitúa junto al resumen. El control de ampliación permanece desactivado hasta que se dibuja la primera página. Si falla la vista previa, aparece un aviso y la descarga sigue disponible. Al copiar el correo, un mensaje de estado confirma la acción o propone la copia manual durante tres segundos.

## Do's and Don'ts

### Do:

- **Do** conservar la proporción de cada captura con `object-fit: contain`.
- **Do** comprobar a 320 px que se pueda llegar a proyectos y CV con los dos enlaces visibles.
- **Do** mantener el contorno de foco de 3 px con 4 px de separación.

### Don't:

- **Don't** reducir los mandos circulares por debajo de 44 × 44 px.
- **Don't** extender las sombras de vídeos y vistas previas al texto ni a los botones.
- **Don't** exigir movimiento o un puntero preciso para abrir un proyecto, ampliar una captura o usar una demo.
- **Don't** tapar la página con un efecto cuando la cámara puede llevar hasta la siguiente.
