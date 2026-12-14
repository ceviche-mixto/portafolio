# Portafolio v3

Con Node 24.11 o posterior, ejecutar `npm ci` y `npm run dev`. Usar `npm run typecheck`, `node tests/trigram.mjs` y `npm run build` antes de probar el sitio estático con `npm run preview`. Vercel publica `dist/`.

Con Chrome instalado y el preview en `http://127.0.0.1:4321`, ejecutar `npm test` en otra terminal. Playwright comprueba ambos idiomas con axe-core, detecta desplazamientos y desbordamientos, valida los PDF y comprueba las interacciones y el contenido de OneCtrl. Las capturas quedan en `.qa/`.

## Rutas y navegación

En `/` y `/en`, la rueda, las flechas verticales y los gestos recorren las tres escenas. Las flechas horizontales cambian de proyecto. El idioma conserva la selección. Las fichas con desplazamiento natural están en `/proyectos/[slug]` y `/en/projects/[slug]`. Los identificadores son `gradeo`, `onectrl`, `studio`, `a21`, `londres` y `cevichess`.

Los visores `/cv` y `/en/cv` usan PDF.js únicamente en esas rutas. Ambos documentos originales son de una página tamaño carta. Si se reemplazan por documentos de varias páginas habrá que ampliar el visor y las pruebas.

## Fuentes de los proyectos

- GRADEO replica localmente la similitud por trigramas con intersección sobre unión de conjuntos, umbral 0,1 y coincidencia literal parcial. Las tildes cuentan.
- Super Motion Studio coordina desde Node.js el dibujo determinista en Canvas con Chromium sin GPU. Cada cuadro RGBA se transmite a FFmpeg respetando el control de flujo. Python mezcla y mide el audio. El motor verifica el archivo decodificado y exige un pico de memoria RSS inferior a 750 MB antes de publicar.
- La auditoría local del render A21 registró 450 cuadros únicos de 1080 × 1920 en 15 segundos, H.264 a 30 fps, AAC a 48 kHz sin interrupciones y un pico RSS de 650,2 MB. Es una medición de esa ejecución. Los tres fotogramas WebP provienen de las vistas previas locales de A21.
- El inspector reproduce copias web de 360 y 540 px de ancho, H.264 yuv420p sin audio con faststart. El valor 450 representa el límite de 15 segundos y muestra el último cuadro disponible.
- Los selectores muestran capturas de páginas públicas de [GRADEO](https://gradeo.vercel.app/tops), [Estudio A21](https://a21-arquitectura.vercel.app/) y [OneCtrl](https://www.onectrl.es/#negocios).
- LONDRES combina capturas de HudOverlay en PyQt6 con texto de ejemplo y el cliente móvil local. El sitio no solicita acceso al micrófono.
- ceviCHESS muestra las jugadas 6, 10 y 17 de blancas en la [partida de la Ópera](https://en.wikipedia.org/wiki/Opera_Game). El motor local evaluó las posiciones a profundidad 10. El lector de capturas reconoció las tres disposiciones completas. El loop usa draw_guide del overlay de escritorio con esas posiciones. La interfaz móvil se capturó con el resultado local de la jugada 17. La demo reproduce esos datos sin ejecutar el motor en el navegador.
