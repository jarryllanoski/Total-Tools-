# Stock de proveedores

`panel/config/stock.js` (se carga al abrirlo con 📦 en Recursos o en EN
PROCESO).

## Cómo funciona
- El panel lee el archivo en el navegador: Excel/CSV con SheetJS y PDF con
  pdf.js (las mismas librerías que ya usa la cotización). Los CSV se leen como
  UTF-8 y, si no lo son, como Windows (Latin-1).
- De cada fila saca código, descripción, stock y precio. Busca los títulos en
  las primeras 30 filas; si no hay, primera columna = código y segunda =
  descripción. En PDF, línea por línea. Hasta 300 000 productos por archivo.
- Sube a Storage `stock/<id>/original.<ext>` (hasta 200 MB) y
  `stock/<id>/indice.json(.gz)` (comprimido con gzip si el navegador puede).
  La ficha queda en Firestore `panel/stock/fuentes/<id>`.
- Al buscar, baja cada índice una sola vez y lo guarda en IndexedDB del
  equipo; no lee Firebase en cada búsqueda. La búsqueda usa MiniSearch
  (prefijos y errores pequeños, todas las palabras); si no carga, usa una
  búsqueda simple por palabras.
- «➕ Pedir» agrega `código · descripción` a los ítems del proveedor.

## Seguridad
- `storage.rules`: `stock/` solo para administradores (leer, subir hasta
  200 MB, borrar). Las listas de precios no son públicas.
- `panel/**` en Firestore ya es solo de administradores.
- No hay código nuevo en el servidor ni librerías nuevas en Functions.
- Las reglas de Storage se publican solas desde GitHub Actions cuando cambia
  `storage.rules` (paso «Publicar las reglas de archivos»).
