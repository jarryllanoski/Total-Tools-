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

## Catálogos en PDF y precio de costo
- `filasDeCatalogo`: cada código de producto (letras + dígitos, al menos 3
  dígitos) es un ancla. Si los precios están en la misma línea del código es
  una **tabla** (Frank Ruiz): la fila es la franja entre códigos y el texto se
  ordena por columna (nombre, luego descripción). Si no, es un **catálogo de
  tarjetas** (SFR): la tarjeta va del código hacia abajo hasta el siguiente
  código de la misma columna; la descripción son las líneas pegadas al código.
- El costo es **el precio más bajo** de la fila (2 decimales). La cantidad por
  caja, MINI/MASTER y el número de ítem no se toman como precio ni stock.
- Índice versión 2. Lo subido con la versión 1 se vuelve a leer desde el
  original en Storage la primera vez que se abre (no hay que resubir).
- `ofertas(codigo)`: un precio por proveedor (su mejor), del más barato al más
  caro; los códigos se comparan sin guiones ni mayúsculas y con O = 0.
- La cotización usa estas ofertas en «Elegir» y en «⭐ Elegir el más barato».

## Compras del día y calendario (`panel/config/compras.js`)
- Junta faltantes de cotizaciones de pedidos EN PROCESO (sin `compra`) y los
  ítems a mano de cada proveedor. Sin proveedor elegido: el más barato.
- Enviar: WhatsApp al proveedor (sin clientes ni costos), marca cada ítem con
  `compra: {fecha, prov}` y guarda la orden en
  `panel/compras/meses/<AAAA-MM>` campo `<AAAA-MM-DD>.<proveedorId>`.
  Si falla guardar el historial, se quitan las marcas.
- Recibir: `compra.recibido` en el pedido (o `done` en el ítem a mano) y
  `recibido` en el historial. Lo no recibido sale como pendiente.
- Calendario: compras del documento del mes; nuevos por `createdAt`; enviados
  por `fechas.ENVIADO` o `shalomRegistradoEn`; finalizados por
  `fechas.FINALIZADO`. `fechas` se anota al guardar cuando cambia la etiqueta
  (`_fechasEstado` en `estado.js`); un pedido viejo no recibe fecha falsa.
