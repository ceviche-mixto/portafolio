# Portafolio v3

Con Node 24.11 o posterior, ejecutar `npm ci` y `npm run dev`. Usar `npm run typecheck`, `node tests/trigram.mjs`, `node tests/chess.mjs`, `node tests/demos.mjs` y `npm run build` antes de probar el sitio estático con `npm run preview`. Vercel publica `dist/`.

Con Chrome instalado y el preview en `http://localhost:4321`, ejecutar `npm test` en otra terminal. Playwright comprueba ambos idiomas con axe-core, detecta desplazamientos y desbordamientos, valida los PDF, juega la demo de cada ficha, recorre los viajes entre páginas y revisa el contenido de OneCtrl. Las capturas quedan en `.qa/`.

## Rutas y navegación

En `/` y `/en`, el desplazamiento es continuo. Las flechas y el índice permiten saltar entre proyectos. También se puede deslizar horizontalmente. El idioma conserva el proyecto y el ancla de la demo. Las fichas, los visores y los idiomas se abren en la misma pestaña. Los sitios externos se abren aparte. Las fichas con desplazamiento natural están en `/proyectos/[slug]` y `/en/projects/[slug]`. Los identificadores son `gradeo`, `onectrl`, `studio`, `a21`, `londres` y `cevichess`.

Los visores `/cv` y `/en/cv` usan PDF.js únicamente en esas rutas. Ambos documentos originales son de una página tamaño carta. Si se reemplazan por documentos de varias páginas habrá que ampliar el visor y las pruebas.

## Movimiento y capturas

El monograma GL se transforma en un nudo ASCII durante la primera visita de cada sesión. El lienzo interpola entre superficies y proyecta las rotaciones en cuatro dimensiones. El botón con la órbita pausa las animaciones y recuerda la preferencia durante la sesión. El sitio respeta el movimiento reducido del sistema.

Las capturas se amplían en un diálogo. Pulsa la imagen para alternar entre la vista ajustada y el zoom. Puedes desplazarte dentro de la imagen ampliada. Para salir, pulsa Cerrar, usa Escape o toca fuera de la imagen. Entre las demos, solo el render de A21 en Super Motion Studio conserva los controles de video.

### El planeta y sus seis barrios

Detrás de los proyectos hay un planeta con un barrio por proyecto, y Giancarlo camina por él. `src/scripts/planet.ts` lo dibuja con WebGL2, sin librerías. `world.ts` lo coloca en la portada y `barrio.ts`, en cada ficha. La mitad inferior se dibuja con caracteres, como la escultura.

La geometría y la luz se calculan fuera del sitio con `motion/planeta/`, que usa las cabeceras de motor-cpp. El resultado son `public/planeta.bin` y `public/planeta-dia.bin`, comprimidos con gzip. Para rehacerlos, ejecuta esto en Git Bash desde la raíz del portafolio. Supone que `Motion Graphics` es una carpeta vecina y tarda unos cinco minutos.

```bash
g++ -std=gnu++20 -O2 -mavx2 -mfma -Wa,-muse-unaligned-vector-move -I motion/planeta -I '../Motion Graphics/motor-cpp/src' motion/planeta/planeta.cpp -o planeta.exe -static
./planeta.exe planeta.bin 320
for f in planeta planeta-dia; do gzip -9 -n -c $f.bin > public/$f.bin; done
rm planeta.exe planeta.bin planeta-dia.bin
node motion/planeta/carteles.mjs
```

La última orden repite los carteles de `public/images/barrios/`. Se ven hasta que arranca el 3D. Si falta WebGL2 o el navegador ahorra datos, se quedan, y se retiran las demos de Super Motion Studio, A21 y ceviCHESS, que dependen de él.

### Las fichas

La primera pantalla de cada ficha es el interior de su barrio, con una demo que mueve las piezas del 3D. En móvil el barrio se queda fijo arriba mientras se usan los mandos.

