# Compras y alistado (flujo de almacén)

1. **Listas de proveedores** (`panel/config/stock.js`): PDF tipo tarjetas (SFR)
   o tabla (Frank Ruiz), Excel o CSV. Se guarda código, descripción, costo
   (el precio más bajo), precio de lista, unidades por caja y página. 📊
   descarga el Excel limpio. Medido con los catálogos reales: SFR 1750/1757 y
   Frank Ruiz 1421/1432 con precio.
2. **Comprobante** (`functions/comprobante.js`, versión 4): ticket y A4
   (`# CAN. UND COD.`), con precio de venta por unidad (`venta`).
3. **Cotización**: ➕ agrega ramas (batería, cargador…) como productos con
   `rama: true, de: <código principal>`; sugerencias por voltaje y Ah. Margen
   = venta − costo del producto y sus ramas.
4. **Pedido del día** (`panel/config/compras.js`): por proveedor, más barato
   sugerido, ramas incluidas, aviso de caja, número de orden, WhatsApp y Excel.
   Recibido por cantidades (`compra.recibidos`, `compra.sobra`).
5. **Alistar** (`panel/pedidos/alistar.js`): por pedido o por producto; toque,
   código de barras (BarcodeDetector o ZXing) o etiqueta con Google Cloud
   Vision (`functions/visionEtiqueta.js`, vía `shalomPuerta` op
   `leerEtiqueta`, solo administradores, tope diario en `panel/vision`, 1000 por defecto o `panel/seguridad.visionTope` (100–5000)).
   Códigos de barras aprendidos en `panel/ean` (un campo `e<ean>` por código).
   Falta/Dañado borra `compra` y vuelve al Pedido del día.
6. **Cotizaciones** (`panel/config/comparar.js`, módulo `comparar`): por cada
   producto activo de un pedido EN PROCESO (no en tienda, no comprado, no
   quitado) guarda `r.ofertas[proveedorId] = {hay, precio, cant, t, f}` y en el
   proveedor `respuesta` y `consulta`. Lee PDF (pdf.js en el equipo), foto
   (Vision `DOCUMENT_TEXT_DETECTION` vía `leerEtiqueta` con `modo: documento`),
   link (solo si la CSP y el sitio lo permiten) o texto pegado; empareja solo
   con los códigos pedidos y tolera letras parecidas. Elegir asigna
   `proveedor` y `costo`. Decidir: `listos` → POR ALISTAR; faltantes →
   reemplazo, otro, `espera`, `quitado` (fuera de compras y alistado) o anular
   (`openDel`). La sección Proveedores usa `suppResumen` (lista.js).
7. **Inventario** (`panel/config/inventario.js`, módulo `inventario`): lista en
   `panel/inventarioCat` (texto compacto, 1 lectura, guardada en el equipo) con
   meta en `panel/inventario`; conteos en `panel/inventario/conteos/c_<código>`
   (`n`, `ubic`, `u`, `t`, `dev`, `fuera`) y movimientos en
   `panel/inventario/movs` (registro nuevo por acción, conteo y movimiento en
   un solo commit; «sumar» usa `increment`). Sincroniza cada 15 s solo lo nuevo
   (`t >`). Cola local sin conexión. Las funciones de nube viven en el módulo y
   usan `window._fbBase` de `nube.js`.
8. **Auditoría**: `hist` del pedido (compra, recibido, alistado, falta, …),
   `alistado` por producto (quién, cuándo, cómo), Avisos → Acciones y el
   calendario (📋 alistados, ⚠️ faltas y diferencias).

## Activar Google Cloud Vision (una vez)
`gcloud services enable vision.googleapis.com --project total-tools-24ce8`
(o en la consola de Google Cloud → APIs → Cloud Vision API → Habilitar). Usa la
cuenta de servicio de las Functions; no hay claves en el código.

## Guías, plantillas y Toby (`panel/config/guias.js`, módulo `guias`)
Contenido base en el código (`BASE`); lo editado o nuevo se guarda en
`panel/guias.l` (JSON) y gana sobre la base (borrar una base la marca
`borrado`). Formato de ficha: `#`, `##`, `>`, `1. t | d`, `[color] t | a; b`,
`- t | d`, `!`, `@plantilla:id`. Colores fijos `--ficha-*` en `tema.css`.
Imagen: SVG con `foreignObject` → canvas → PNG. Toby busca sin IA en guías,
plantillas y `Ayuda.docs()` con sinónimos y tolerancia a tipeo; cuenta usos en
`panel/toby.c` y guarda preguntas sin respuesta en `panel/toby.s`. El botón
flotante (`panel/pantalla/toby-flota.js`) lo carga `ayuda-puerta.js` 1,5 s
después de abrir.
