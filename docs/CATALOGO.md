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
- `functions/catalogoFichas.js` + endpoint `catalogoFichas` (solo
  administradores, POST, lotes de 6): ficha técnica de cada código, **solo
  texto**. Usa el mismo buscador de Safari y exige que el modelo coincida
  exacto. Las especificaciones salen de la tabla «Ficha técnica» de la página
  (símbolos bien escritos); aplicación, recomendaciones, observaciones, medida,
  peso, empaque, marca y accesorios salen del PDF «Descargar Ficha Técnica»,
  leído como texto con posiciones (pdf.js por `pdf-parse`, columna izquierda y
  derecha separadas por la mitad de la hoja). Se descartan el encabezado y el
  pie de Safari; no se guardan imágenes ni el PDF. Solo baja PDF de
  safari.com.pe, de hasta 3 MB y con firma `%PDF-`; si el modelo del PDF no
  coincide, se usa solo la tabla. Acciones: `codigos`, `forzar` (volver a
  traer una), `ver`, `guardar` (lo corregido en el panel; el servidor vuelve a
  limpiar), `quitar` y `borrar` (conserva las corregidas a mano).
- `panel/config/fichas.js` (módulo `fichas`, se carga al abrir 📄 Fichas o
  la ficha de un producto): ✨ Completar catálogo (fotos y fichas, y pregunta
  antes de publicar), traer, probar con 20, borrar, «⚠️ Para revisar» y editor
  por producto con vista previa «Así lo ve tu cliente».
- `cliente/tienda-ficha.js` (`FichaVista`, se carga aparte al abrir un producto
  con ficha; el panel lo usa para la vista previa): arma la ficha, el glosario,
  «Funciona con», compartir y las respuestas de Toby/Delfi.
- `tienda.html` + `cliente/tienda.js` + `cliente/tienda.css`: catálogo público.

## Datos
- `panel/catalogo`: nombre, link (`slug`), aviso, precios, fechas.
- `panel/catalogoItems.t`: borrador en texto (`c n cat catN pr st d de oc ft fm cm`).
- `panel/catalogoFotos.m`: fotos de Safari por código (las escribe el servidor).
- `panel/catalogoFichas.m`: hoja de control de fichas por código: `{f, n, k, rv}`
  con ficha (`k` hasta 3 datos clave separados por `|`, `rv` avisos para revisar:
  `simbolo`, `unidad`, `vacia`, `repetido`). `recalcular` los vuelve a calcular
  desde las fichas guardadas, sin ir a Safari, `ed: 1` corregida a mano, `x` no está en Safari (reintento a 30 días),
  `q` quitada. La escribe el servidor, código por código (`FieldPath`).
- Storage `catalogo/fichas/<CODIGO>.json`: la ficha (`e` especificaciones,
  `ap`, `re`, `ob`, `ex` otras secciones, `me`, `pe`, `em`, `ma`, `ac`, `sku`,
  `mod`, `o` safari|manual). Lectura pública, escritura solo del servidor,
  caché de un día. Al publicar, cada producto con ficha lleva `f` (versión) y
  `x` (datos clave), que usan la grilla, el buscador y los relacionados sin bajar
  la ficha. `catalogoPublico` agrega `op: {pr, n}` (promedio y total de opiniones
  reales) solo si hay opiniones; nunca nombres ni comentarios.
- Fotos: el servidor achica las de Safari con `sharp` (miniatura 400 px y
  foto 1000 px en webp, `Cache-Control: public, max-age=31536000, immutable`).
  `catalogoFotos {optimizar: true}` aligera las que ya estaban (de a 24) y
  marca `z: 1`; `{cache: [rutas]}` pone la caché a las subidas a mano.
- Storage `catalogo/<slug>.json`: lo publicado (lectura pública, sin costo de
  Firestore, caché 60 s). Nunca lleva el costo. `catalogoPublico` lo arma una
  vez por minuto en memoria y lo envía comprimido (brotli o gzip, unos 70 KB
  en vez de 741 KB).

