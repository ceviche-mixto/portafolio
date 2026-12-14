# Portafolio v3

Con Node 24.11 o posterior, ejecutar `npm ci` y `npm run dev`. Usar `npm run typecheck`, `node tests/trigram.mjs` y `npm run build` antes de probar el sitio estático con `npm run preview`. Vercel publica `dist/`.

Con Chrome instalado y el preview en `http://127.0.0.1:4321`, ejecutar `npm test` en otra terminal. Playwright comprueba ambos idiomas con axe-core, detecta desplazamientos y desbordamientos, valida los PDF y comprueba las interacciones y el contenido de OneCtrl. Las capturas quedan en `.qa/`.

## Fuentes de los proyectos

- GRADEO replica localmente la similitud por trigramas con intersección sobre unión de conjuntos, umbral 0,1 y coincidencia literal parcial. Las tildes cuentan.
- Super Motion Studio coordina desde Node.js el dibujo determinista en Canvas con Chromium sin GPU. Cada cuadro RGBA se transmite a FFmpeg respetando el control de flujo. Python mezcla y mide el audio. El motor verifica el archivo decodificado y exige un pico de memoria RSS inferior a 750 MB antes de publicar.
- La auditoría local del render A21 registró 450 cuadros únicos de 1080 × 1920 en 15 segundos, H.264 a 30 fps, AAC a 48 kHz sin interrupciones y un pico RSS de 650,2 MB. Es una medición de esa ejecución. Los tres fotogramas WebP provienen de las vistas previas locales de A21.
- El inspector recorre copias locales sin audio de 360 y 540 px de ancho. Solo descarga el video al pedir un cuadro o cambiar de calidad. El valor 450 representa el límite de 15 segundos y muestra el último cuadro disponible.
- Los selectores muestran capturas de páginas públicas de [GRADEO](https://gradeo.vercel.app/tops), [Estudio A21](https://a21-arquitectura.vercel.app/) y [OneCtrl](https://www.onectrl.es/#negocios).
- La captura de LONDRES usa el cliente móvil local con contenido de ejemplo. La demo ofrece tres respuestas de muestra. El analizador opcional procesa el audio localmente y detiene la captura al salir de la sección.
- ceviCHESS muestra las jugadas 6, 10 y 17 de blancas en la [partida de la Ópera](https://en.wikipedia.org/wiki/Opera_Game). El motor local evaluó las posiciones a profundidad 10. El lector de capturas reconoció las tres disposiciones completas. La interfaz móvil se capturó con el resultado local de la jugada 17. La demo reproduce esos datos sin ejecutar el motor en el navegador.