| Ficha | Demo | Código |
|---|---|---|
| GRADEO | Elegir secciones hasta quedarse sin cruces | `barrios/Semana.astro`, `lib/week.ts` |
| OneCtrl | Cobrar en tienda, gimnasio o restaurante | `barrios/Caja.astro`, `lib/shop.ts` |
| Super Motion Studio | Dirigir una toma y descargarla en MP4 | `barrios/Toma.astro`, `scripts/mp4.ts` |
| A21 | Mover el sol de Chiclayo en los dos solsticios | `barrios/Sol.astro`, `lib/sun.ts` |
| LONDRES | Cortar la voz en tramos, con ejemplo o micrófono | `barrios/Voz.astro`, `scripts/voice.ts` |
| ceviCHESS | Dar el mate de la Ópera o jugar contra el motor | `barrios/Tablero.astro`, `lib/chess.ts` |

El audio del micrófono se analiza en el navegador. No se graba ni se envía. Los productos, los precios, los cursos y los horarios son de ejemplo.

De la portada a una ficha, la cámara entra en el barrio. De una ficha a la siguiente, el planeta gira. La vuelta usa la caché de «Atrás» del navegador y sale por el mismo camino. Si algo de esto no está disponible, se usa el efecto de la boca. Con el movimiento en pausa se cambia de página sin animación. Escape salta cualquier viaje.

### Fondo de Super Motion Studio

El fondo se genera fuera del sitio. La compilación de Astro usa los archivos de `public/`. Para reproducir la toma con el entorno de Astra Native preparado, copia `motion/` como `brands/glsky/` en el motor. Estos comandos de PowerShell parten de la raíz del portafolio y suponen que ambos proyectos son vecinos.

```powershell
$astra = '../astra-a21-native'
$ffmpeg = (Get-ChildItem "$astra/.venv/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg*.exe").FullName
node "$astra/core/render.js" --brand glsky --frames (0..239 -join ',')
& $ffmpeg -framerate 30 -start_number 0 -i "$astra/work/glsky/frame-%02d.png" -vf transpose=2,scale=1440:810:out_color_matrix=bt709 -c:v libx264 -threads 3 -crf 18 -an -pix_fmt yuv420p -colorspace bt709 -color_trc bt709 -color_primaries bt709 -movflags +faststart public/sky.mp4
& $ffmpeg -i public/sky.mp4 -frames:v 1 -quality 90 public/sky.webp
```

El período es de ocho segundos a 30 fps. La última muestra queda un cuadro antes del retorno a la primera. La versión estática procede del primer cuadro del MP4.

## Fuentes de los proyectos

- GRADEO replica localmente la similitud por trigramas con intersección sobre unión de conjuntos, umbral 0,1 y coincidencia literal parcial. Las tildes cuentan.
- Super Motion Studio coordina desde Node.js el dibujo determinista en Canvas con Chromium sin GPU. Cada cuadro RGBA se transmite a FFmpeg respetando el control de flujo. Python mezcla y mide el audio. El motor verifica el archivo decodificado y exige un pico de memoria RSS inferior a 750 MB antes de publicar.
- La auditoría local del render A21 registró 450 cuadros únicos de 1080 × 1920 en 15 segundos, H.264 a 30 fps, AAC a 48 kHz sin interrupciones y un pico RSS de 650,2 MB. Es una medición de esa ejecución. Los tres fotogramas WebP provienen de las vistas previas locales de A21.
- El inspector abre Farmacia. Las copias H.264 a 360 y 540 px conservan la pista AAC del máster, salvo A21, que es silencioso. Las dos obras de Midnight Bylaws se inspeccionan a 24 fps y las demás a 30. Super Motion Studio intervino en parte de la producción de La cuarta luz.
- Las vistas de GRADEO proceden del sitio público actual, con siete cursos locales de ejemplo. LONDRES usa exclusivamente capturas offline de la aplicación con datos sintéticos.
- La ficha de OneCtrl enlaza la pieza Farmacia con atribución al autor. El motor de ceviCHESS se documenta con resultados reales de la partida de la Ópera y el cliente móvil. `src/lib/chess.ts` es ese mismo motor pasado de C++ a TypeScript y juega en un hilo aparte. `tests/chess.mjs` compara la jugada, la puntuación y los nodos con los del programa original.