## Tienda
`tienda.html?c=<slug>&p=<CODIGO>`. Abre siempre en el catálogo (con una
invitación al 3D que se puede ocultar); solo entra directo al 3D quien ya lo
eligió (`td_modo = tienda`). El motor 3D, los estilos del 3D y del chat
(`cliente/tienda-extra.css`) se bajan solo al abrirlos; las primeras fotos
bajan con prioridad. Es la única página que Google puede mostrar (robots y
cabeceras), con dirección única `tienda.html?c=total`. Cuadrícula de 2/3/5 columnas solo con fotos;
al pasar el mouse hay brillo detrás y los demás se apagan. La vista de producto
tiene botón ⓘ (descripción), fotos y compra fija. El carrito arma un mensaje de
WhatsApp con el formato `1°.- *CODIGO* ...... N und`.

Los datos clave (`x`) salen como pastillas bajo el nombre al instante, en la
grilla al pasar el mouse (computadora) y siempre en «También te puede servir».
El buscador también los usa («sopladora 20v», «disco 115 mm»). Si hay
opiniones, bajo «Disponible» sale «★ 4.8 · N clientes calificaron la tienda».

Si el producto tiene `f`, al abrirlo se baja su ficha (una vez) y, debajo de la
compra, se arma con lo esencial primero: para qué sirve (una frase y «Leer
más»), especificaciones (8 filas y «Ver las N»; las palabras técnicas se
explican al tocarlas), «Funciona con» (códigos compatibles que están en el
catálogo, como mini tarjetas), incluye, «Para el envío» (caja y peso),
recomendaciones u observaciones plegadas, «¿Dudas con esta ficha?» (WhatsApp
con el código) y «Compartir ficha» (texto ordenado con el link). Abajo modelo,
marca y «Datos del fabricante»; el SKU interno no se muestra. Aparece con un
movimiento suave de 0,24 s que se apaga con «reducir movimiento». Junto a la compra sale «No incluye batería, cargador o disco» (según la
ficha) y «Compatible con» los agrupa con su razón: según el fabricante
(códigos de la ficha), la misma herramienta con batería (código base + 1 o 2
caracteres y nombre con batería/cargador), baterías y cargadores del mismo
voltaje (solo productos cuyo nombre empieza con Batería o Cargador) y discos
de la misma medida en mm o pulgadas cuando no trae disco. Los juegos
muestran «Contenido del set»; los códigos del texto que se venden se pueden
tocar; errores conocidos de Safari se corrigen al guardar y al mostrar. En
computadora, al bajar aparece una barra delgada con volver, nombre, precio y
Agregar. El ⓘ (computadora) y
«Ver ficha técnica» (celular) llevan con un desplazamiento suave a esa sección,
sin capas encima; sin ficha o sin conexión se ofrece preguntar. La
tienda 3D (versión compacta) y Toby/Delfi («¿qué incluye?», «¿cuánto pesa?»,
«¿qué batería es compatible?») usan la misma ficha. Nada de contadores ni
urgencias inventadas.

## Tienda recorrible (`cliente/tienda-recorrido.js`)
Se carga aparte solo al entrar. Puerta, 6 personajes y apodo (letras y
números, 16). Plano isométrico armado desde las categorías: una góndola por
categoría (hasta 12 productos encima), mostrador de destacados y caja. Tocar un
producto camina con A* hasta el lado y abre la vista del producto. Empieza en
el catálogo si el usuario lo eligió, con celular modesto o ahorro de datos; con
«reducir movimiento», llega sin animación.

## Tienda 3D (`cliente/tienda-3d.js`)
Rendimiento: estantes y luces fusionados en pocas piezas, piezas del mismo
tamaño reutilizadas, fotos de los estantes de a tres y calidad automática
(`td_3dq`: baja nitidez y distancia si el celular va lento). Diseño de
ferretería: paneles perforados en las paredes con productos colgados
(manuales, accesorios, medición y seguridad; máximo 90), cabeceras de góndola
con dos destacados, franja de precio en cada repisa y piso de cemento. Quien
ya eligió personaje entra directo; el nuevo tiene uno elegido al azar.
- Se usa cuando el navegador tiene WebGL y el equipo no es modesto; si no,
  queda la tienda 2D (`tienda-recorrido.js`). Las dos ofrecen la misma
  `window.Recorrido`, así el asesor y la sala funcionan igual.
