# Portafolio v3

Con Node 24.11 o posterior, ejecutar `npm ci` y `npm run dev`. Usar `npm run typecheck`, `node tests/trigram.mjs` y `npm run build` antes de probar el sitio estático con `npm run preview`. Vercel publica `dist/`.

Con Chrome instalado y el preview en `http://localhost:4321`, ejecutar `npm test` en otra terminal. Playwright comprueba ambos idiomas con axe-core, detecta desplazamientos y desbordamientos, valida los PDF y comprueba las interacciones y el contenido de OneCtrl. Las capturas quedan en `.qa/`.

## Rutas y navegación

En `/` y `/en`, el desplazamiento es continuo. Las flechas y el índice permiten saltar entre proyectos. También se puede deslizar horizontalmente. El idioma conserva el proyecto y el ancla de la demo. Las fichas, los visores y los idiomas se abren en la misma pestaña. Los sitios externos se abren aparte. Las fichas con desplazamiento natural están en `/proyectos/[slug]` y `/en/projects/[slug]`. Los identificadores son `gradeo`, `onectrl`, `studio`, `a21`, `londres` y `cevichess`.

Los visores `/cv` y `/en/cv` usan PDF.js únicamente en esas rutas. Ambos documentos originales son de una página tamaño carta. Si se reemplazan por documentos de varias páginas habrá que ampliar el visor y las pruebas.

## Movimiento y capturas

El monograma GL se transforma en un nudo ASCII durante la primera visita de cada sesión. El lienzo interpola entre superficies y proyecta las rotaciones en cuatro dimensiones. El botón con la órbita pausa las animaciones y recuerda la preferencia durante la sesión. El sitio respeta el movimiento reducido del sistema.

Las capturas se amplían en un diálogo. Pulsa la imagen para alternar entre la vista ajustada y el zoom. Puedes desplazarte dentro de la imagen ampliada. Para salir, pulsa Cerrar, usa Escape o toca fuera de la imagen. Entre las demos, solo el render de A21 en Super Motion Studio conserva los controles de video.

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
- La ficha de OneCtrl enlaza la pieza Farmacia con atribución al autor. El motor de ceviCHESS se documenta con resultados reales de la partida de la Ópera y el cliente móvil. No hay un motor de ajedrez en el navegador.
