# Total Tools: guía para Claude Code

Panel de envíos de una tienda de herramientas en Perú, formulario de pedido y
seguimiento del cliente. Firebase (Hosting, Functions, Firestore, Storage) y
GitHub Pages.

## Forma de trabajar
- Responder siempre en español, claro y sin tecnicismos innecesarios.
- Cambios grandes o nuevos: investigar, proponer el plan por fases y esperar
  el «ok» antes de tocar código. Luego ejecutar fase por fase.
- No romper lo que ya funciona: leer el código y `docs/INVARIANTES.md` antes
  de mover algo.
- Cada fase termina con: pruebas en verde, prueba de mutaciones sobre lo
  nuevo, revisión en el navegador (celular y computadora) y commit en la rama
  de trabajo. El usuario publica con `git push origin main`.
- Dar los comandos al usuario de a uno por línea.

## Comandos
- Pruebas (todas, sin dependencias): `node tests/correr.js`
- Si hay Playwright, las pruebas también abren el navegador: accesibilidad
  (`tests/accesibilidad.test.js`), presupuesto de peso y tiempo
  (`tests/presupuesto.test.js`) y capturas comparadas (`tests/pantallas.test.js`).
  Sin navegador (rápido): `SIN_NAVEGADOR=1 node tests/correr.js`.
  Si una pantalla cambia a propósito: `ACTUALIZAR_CAPTURAS=1 node tests/correr.js pantallas`
  y revisar las imágenes nuevas de `tests/referencias/` antes del commit.
- Estilo del servidor: `cd functions && npx eslint *.js`
- Compilar el sitio como en producción:
  `cd herramientas && npm ci && node construir.mjs <carpeta> https://total-tools-24ce8.web.app/`
- Publicar: GitHub Actions despliega Firebase y Pages al llegar a `main`.
  Functions solo se despliega si cambió `functions/`.

## Reglas del código
- Sin comentarios ni emojis en el código (los emojis de la interfaz se
  convierten en íconos y deben existir en `panel/pantalla/iconos.js`).
- Scripts clásicos con `defer` que comparten `window`; nada de `import`.
- Todo texto que venga del cliente se escapa (`escH`, `escU`, `esc`) y el
  servidor lo vuelve a limpiar. Links: solo `https`.
- Cuidar lecturas y escrituras de Firestore: cachear en el servidor, no leer
  por cada visita, escribir solo lo que cambió.
- El servidor que escribe en `panel/shipments/items` usa `_conMts(...)` para
  que el panel lo sincronice.
- Pruebas con datos inventados, nunca datos reales de clientes.
- Colores: no agregar colores escritos a mano. `tests/colores.test.js` frena
  que crezcan; se usan los tokens de la paleta.

## Diseño
- Accesibilidad: todo botón de solo ícono lleva `aria-label` y `title`;
  contraste mínimo 4.5 (3 en texto grande); toque mínimo 24 px.
  `panel/pantalla/accesible.js` da rol, nombre y teclado a los `div`/`span`
  con `onclick` (mejor usar `<button>` en código nuevo).
- Marca: teal `#02787c` (acción principal) y rojo `#f70303` (solo urgente o
  destructivo). El resto en negro, blanco y grises.
- Panel con tema oscuro y claro; seguimiento del cliente en claro.
- Dos estilos (Configuración → Apariencia): **Clásico, por defecto** (el
  oscuro es la paleta de antes del rediseño: fondo `#0d1117`, azul `#388bfd`,
  estados de color por etapa) y **Total** (teal y grises). El oscuro clásico
  vive en `panel/pantalla/clasico.css`, generado con
  `python3 herramientas/clasico.py`; no se edita a mano.
- Movimiento: animar solo `transform` y `opacity`, 120 a 300 ms, y respetar
  `prefers-reduced-motion`.

## Seguridad
- Las claves de Shalom y los secretos viven en Secret Manager. Nunca en el
  código, en el chat ni en los registros.
- Los links de seguimiento llevan token (`t1_…`); los antiguos sin token se
  cierran al finalizar el pedido.
- La CSP es la misma en `index.html`, `formulario.html` y `seguimiento.html`;
  un dominio nuevo debe ir en las tres.

## Dónde está cada cosa
- `docs/README.md`: punto de entrada de la documentación.
- `docs/ARQUITECTURA.md`: qué hay en cada archivo.
- `docs/INVARIANTES.md`: reglas del negocio que no se pueden romper.
- `docs/DEUDA.md`: problemas conocidos.
- `functions/index.js`: endpoints (`formApi?action=…`) y trabajos programados.
- `cliente/`: formulario y seguimiento. `panel/`: el panel por capas.
