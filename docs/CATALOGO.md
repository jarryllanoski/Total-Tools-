# Catálogo y tienda pública

## Piezas
- `panel/config/catalogo.js` (módulo `catalogo`, botón 🛒 del encabezado):
  Excel → borrador, fotos, editor y publicar.
- `functions/catalogoFotos.js` + endpoint `catalogoFotos` (solo administradores,
  POST, lotes de 12): busca cada código en safari.com.pe (API de la tienda y, si
  falla, la página del producto), baja 2 tamaños y los guarda en
  `catalogo/img/<CODIGO>-t|m.<ext>`. Solo pide a safari.com.pe y su CDN,
  sigue hasta 3 redirecciones dentro de Safari y acepta solo jpg/png/webp de
  hasta 2 MB. Lo no encontrado se reintenta a los 30 días.
- `tienda.html` + `cliente/tienda.js` + `cliente/tienda.css`: catálogo público.

## Datos
- `panel/catalogo`: nombre, link (`slug`), aviso, precios, fechas.
- `panel/catalogoItems.t`: borrador en texto (`c n cat catN pr st d de oc ft fm cm`).
- `panel/catalogoFotos.m`: fotos de Safari por código (las escribe el servidor).
- Storage `catalogo/<slug>.json`: lo publicado (lectura pública, sin costo de
  Firestore, caché 60 s). Nunca lleva el costo.

## Tienda
`tienda.html?c=<slug>&p=<CODIGO>`. Cuadrícula de 2/3/5 columnas solo con fotos;
al pasar el mouse hay brillo detrás y los demás se apagan. La vista de producto
tiene botón ⓘ (descripción), fotos y compra fija. El carrito arma un mensaje de
WhatsApp con el formato `1°.- *CODIGO* ...... N und`.

## Tienda recorrible (`cliente/tienda-recorrido.js`)
Se carga aparte solo al entrar. Puerta, 6 personajes y apodo (letras y
números, 16). Plano isométrico armado desde las categorías: una góndola por
categoría (hasta 12 productos encima), mostrador de destacados y caja. Tocar un
producto camina con A* hasta el lado y abre la vista del producto. Empieza en
el catálogo si el usuario lo eligió, con celular modesto o ahorro de datos; con
«reducir movimiento», llega sin animación.

## Asesor (`cliente/tienda-asesor.js`)
Toby busca en el catálogo (sinónimos y códigos), sin IA. Envíos, pagos,
garantías y lo que no encuentra → «Hablar con una persona» o WhatsApp.
Chat con persona: `panel/tiendaChats/items/<v_id>` (el servidor escribe los
mensajes del cliente; el panel responde con `appendMissingElements`). Aviso en
la campana (tipo `chat`, urgente) y bandeja en Catálogo → Chats.

## Tienda en vivo (`cliente/tienda-sala.js` + `functions/tiendaSala.js`)
Endpoint `tiendaSala` con una sola instancia: presencia y chat de sala en
memoria (nada en Firestore), salas de 25 por tienda, vence a los 12 s, últimos
30 mensajes. Bloquea teléfonos, correos, DNI, links y groserías; un mensaje
cada 3 s; id secreto `p_…` y público de 8 caracteres. Respeta el interruptor
de Seguridad y el freno por IP.