- `tienda-plano.js` arma el plano: cada categoría ocupa góndolas de 48
  productos (hasta 4 por categoría), con fachada, puerta, mostrador de
  destacados, caja, kiosco de la ruleta e Informes.
- Motor `vendor/three.min.js` (three.js r128, licencia MIT), servido desde el
  propio sitio y cargado solo al entrar.
- Cámara en tercera persona: no atraviesa paredes y vuelve transparente la
  góndola que tapa al personaje. Vista de planta, lento o rápido, joystick en
  el celular y flechas/WASD/Shift en la PC. Toca el piso para caminar.
- Fotos de los estantes: se cargan por cercanía. El almacén necesita CORS para
  que WebGL las use: el servidor lo configura (solo las páginas propias) la
  primera vez que se jalan fotos o se publica el catálogo.
- Producto dentro de la tienda: sale flotando del estante con un panel de
  vidrio; «Agregar» lo hace volar al carrito.
- Delfi te acompaña y camina delante cuando te guía. Se arma en código; si se
  sube un modelo `marca/delfi.glb` (glTF binario, de pie, mirando al frente),
  se usa ese automáticamente.
- Ahorro de batería: nitidez limitada en celular y menos cuadros cuando nada
  se mueve.

## Cámara y controles (`camara()` y `mover()` en `cliente/tienda-3d.js`)
- Joystick fijo abajo a la izquierda (celular); flechas o WASD (PC). Tocar cualquier producto de la pantalla lo abre.
- «Adelante» se guarda al caminar (`cam.base`): al parar junto a un estante la cámara gira solo a medias hacia él (`MEDIO_GIRO`) y al volver a avanzar sigues derecho por el pasillo. Arrastrar siempre gira la cámara.
- Junto a un estante las fotos cercanas cargan a 1024 px también en celular; en celular vertical la cámara abre el ángulo (50 → 62).
- Caminando, si una góndola tapa la vista la cámara sube (`ALTO_SOBRE`); solo se acerca ante las paredes.
- Ver un producto: en PC la foto flota mediana a un costado del personaje, medio inclinada, sin marco y siempre derecha (`flotante()` en el mundo); en celular el producto sale del estante (queda el hueco) y la foto va en el panel; al cerrar vuelve a su lugar.
- La pastilla «Ver los N de …» abre la tira del pasillo. En PC la tira tiene flechas ‹ › que aparecen solo si hay más, se mueve con la rueda del mouse y se arrastra (`tiraPC()` en el mundo); en celular se desliza con el dedo.
- En el panel del producto la X queda fija arriba aunque bajes una ficha larga. En PC, cantidad, «Agregar al carrito», «Preguntar a Delfi» y «Compartir» forman un bloque fijo abajo en dos columnas iguales. «Ir a la caja» está dentro del carrito (solo en la tienda 3D).
- Chat en PC: mide lo que necesita y crece con la conversación hasta un tope (luego se desplaza por dentro); al responder deja a la vista tu pregunta y el inicio de la respuesta; botón Agrandar/Achicar recordado en la visita; en la ficha de un producto no tapa «Agregar» (se queda debajo o se corre a un lado). En celular sigue en pantalla completa.
- Ficha del producto en PC: la ⓘ y el nombre arrancan en la misma línea y se quedan a la vista juntos; cuando la foto sale de la vista aparece una miniatura junto al nombre; la ⓘ se despide al llegar a la ficha técnica y vuelve al subir; la foto pasa bajo el encabezado con un degradado suave.
- El chat de Delfi se abre sin teclado en celular (aparece al tocar la caja de texto o «Busco una herramienta»). Mantiene «Ver»: abre la ficha del catálogo normal y al cerrarla vuelves al 3D.

## Tienda 3D: caja, ambiente y vida (`cliente/tienda-3d-mundo.js`)
- Entrada: portal de luz con el nombre de la tienda y anillo de bienvenida en el piso; en la zona de entrada tus pasos dejan huellas de luz que se desvanecen. El camino de la puerta al pasillo principal queda siempre libre.
- Órbita de destacados (`isla()` en `tienda-3d-mundo.js`): pedestal redondo y luminoso a un costado del camino; 5 destacados flotan en órbita lenta de frente a ti, se frenan al acercarte y el más cercano se adelanta. Tocar uno lo abre ahí mismo.
- Delfi holograma: flota sobre una base con halo y un anillo que sube, sin escritorio; si te quedas cerca ofrece «¿Te llevo a algún pasillo?».
- Camino de luz (`caminoLuz()`): cuando Delfi te lleva a un producto o pasillo, flechas que fluyen en el piso marcan la ruta y se apagan al pasar.
- Con «menos movimiento» del sistema no hay órbita, huellas ni pulsos: todo queda quieto y usable.
- Caja en media U pegada al frente, a la izquierda de la puerta al entrar (`cliente/tienda-3d-caja.js`): el cajero atiende desde adentro mirando a la tienda; tapa clara con canto redondeado, luz bajo la tapa, marco de luz con el cartel «CAJA», pantalla que muestra el cobro, banda por la que pasan los productos hasta la bolsa y productos chicos al frente. La fila es un carril de luz «PAGA AQUÍ» con cuatro torres redondas de «Último momento» cuyos productos giran despacio, y desemboca en la boca de la U (`caja.frente`) y al pagar se sale derecho.
- Tocar un producto de la caja o de destacados lo abre ahí mismo.
- «¿Te falta algo?» tras pasar los productos (`complementos()`: batería o cargador del mismo voltaje, discos, brocas, caretas; nunca otra herramienta, agotados ni sin foto). Se ofrece amable y con «No, gracias · Ir a pagar» del mismo peso. Si dice que no, el cajero responde sin culpa, «Cómo pagar» se ilumina y no vuelve a aparecer en la visita salvo que agregue algo nuevo. Si agrega, pasa por la banda y el botón cambia a «Listo · Ir a pagar». A los 15 s se achica a un botón pequeño; se cierra solo al pagar, al alejarse o con Esc. PC: tarjeta flotante fuera del carrito. Celular: fila compacta antes del total y el carrito no cubre toda la pantalla.
- Cajero con vida (`vidaCaja()`): saluda, pasa productos con el brazo, llena la bolsa, imprime el ticket y agradece; mira al cliente cuando está cerca.
- La ruleta gira para mirar al cliente desde donde esté, con luces y un giro lento. Cajero y ruleta se animan solo de cerca.
- Piso de color en el pasillo principal, el del medio y el del fondo, y por zona (taller, electricidad, soldadura, jardín) con su cartel.
- Cada pasillo lleva colgado en su cabecera el número y la sección (visible desde el pasillo principal).
- Paredes con panel perforado del piso al techo, herramientas dibujadas y hasta 160 productos: fondo, izquierda y, a la derecha al entrar, «Novedades y más vendidos».
- Pantallas colgadas del techo sobre el pasillo principal (dos caras) y sobre la caja; flechas en el piso y cartel «CAJA».
- Sin stock (`s: 0`): «AGOTADO» suave en el estante; en el catálogo «Agotado por ahora» y «Avísame cuando llegue» por WhatsApp.
- Panel del producto en PC: la ficha se desplaza y «Agregar» queda fijo; tocar fuera hace parpadear la X.
- Vida: música ambiente suave apagada por defecto (en «Pasillos»), destacado al entrar a cada pasillo, pantallas que rotan destacados, la ruleta se abre al hallar los 3 Tobys y «+1» sobre el carrito de otros clientes.
- Chat en celular: pantalla completa, mensajes desde abajo, caja que sube con el teclado, 3 opciones grandes al inicio y puntitos de «escribiendo».

## Distribución tipo ferretería (`cliente/tienda-plano.js`)
- La puerta está en el frente largo (`mx`). Al entrar: 5 m libres para mirar alrededor, el mostrador «Destacados» enfrente, Delfi e informes a la derecha (la gente gira a la derecha) y la caja adelante a la izquierda.
- Detrás corre el pasillo principal (4 m, `pasillo`), del que nacen pasillos largos hacia el fondo entre góndolas de 10 m y 3 repisas (60 productos, máximo 3 por categoría). Lo destacado va en la repisa del medio (`ORDEN_EST`).
- Lo más buscado (primeras categorías) va primero, con su zona junta; accesorios y seguridad al final. Un cruce cada 4 góndolas; la ruleta va en el pasillo del medio.
- Informes: solo Delfi. Saluda al acercarte, ofrece ayuda si te quedas cerca (solo hasta que la usas), al tocarla abre el chat y señala hacia el producto buscado.
- Caja: al acercarte con productos (o tocarla) se abre el mismo carrito con el escaneo: ✓ y luz por producto, total que sube, luego «Cómo pagar».

## Tienda (catálogo)
- PC: la ficha técnica va debajo de la foto y la columna de compra queda fija hasta el final de la ficha; «Preguntar a un asesor» termina alineado con «Compartir ficha» (`FichaVista.alinear`).
- La lupa muestra el buscador arriba sin mover la página; se esconde al seguir bajando.
- Chat: al abrir, 3 categorías y «Ver todas» (todas como botones grandes).

## Rendimiento del 3D (medido en celular simulado, CPU 4 veces más lenta)
- Fotos de estantes: 256 px lejos; las 12 más cercanas a 512 px en celular (1024 frente a un estante) y 1024 en PC; máximo 16 nítidas a la vez. Se suben de a una por cuadro; en Chrome/Android se decodifican fuera del hilo principal.
- Las fotos de estantes lejanos se liberan: la memoria no crece al recorrer toda la tienda.
- La calidad automática se ajusta apenas se entra (mientras cargan las fotos). Sin calidad guardada: 41 a 48 cuadros por segundo (antes 28 a 33). Con la distribución de ferretería: 43 a 47 cuadros por segundo, con menos texturas (212 frente a 312) y menos llamadas de dibujo (380 frente a 455) que la versión anterior.
- Sin WebGL2 (equipos viejos) el 3D funciona con WebGL1.

## Panel a prueba de errores
- Cada pestaña tiene un solo botón principal («✨ Completar catálogo»); lo demás va en «Más opciones».
- Borrar fotos o fichas traídas de Safari vive en «Zona de riesgo»: el botón dice cuántas se borran, hay que escribir BORRAR y esperar 10 segundos con «Cancelar» a mano. Si se cierra la hoja durante la cuenta, no borra.
- «Publicar» y «Detener» se desactivan y muestran progreso mientras trabajan.
- Ya no existen «Probar con los primeros 20», «Traer solo fotos» ni «Optimizar fotos»: el servicio `/img` entrega cada foto liviana.

## Caja y medios de pago (`cliente/tienda-3d-mundo.js` + `functions/tiendaPagos.js`)
- Panel → Catálogo → Publicar → «Medios de pago en la caja»: Yape, Plin, hasta 2 bancos (cuenta y CCI de 20 dígitos), titular y contra entrega. Se publican en el catálogo como `pg`.
- El panel, el servidor (`catalogoPublico`) y la tienda limpian igual: celular de 9 dígitos que empieza en 9, CCI de 20 dígitos, textos sin `< > " ' \``, máximo 3 bancos.
- Carrito: «Cómo pagar» con botón Copiar por dato y el titular para comparar. Con Yape, Plin o banco: «Ya pagué: enviar comprobante» (WhatsApp con el pedido y aviso de captura) y «Concretar por WhatsApp». Sin ellos, «Pedir por WhatsApp».
- 3D: cajero, computadora y escáner. Al tocar la caja se camina al mostrador, se escanea cada producto con luz y vibración corta (sin sonido) y aparece el total con «Ver cómo pagar».
- `tienda-3d-mundo.js` guarda lo que no hace falta al arrancar el 3D (paredes, entrada, isla de Destacados, bienvenida, cajero y cobro).

## Tienda guardada (`cliente/tienda-sw.js`)
- Solo controla la tienda. Guarda fotos (hasta 400), archivos con versión, fichas y la página. El catálogo se pide fresco; si no hay señal en 3,5 s, muestra el guardado y avisa.

## Otros clientes en 3D (`cliente/tienda-3d-gente.js`)
- Cerca se ven completos con apodo y carrito; lejos como silueta; muy lejos o
  más de 24, no se dibujan. No se ve la Delfi de los demás.
- El carrito muestra la cantidad; las fotos de lo que lleva solo si esa
  persona activa «Mostrar lo que llevo» en el chat (apagado de entrada).
- Burbujas de mensaje sobre cada personaje y reacciones rápidas
  (`:hola:`, `:bien:`, `:gracias:`).

## Ruleta del día y Tobys (`cliente/tienda-juegos.js` + `functions/tiendaRuleta.js`)
- Se configura en Catálogo → Juegos (`panel/tiendaJuegos`): opciones con su
  chance y si son «Sin premio». Apagada hasta que tenga 2 opciones y un
  premio real.
- El servidor sortea y guarda el giro en `panel/tiendaJuegos/giros/<día>_<dispositivo>`
  (crear falla si ya giró: uno por día), con tope de 4 por IP al día.
- El premio lleva un código `RU-XXXXXX` que va en el pedido de WhatsApp; en el
  panel se ve en «Últimos giros» para confirmarlo.
- Tres Tobys escondidos por día (mismos lugares para todos ese día); quien los
  encuentra gana un giro extra (también controlado por el servidor).

## Asesor (`cliente/tienda-asesor.js`)
Toby busca en el catálogo (sinónimos, códigos y plurales), sin IA. Entiende las
categorías (sus propios botones, con o sin acento, singular o plural, «quiero
ver eléctricas»): dice cuántos hay, muestra 4 destacados y «Ver los N» filtra la
grilla (en 3D, «Llévame al pasillo»). Si no encuentra algo, primero sugiere lo
parecido y las categorías; a la segunda falla, o si piden envíos, pagos o
garantía, ofrece «Hablar con una persona» o WhatsApp.
Toby responde primero siempre; un mensaje va al equipo solo si el cliente lo
pide, si Toby falla dos veces o si responde al equipo en los 30 minutos
siguientes a su último mensaje (arriba dice quién responde y hay «Volver con
Toby»). Si el servidor pide esperar, reenvía solo; los mensajes se encolan.
El link de producto del equipo llega como tarjeta con Agregar. Toby reconoce
el producto por código o nombre (o pregunta cuál) y responde desde su ficha.
El chat se precarga al acercarse al botón o con el navegador libre.
El mensaje al equipo lleva qué miraba el cliente (`prod`, `cat`) y `nh: 1` en
el mensaje si Toby no lo encontró; el servidor valida ambos y no los devuelve
al cliente.
Chat con persona: `panel/tiendaChats/items/<v_id>` (el servidor escribe los
mensajes del cliente; el panel responde con `appendMissingElements`). Aviso en
la campana (tipo `chat`, urgente) y bandeja en Catálogo → Chats.

## Tienda en vivo (`cliente/tienda-sala.js` + `functions/tiendaSala.js`)
Endpoint `tiendaSala` con una sola instancia: presencia y chat de sala en
memoria (nada en Firestore), salas de 25 por tienda, vence a los 12 s, últimos
30 mensajes. Bloquea teléfonos, correos, DNI, links y groserías; un mensaje
cada 3 s; id secreto `p_…` y público de 8 caracteres. Respeta el interruptor
de Seguridad y el freno por IP.
