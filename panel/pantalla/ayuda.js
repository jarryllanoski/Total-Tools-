(function(){
  'use strict';

  var Ayuda = {};
  window.Ayuda = Ayuda;

  var ACTUALIZADO = '2026-12-21';

  var DOCS = {

    envios: {
      titulo: 'Envíos (Panel principal)',
      icono: '🚚',
      actualizado: '2026-12-17',
      toby: 'Usa la búsqueda avanzada con <b>Hoy</b> para ver de un vistazo lo que entró o sale hoy.',
      pasos: [
        'El panel muestra todos tus pedidos agrupados por courier.',
        'Cada tarjeta tiene el nombre, teléfono, dirección y estado del pedido.',
        '<b>Desliza</b> el resumen (o toca <b>Atención</b>) para ver lo que <b>Requiere atención</b>: bots, nuevos sin atender, pendientes de pago. En rojo = urgente.',
        'Usa el buscador para filtrar por nombre, teléfono o dirección; al bajar, se quedan fijos arriba.',
        'Toca los chips de estado (NUEVO PEDIDO, EN PROCESO, etc.) para ver solo esos pedidos.',
        'El botón ✏️ edita el pedido; el 🗑️ pregunta antes y lo manda a la papelera (con Deshacer). Recuperas lo borrado durante 30 días.',
        'Doble toque en TODOS: todas las etiquetas con su cantidad y monto; arriba, el total por cobrar (sin finalizados ni lo que Shalom ya entregó).',
        'El botón 📎 abre <b>solo los Documentos del envío</b>; el 🚌 abre <b>solo lo de Shalom</b> (guía, clave, registro, caja, tarifa).',
        'El botón 💬 abre WhatsApp con el cliente; el 🖨️ de la tarjeta imprime <b>solo ese pedido</b>.',
        'Búsqueda avanzada: filtra por <b>🚚 Fecha de envío</b> o <b>📝 Fecha de registro</b> (cuándo entró), o toca <b>Hoy</b>.'
      ],
      faq: [
        {q:'¿Cómo cambio el estado de un pedido?', a:'Toca la etiqueta de estado grande de la tarjeta y elige el nuevo estado.'},
        {q:'¿Puedo seleccionar varios pedidos a la vez?', a:'Sí, usa las casillas de cada tarjeta para aplicar un cambio a varios.'},
        {q:'¿Hay forma de seleccionar todos de una vez?', a:'Sí. El botón de seleccionar todo es de tres estados: si no hay nada marcado, marca todos los visibles; si ya hay algo marcado (se ve azul), lo deselecciona todo.'},
        {q:'¿Por qué el panel carga más rápido ahora?', a:'Con la <b>Sincronización rápida en esta PC</b> (📦) solo se trae de la nube lo que cambió. Ante cualquier duda hace la carga completa, y tienes <b>🔄 Sincronizar todo ahora</b> si quieres forzarla.'}
      ],
      tips: [
        'Los pedidos finalizados dejan de consultar Shalom automáticamente para ahorrar recursos.',
        'Si un dato no aparece, revisa que el pedido no esté en la papelera.'
      ]
    },

    stock: {
      titulo: 'Stock de proveedores',
      icono: '📦',
      actualizado: '2026-12-25',
      toby: 'Escribe como te salga: «taldro 20v» también encuentra «Taladro inalámbrico 20V».',
      pasos: [
        'Ábrelo con 📦 en Recursos o en EN PROCESO (Proveedores).',
        'Abajo, elige el proveedor y sube su lista: <b>Excel, CSV o PDF</b>, hasta <b>200 MB</b>. Se guarda privada en tu Firebase (solo administradores).',
        'Arriba, busca por código o producto en <b>todos</b> los archivos a la vez: no importan tildes, mayúsculas ni errores pequeños.',
        'Cada producto sale una vez con el precio de <b>cada proveedor</b> que lo tiene, del más barato al más caro, y cuánto ahorras. El precio es tu costo: el <b>más bajo</b> de los que trae la lista (por ejemplo, Desc. 30 % o Super Total).',
        'Con <b>➕ Pedir</b> va directo al pedido de ese proveedor. En la cotización 🧾, «Elegir» muestra el precio de cada uno y <b>⭐ Elegir el más barato</b> lo hace en un toque.',
        'Los PDF tipo catálogo (3 productos por fila) y tipo tabla se leen solos. Lo que ya habías subido se vuelve a leer con el lector nuevo la primera vez que abres el stock.',
        'Con <b>📊</b> descargas cada lista como <b>Excel limpio</b> (código, descripción, costo, precio de lista, unidades por caja y página). Puedes corregirlo y volver a subirlo.',
        'Para actualizar una lista, borra la vieja con 🗑️ y sube la nueva.'
      ],
      faq: [
        {q:'¿Gasta lecturas de Firebase?', a:'No al buscar: la lista se descarga una vez y se guarda en tu equipo. Solo vuelve a bajar si subes una nueva.'},
        {q:'¿Por qué no salen bien las columnas?', a:'Se buscan los títulos «Código», «Descripción», «Stock» y «Precio» (o parecidos) en las primeras filas. Si tu Excel no los tiene, se toma la primera columna como código y la segunda como descripción.'},
        {q:'¿Y los PDF?', a:'Se lee línea por línea: código al inicio, precio con decimales al final. Un PDF escaneado (foto) no tiene texto y no se puede leer.'}
      ],
      tips: ['En PC es más rápido subir archivos grandes.']
    },

    catalogo: {
      titulo: 'Catálogo y tienda pública',
      icono: '🛒',
      actualizado: '2026-12-31',
      toby: 'Sube tu Excel, trae las fotos y publica: tus clientes ven tu catálogo con un link.',
      pasos: [
        'Arriba, toca <b>🛒 Catálogo</b> → <b>Excel</b> y sube tu lista. Entiendo Código, Descripción, Precio, Categoría, Stock y Ficha. Si no hay categoría, la pongo sola por el nombre.',
        'En <b>Fotos</b>, toca <b>Traer fotos de Safari</b>: cada código se busca una sola vez y la foto queda guardada en tu Firebase. Lo que no aparezca, súbelo tú con 📷.',
        'Toca <b>✨ Completar catálogo</b>: traigo las fotos y fichas que falten de Safari (solo el texto de la ficha, sin imágenes) y al terminar te pregunto si publicas. Arriba en <b>Fichas</b> salen las <b>⚠️ Para revisar</b> (un «?» o una unidad rara); toca una, corrígela y mira <b>👁️ Así lo ve tu cliente</b>. Lo corregido no se pisa.',
        'En <b>Productos</b> toca uno para cambiar nombre, precio, categoría, ficha, marcarlo ⭐ destacado o 🙈 ocultarlo. Se guarda solo.',
        'En <b>Publicar</b> eliges el nombre del link y tocas <b>Publicar ahora</b>. Después copia el link o compártelo por WhatsApp.',
        'Cada vez que cambies algo, vuelve a tocar <b>Publicar ahora</b> para que tus clientes lo vean (en un minuto).'
      ],
      faq: [
        {q:'¿Abrir el catálogo me cuesta lecturas?', a:'No. Se publica un solo archivo y tus clientes lo leen directo, sin tocar tu base de datos.'},
        {q:'¿Qué ve el cliente en la ficha?', a:'Arriba 3 datos clave, para qué sirve en una línea, las especificaciones (8 a la vista y «Ver todas»), las palabras técnicas explicadas al tocarlas, «Funciona con» (los productos compatibles que tú vendes), qué incluye y la caja para el envío. Puede preguntar por WhatsApp o compartir la ficha. Las estrellas solo salen si tienes opiniones reales de clientes.'},
        {q:'¿La ficha técnica copia el PDF de Safari?', a:'No. Solo se guarda el texto, ordenado, en un archivo pequeño por producto. No se guardan imágenes, logos ni el PDF. Tus clientes la ven al abrir el producto.'},
        {q:'¿Se ve el costo?', a:'Nunca. Solo se publica el precio de venta (y puedes ocultarlo con «Ocultar precios»).'},
        {q:'¿Cómo me piden?', a:'El cliente arma su carrito y te escribe por WhatsApp con la lista de códigos y cantidades, como tus pedidos de siempre.'},
        {q:'¿Qué es la tienda que se recorre?', a:'El cliente entra por una puerta, elige un personaje y camina entre góndolas (una por categoría). Toby, el asesor, lo lleva caminando al producto que pide y ve a los demás clientes que están dentro.'},
        {q:'¿Cómo copio la foto o la ficha de un producto a otro?', a:'En 🛒 Catálogo, arrastra la tarjeta del producto de origen y suéltala sobre el otro: eliges «Foto», «Ficha técnica» o «Las dos», y tienes Deshacer. En el celular, abre el producto y toca «📋 Copiar foto o ficha de otro producto». En 📄 Fichas, «📋 Pasarles la ficha» copia la ficha de cada herramienta a sus versiones con batería.'},
        {q:'¿Ya no hay que optimizar las fotos?', a:'No. El servicio de fotos entrega cada foto con fondo blanco y del tamaño justo para cada pantalla (celular, computadora o la tienda 3D). Las fotos originales se conservan.'},
        {q:'¿Cómo borro todas las fotos o fichas traídas de Safari?', a:'Abre «Zona de riesgo» al final de la pestaña, toca el botón que dice cuántas se borran, escribe BORRAR y espera 10 segundos. Puedes tocar «Cancelar» mientras cuenta. Las que subiste o corregiste tú se conservan.'},
        {q:'¿Qué pasa con un producto sin stock en la tienda?', a:'Se sigue viendo, con una etiqueta «AGOTADO» suave en el estante. En el catálogo dice «Agotado por ahora» y el cliente puede tocar «Avísame cuando llegue», que te escribe por WhatsApp. No sale en la fila de la caja.'},
        {q:'¿Cómo está ordenada la tienda 3D?', a:'Como una ferretería: entras por el frente, tienes unos metros libres, el mostrador de destacados enfrente, Delfi a la derecha y la caja a la izquierda junto a la salida. Detrás corre el pasillo principal y de él salen pasillos largos hacia el fondo, cada uno con su número y sección colgados. Se arma solo con tu catálogo.'},
        {q:'¿Por qué el chat de la tienda cambia de tamaño en computadora?', a:'Crece con la conversación: al abrirlo es compacto y se agranda a medida que llegan respuestas, sin tapar el botón «Agregar» del producto. Si el cliente quiere leer más cómodo, puede tocar el botón de agrandar junto a la X.'},
        {q:'¿Qué ve el cliente al entrar a la tienda 3D?', a:'Un portal de luz con el nombre de tu tienda y huellas de luz al caminar. A un costado, tus destacados flotan en órbita sobre un pedestal; al acercarse se frenan y puede tocarlos para verlos. Delfi flota como holograma y, si el cliente le pide un producto, dibuja en el piso un camino de flechas hasta él.'},
        {q:'¿Qué pasa cuando el cliente llega a la caja de la tienda 3D?', a:'La caja está junto a la salida. El cajero lo saluda y sus productos pasan por la banda hasta la bolsa. Antes de pagar aparece «¿Te falta algo?» con 3 o 4 complementos de lo que lleva; puede agregarlos de un toque o decir «No, gracias» sin que se lo vuelvan a ofrecer. Luego ve cómo pagar y envía su pedido por WhatsApp.'},
        {q:'¿Cómo se mueven los clientes en la tienda 3D?', a:'En celular con el joystick de abajo a la izquierda y en computadora con las flechas. Al parar junto a un estante la cámara gira un poco para mostrarlo, y al volver a avanzar siguen derecho por el pasillo. Pueden tocar cualquier producto para verlo; arrastrar gira la cámara.'},
        {q:'¿Cómo pongo Yape, Plin o mi cuenta en la caja?', a:'Catálogo → Publicar → «Medios de pago en la caja». Llena lo que uses (Yape, Plin, banco con cuenta y CCI, titular, contra entrega) y publica. Tus clientes los ven en el carrito y en la caja de la tienda 3D con botón Copiar.'},
        {q:'¿Qué significa «Miraba» y «Toby no lo encontró» en un chat?', a:'«Miraba» te dice qué producto o categoría estaba viendo el cliente cuando escribió. «Toby no lo encontró» marca lo que buscó y no está en tu catálogo: es una buena pista de qué agregar. Toby solo pasa a una persona si el cliente la pide o si no encuentra algo dos veces. Mientras el cliente te responde en los 30 minutos siguientes, sus mensajes te llegan; luego vuelve a responder Toby. Para mandar un producto, escribe su código o nombre en «Enviar producto»: al cliente le llega con foto y botón Agregar.'},
        {q:'¿Cómo respondo a un cliente que pidió hablar con una persona?', a:'Te llega a la campana de actividad (🔔) como «pregunta en la tienda». Toca «Responder» o entra a 🛒 Catálogo → 💬 Chats. Tu respuesta le aparece en su chat.'}
      ]
    },

    guias: {
      titulo: 'Guías, casos y plantillas · Toby',
      icono: '📕',
      actualizado: '2026-12-27',
      toby: 'Tócame cuando tengas una duda: te digo los pasos y te copio el mensaje para el cliente.',
      pasos: [
        'En <b>Recursos</b>, toca <b>📕 Guías, casos y plantillas</b>: procesos del equipo, qué hacer en cada caso y mensajes listos.',
        'Cada guía se ve como una ficha (pasos, opciones de colores, registro). <b>🖼️ Descargar como imagen</b> para mandarla por WhatsApp o imprimirla; o <b>📋 Copiar como texto</b>.',
        'En las <b>plantillas</b>, elige un pedido y los datos se llenan solos ({nombre}, {link}, {orden}, {clave}…). Luego <b>📋 Copiar mensaje</b>.',
        '<b>✏️ Editar</b> cambia cualquier guía o plantilla (lo ve todo el equipo). Las originales se pueden restaurar.',
        '<b>Toby</b> (abajo a la derecha) responde preguntas escritas como hablas: «cliente dice que no llegó», «cómo saco el ticket». Se arrastra a otro lado y se minimiza.',
        'Lo que Toby no sabe queda en <b>❓ Sin respuesta</b> dentro de Guías: créale una guía y la próxima vez responde.'
      ],
      faq: [
        {q:'¿Toby usa inteligencia artificial?', a:'No. Busca en tus guías, plantillas y en la Ayuda: nunca inventa y funciona sin internet.'},
        {q:'¿Cómo escribo una guía?', a:'Con líneas simples: # Título, ## Subtítulo, > Sección, 1. Paso | detalle, [verde] Opción | punto; punto, - Registro | detalle, ! Aviso. Mientras escribes ves cómo queda.'}
      ]
    },

    inventario: {
      titulo: 'Inventario',
      icono: '📋',
      actualizado: '2026-12-26',
      toby: 'Escanea, pon la cantidad y listo: todo queda en la nube y lo ven todos tus equipos.',
      pasos: [
        'Toca <b>📋 Inventario</b> (al lado de Recursos). La primera vez, en <b>⚙️ Ajustes</b> sube tu Excel de inventario (hoja «Inventario»).',
        'En <b>📷 Contar</b> escribe la ubicación (ej. Estante A3) y luego <b>📷 Escanear</b> el código de barras, <b>🔤 Leer etiqueta</b> (Google Cloud Vision) o escribe el código o el nombre.',
        'Pon la cantidad con − / + y <b>✅ Guardar</b>. Si ya lo contaron, te dice quién y cuánto y eliges <b>➕ Sumar</b> o <b>✏️ Reemplazar</b>.',
        'Si el código <b>no está en el inventario</b>, sale en rojo y vibra; puedes anotarlo como «encontrado» para revisarlo.',
        'En <b>📦 Productos</b>, el botón <b>📷</b> busca con la cámara: reconoce el código de barras al instante o lee el código escrito; si ve un código de barras nuevo y el código del producto en la misma etiqueta, los vincula solo.',
        '<b>📦 Productos</b>: la lista completa con filtros (contados, pendientes, sin código de barras, no están en la lista), búsqueda, cantidad, ubicación y 📎 si ya tiene código de barras. Tocar uno lo abre para contarlo.',
        '<b>📊 Resumen</b>: avance, unidades, valor en soles, por proveedor, ubicación y persona, y lo que hay que revisar. Descarga el Excel con tu mismo formato.',
        '<b>🕐 Historial</b>: cada conteo, suma y corrección con quién, cuándo, desde qué equipo y el número de antes y de después.'
      ],
      faq: [
        {q:'¿Y si no hay señal?', a:'Los conteos se guardan en el equipo y se suben solos al volver la conexión.'},
        {q:'¿Se puede contar desde varios celulares a la vez?', a:'Sí. Cada 15 segundos se traen los conteos de los demás, y «Sumar» suma en la nube sin pisar lo que contó otro.'}
      ]
    },

    comparar: {
      titulo: 'Cotizaciones de proveedores',
      icono: '🏷',
      actualizado: '2026-12-26',
      toby: 'Pide cotización a todos, carga lo que respondan y el panel te dice a quién comprar y qué pedidos ya puedes alistar.',
      pasos: [
        'En EN PROCESO, la sección <b>🏭 Proveedores</b> muestra por proveedor lo que falta pedir, lo que falta llegar y si ya respondió.',
        'Toca <b>📥 Respuesta</b> en un proveedor: <b>💬 Pedir cotización</b> le manda por WhatsApp todos los códigos que necesitas.',
        'Cuando responda, carga su <b>📄 PDF</b>, una <b>📷 foto</b> (captura o papel), el <b>🔗 link</b> o <b>📝 pega el texto</b> del chat. Revisa lo leído y guarda.',
        '<b>🏷 Comparar</b>: cada producto con el precio de cada proveedor; ⭐ marca el más barato con stock. «Elegir lo más barato» lo asigna para el 🛒 Pedido del día.',
        '<b>✅ Decidir</b>: los pedidos con todo confirmado pasan a POR ALISTAR (con Deshacer). Lo que nadie tiene: reemplazo, otro proveedor, esperar una fecha, quitar y avisar al cliente, o anular.'
      ],
      faq: [
        {q:'El link no se lee', a:'Muchos sitios no dejan leer sus links desde otra página. Ábrelo, descarga el PDF o toma una captura y súbela.'},
        {q:'¿La foto cuesta?', a:'Usa Google Cloud Vision y cuenta en el mismo tope diario de lecturas (lo cambias en Configuración → 🛡 Seguridad).'}
      ]
    },

    alistar: {
      titulo: 'Alistar pedidos',
      icono: '📋',
      actualizado: '2026-12-26',
      toby: 'La primera vez que escaneas una caja te pregunta qué es; desde ahí basta con escanear.',
      pasos: [
        'Toca <b>📋</b> en la barra de Envíos. Ves los pedidos en POR ALISTAR con su avance.',
        '<b>Por pedido</b>: entra al pedido y marca cada producto (y sus ramas: batería, cargador…) con ✓, <b>📷 escaneando el código de barras</b> o con <b>🔤 Leer etiqueta</b> (lee el código escrito, ej. TPBXS101).',
        '<b>Por producto</b>: junta lo mismo de varios clientes («3 cajas: 2 para Ana, 1 para Luis») y reparte en orden.',
        'Si escaneas algo que no va en el pedido, avisa en rojo. No deja marcar de más.',
        '<b>⚠️</b> marca Falta o Dañado: ese producto vuelve solo al 🛒 Pedido del día.',
        'Al completar todo, <b>✅ Pasar a ALISTADO</b> (con Deshacer). Queda quién alistó, cuándo y cómo.'
      ],
      faq: [
        {q:'¿Cuesta leer etiquetas?', a:'Google Cloud Vision es gratis hasta 1000 lecturas al mes y luego ~US$1.50 por mil. El tope diario (1000 por defecto) lo cambias en Configuración → 🛡 Seguridad.'},
        {q:'Mi iPhone no lee códigos de barras', a:'Se carga un lector liviano la primera vez. Si aun así no puede, usa Leer etiqueta o marca a mano.'}
      ]
    },

    avisos: {
      titulo: 'Avisos y mis acciones',
      icono: '🔔',
      actualizado: '2026-12-26',
      toby: 'Toca un aviso para ir directo a la tarjeta. Deslízalo para cerrarlo.',
      pasos: [
        'La <b>🔔</b> de arriba abre tus avisos. El número rojo cuenta los tipos de pendientes.',
        '<b>Pendientes</b>: por registrar en Shalom, por imprimir, 5+ días sin recoger, pagos atrasados, pedidos nuevos y más. «Ver →» te muestra esos pedidos.',
        '<b>Acciones</b>: las últimas 40 de todo tu equipo (cambios de etiqueta, impresiones, registros, borrados, tickets, cotizaciones y compras), con quién y cuándo. Toca una para ir a la tarjeta.',
        '<b>Vistas</b>: las últimas tarjetas que se abrieron, para volver en un toque.',
        'Cada acción aparece unos segundos arriba, como una notificación. Si alguien del equipo hace algo, también te llega.',
        'Si vuelves después de un rato, te muestra un resumen de lo que pasó mientras no estabas.',
        'Doble toque en el logo 📦 abre el Dashboard; un toque, Excel. En PC, <b>Ctrl+K</b> busca comandos, tus acciones y tus tarjetas recientes.'
      ],
      faq: [
        {q:'¿Gasta lecturas?', a:'Un solo documento compartido: se lee al abrir los avisos, al volver a la pestaña y cada 2 minutos mientras el panel está a la vista.'},
        {q:'¿Los cambios automáticos de Shalom salen como míos?', a:'No: solo se anotan los cambios que haces tú con un toque o el teclado.'}
      ]
    },

    compras: {
      titulo: 'Pedido del día y calendario',
      icono: '🛒',
      actualizado: '2026-12-25',
      toby: 'Una vez al día: abre 🛒, revisa y envía a cada proveedor. Lo que no llegó aparece solo al día siguiente.',
      pasos: [
        'En EN PROCESO (Proveedores) toca <b>🛒</b>. Junta lo que falta en las cotizaciones de cada cliente y lo que agregaste con ➕ Pedir, separado por proveedor.',
        'Lo que no tiene proveedor va al <b>más barato</b> de tus listas (⭐ sugerido). Lo que nadie tiene queda en «Sin proveedor» para que elijas.',
        '<b>📤 Enviar</b> abre WhatsApp del proveedor con la lista (código, producto y cantidad; sin nombres de clientes ni precios) y lo guarda en el historial. Tienes Deshacer.',
        'Cada orden lleva número (OC-fecha-proveedor) y se descarga en <b>📊 Excel</b>. Avisa si lo que pides no completa la caja del proveedor.',
        'Cuando llega la mercadería, marca cuántas unidades llegaron (− / + / Llegó todo). Lo que falta sigue pendiente; lo que llega de más queda anotado.',
        '<b>📅 Calendario</b>: cada día muestra 🛒 compras, 🚚 envíos y 🏁 finalizados. Toca un día para ver el detalle; arriba, cuánto compraste en el mes a cada proveedor.'
      ],
      faq: [
        {q:'¿Desde cuándo salen los envíos en el calendario?', a:'Desde ahora cada cambio de etiqueta guarda su fecha. Para lo anterior se usa la fecha de registro en Shalom.'},
        {q:'¿Gasta lecturas?', a:'Un documento por mes: abrir el calendario lee solo ese mes.'}
      ]
    },

    tracking: {
      titulo: 'Tracking Shalom',
      icono: '📦',
      actualizado: '2026-12-26',
      toby: 'No tienes que consultar a mano: el <b>Seguimiento automático</b> revisa tus guías en los horarios que elijas, aunque el panel esté cerrado.',
      pasos: [
        'Al registrar el envío en Shalom (o al escribir guía y código en el pedido), el pedido queda con su guía.',
        '<b>🧾 Ticket automático</b>: apenas Shalom muestra el paquete (En origen, En tránsito…), el servidor jala el ticket una sola vez y lo guarda. Si dice «por dejar», espera al siguiente cambio.',
        '<b>🕐 Historial</b> (arriba, entre Ayuda y QR): creación, cada cambio de etiqueta con quién, impresión, registro, ticket, WhatsApp y cada estado de Shalom.',
        '<b>💬 WhatsApp</b>: abre el chat del cliente con el mensaje de su etapa (link de seguimiento, link del ticket, orden y código). La clave de recojo solo va si ya pagó. Luego queda «✅ Enviado».',
        'El <b>🕐 Seguimiento automático</b> (⚙️ Config → Shalom) consulta tus guías vivas desde el servidor en los horarios elegidos (de fábrica 08:00, 11:30, 16:30 y 19:00). Funciona con el panel cerrado.',
        '<b>Mover etiquetas</b> decide qué hace con lo que encuentra: <b>Apagado</b> (solo registra), <b>Semiautomática</b> (mueve todo menos FINALIZADO) o <b>Automática</b> (mueve todo).',
        'Con el botón ⟳ de la tarjeta consultas esa guía al instante.',
        'Con <b>🧾 Ticket</b> de la tarjeta jalas el ticket de Shalom sin abrir el pedido ni otra página: queda guardado en 📎 Documentos. Si ya estaba, solo te avisa.',
        'Shalom «En tránsito» → <b>ENVIADO</b> · «En destino» → <b>LLEGÓ A DESTINO</b> · «Entregado» → <b>FINALIZADO</b>.'
      ],
      faq: [
        {q:'¿Por qué no se movió la etiqueta?', a:'Revisa <b>Mover etiquetas</b>: en Semiautomática, FINALIZADO lo pones tú; en Apagado no mueve nada. Y la <b>🚪 Puerta a Shalom</b> tiene que estar abierta.'},
        {q:'¿Qué pasa si Shalom falla varias veces?', a:'La puerta se pausa sola un rato para no gastar de más. Su estado real se ve en ⚙️ Config → Shalom.'},
        {q:'¿El cliente ve el estado de Shalom?', a:'Solo si activas <b>📱 Mostrar en el link del cliente</b>.'}
      ],
      tips: [
        'El código de la guía no distingue mayúsculas: se convierte solo.',
        '▶️ <b>Correr ahora</b> hace una vuelta del seguimiento sin esperar al horario.'
      ]
    },

    nuevoPedido: {
      titulo: 'Nuevo Pedido',
      icono: '➕',
      pasos: [
        'Toca el botón de nuevo pedido para abrir el formulario.',
        'Completa nombre, teléfono y dirección del cliente.',
        'Elige el courier (Shalom, Olva, Delivery, etc.).',
        'Agrega costo y notas si lo necesitas.',
        'Guarda → el pedido aparece en el panel como NUEVO PEDIDO.'
      ],
      faq: [
        {q:'¿Puedo editarlo después?', a:'Sí, con el botón ✏️ de la tarjeta.'},
        {q:'¿El teléfono es obligatorio?', a:'Es muy recomendable, porque se usa para los botones de WhatsApp y para que el cliente reciba su tracking.'}
      ],
      tips: [
        'Solo se guarda ese pedido nuevo, no toda la base — es rápido y eficiente.'
      ]
    },

    nuevoEnvio: {
      titulo: 'Nuevo Envío',
      icono: '➕',
      pasos: [
        '📲 ¿Tu cliente ya pidió antes y te llegó un nuevo pedido? Pega el mensaje de su pedido anterior en la barra de arriba y toca "Rellenar": se completan Nombre, Teléfono, DNI, Dirección, Courier, Fecha y Notas. Es opcional.',
        'Revisa y corrige los campos si hace falta.',
        'El courier viene en SHALOM por defecto; cámbialo si es otro.',
        'Agrega costo, notas o documentos si lo necesitas.',
        'Guarda → el pedido aparece resaltado en su etiqueta (NUEVO PEDIDO) y en la campana de notificaciones.'
      ],
      faq: [
        {q:'¿El pegado es obligatorio?', a:'No, es opcional. Si prefieres, llena los campos a mano.'},
        {q:'¿Cómo borro lo que pegué?', a:'Con la ✕ que aparece dentro de la barra de pegar.'},
        {q:'¿Puedo editarlo después?', a:'Sí, con el botón ✏️ de la tarjeta.'}
      ],
      tips: [
        'El pegado entiende el formato del mensaje que genera tu propio formulario público de pedidos.',
        'Solo se guarda ese pedido nuevo, no toda la base — es rápido.'
      ]
    },

    config: {
      titulo: 'Configuración',
      icono: '⚙️',
      actualizado: '2026-10-30',
      toby: 'Si dejas <b>un solo</b> envío activo, el formulario no le pregunta al cliente cómo recibirlo: empieza directo en sus datos.',
      pasos: [
        'Aquí defines los couriers disponibles y cuáles se ven en el formulario público.',
        'Prende o apaga un courier con su interruptor.',
        'Configura los días de despacho y la hora de corte.',
        'Personaliza las etiquetas de estado y sus mensajes de WhatsApp.',
        'Cambia el nombre y teléfono de tu negocio.'
      ],
      faq: [
        {q:'¿Qué hace ocultar un courier?', a:'Deja de aparecer en el formulario público, pero los pedidos que ya lo usan se mantienen.'},
        {q:'¿Para qué sirve la clave (PIN)?', a:'Pide confirmación antes de ciertos cambios de estado y para encender, apagar o cambiar los ajustes de Shalom: así un toque sin querer no detiene nada.'},
        {q:'¿Qué ve el cliente si solo hay un envío activo?', a:'No ve la pregunta «¿Cómo quieres recibir tu pedido?»: se elige sola y arriba ve «Envío: …».'}
      ],
      tips: [
        'Cambiar config solo guarda la configuración, no reescribe todos los pedidos.',
        'Las etiquetas fijas (NUEVO PEDIDO, ENVIADO, etc.) no se pueden borrar, solo personalizar.'
      ]
    },

    documentos: {
      titulo: 'Documentos del envío',
      icono: '📎',
      actualizado: '2026-12-17',
      toby: 'Con la guía y el código puestos, <b>Jalar ticket de Shalom</b> trae el ticket oficial solo.',
      pasos: [
        'Cada envío tiene 3 documentos. De izquierda a derecha:',
        '🧾 <b>Boleta / Factura</b>: el comprobante del cliente.',
        '📦 <b>Embalado</b>: foto del paquete ya empacado.',
        '🚚 <b>Guía / Ticket</b>: la guía o ticket de la agencia (Shalom, Olva…). Aquí está el botón <b>Jalar ticket de Shalom</b>.',
        'En cada uno: <b>＋ Agregar</b> → Tomar foto, Galería o PDF. Con el documento cargado aparecen <b>Ver</b> y <b>Quitar</b>.',
        'Con <b>🔗 Agregar link</b> pegas enlaces de Drive, Mega, etc.'
      ],
      faq: [
        {q:'¿Subir un documento cambia el estado?', a:'No. El estado ya no se mueve solo al subir documentos: lo cambias tú (o el Seguimiento automático de Shalom).'},
        {q:'¿Puedo enviar los documentos por WhatsApp?', a:'Sí. Los tres se pueden marcar en el envío de WhatsApp del pedido. Vienen desmarcados; marca los que quieras adjuntar.'},
        {q:'¿Qué es "Jalar ticket de Shalom"?', a:'Trae el ticket oficial de Shalom con el número de guía y el código, y lo coloca en Guía / Ticket. Entre un intento y otro espera <b>1 minuto</b>, para no saturar.'},
        {q:'Dice que Shalom no encontró el ticket', a:'Siempre se le pregunta a Shalom, aunque el panel aún no muestre movimiento. Se busca por la guía y luego por el código interno del rastreo. Si no sale, el paquete aún no entra a la agencia o la guía o el código están mal. El aviso dice lo que respondió Shalom; si sigue, usa 📏 Medir respuestas de la API (prueba el ticket) y envíalo.'}
      ],
      tips: [
        'Los documentos se guardan como imagen/PDF en la nube (no pesan en la base), por eso siguen ahí aunque cambies de teléfono.',
        'Límite de 8 MB por archivo.'
      ]
    },

    cambioEtiquetaQR: {
      titulo: 'Cambiar etiqueta por QR',
      icono: '📷',
      toby: 'Escanea siempre el <b>QR pequeño de abajo</b>: identifica un pedido exacto. El grande es el celular del cliente.',
      pasos: [
        'Sirve para mover muchos pedidos al mismo estado escaneando el QR de su etiqueta.',
        'Doble toque en el chip del estado (hasta <b>ALISTADO</b>) → abre "ordenar esta vista" → despliega <b>📷 Cambiar etiqueta por QR</b> → <b>Activar</b> (pide tu clave de cambio de etiqueta).',
        'Toca el botón 📷 y apunta al <b>QR pequeño de abajo</b> de la etiqueta. Cada escaneo mueve ese pedido al estado activo. El QR grande (el celular) no mueve nada: avisa.',
        'Debajo de la tarjeta movida aparece <b>de → a</b> con <b>↩ Revertir</b> (pide confirmación).',
        'Se escanea de uno en uno: la cámara se cierra tras cada lectura.',
        'Al cambiar de chip, el modo se apaga solo.'
      ],
      faq: [
        {q:'¿Puede cambiar el pedido equivocado?', a:'No. Solo mueve con el QR pequeño de abajo, que identifica un pedido exacto. El QR grande lleva solo el celular (puede tener varios pedidos), así que no mueve. Si la etiqueta no tiene QR pequeño, reimprímela: toda etiqueta impresa desde el 27/10 lo lleva.'},
        {q:'¿Puede retroceder un estado?', a:'No. Solo AVANZA. Por eso los ENVIADO/FINALIZADO no se tocan por este medio.'},
        {q:'¿Funciona sin internet?', a:'Sí para leer y mover. Solo la impresión del QR usa internet.'},
        {q:'¿Sirve con etiquetas viejas?', a:'Sí: se buscan por número. Las nuevas (con código) son exactas.'}
      ],
      tips: [
        'Disponible solo en los estados hasta ALISTADO; de ahí en adelante se cambia a mano.',
        'El botón Revertir solo está mientras estás en modo escaneo; el movimiento sí queda guardado.'
      ]
    },

    compartir: {
      titulo: 'Compartir',
      icono: '🔗',
      pasos: [
        'Genera un enlace para que el cliente vea el seguimiento de su pedido.',
        'El cliente abre el enlace y ve el estado con los mismos nombres que tú (NUEVO PEDIDO, POR ALISTAR, ENVIADO, LLEGÓ A DESTINO, FINALIZADO), con su ayuda y a Toby explicándole qué sigue.',
        'El enlace es único y seguro por cada pedido.'
      ],
      faq: [
        {q:'¿El cliente ve datos de otros pedidos?', a:'No. Cada enlace solo muestra el pedido correspondiente.'}
      ],
      tips: [
        'Puedes enviar el enlace por WhatsApp directamente desde la tarjeta del pedido.'
      ]
    },

    linkPersonalizado: {
      titulo: 'Link personalizado',
      icono: '✨',
      actualizado: '2026-10-30',
      toby: 'Si pones el <b>N° de factura o boleta</b>, el cliente lo ve en su etiqueta y en su WhatsApp: será el código de su pedido.',
      pasos: [
        'Genera un link con los datos del cliente ya cargados (nombre, teléfono) para que complete su pedido más rápido en el formulario público.',
        'En <b>Este link</b> eliges qué envíos y qué días ve ese cliente. Si dejas <b>un solo</b> envío, no tendrá que elegir: empieza directo en sus datos.',
        'Puedes cargar <b>Monto</b> y <b>Adelanto</b>: viajan con el pedido (el cliente NO los ve) y al crearse aparece la <b>Deuda</b> = monto − adelanto.',
        'Puedes poner el <b>🧾 N° de factura o boleta</b> (ej. F001-123). Pasa a ser el código del pedido: sale en la etiqueta con su QR pequeño, en el WhatsApp del cliente, en la campana, en ✏️ Editar, y lo encuentra el buscador.',
        'Puedes adjuntar un <b>🔗 link</b> (Drive, Mega, etc.) y ponerle <b>vencimiento</b> (1, 3, 7 o 30 días, o sin vencimiento).',
        'Usa <b>📋 Generar y copiar</b> o <b>🔑 Generar y compartir</b> (manda por WhatsApp solo el link del formulario, con tu mensaje).'
      ],
      faq: [
        {q:'¿Cuándo se bloquea un link?', a:'Cuando el cliente <b>confirma su pedido</b> con él (un solo pedido por link). Abrirlo sin confirmar no lo gasta. Si necesitas otro, genera uno nuevo.'},
        {q:'¿Qué pasa si le pongo vencimiento?', a:'El link deja de funcionar al cumplirse el plazo, aunque nadie lo haya usado.'},
        {q:'¿Qué datos son obligatorios?', a:'<b>Solo uno</b>, el que quieras: nombre, teléfono, monto, adelanto, link o N° de factura/boleta. Lo demás es opcional.'},
        {q:'¿Para qué sirve el teléfono?', a:'Para precargarlo y, si coincide con el que escribe el cliente, para recordar su dirección de delivery.'}
      ],
      tips: [
        'En «Links generados» se cargan los que están por usar y los usados desde ayer; los más antiguos, solo cuando los pides (así no se gastan lecturas).'
      ]
    },

    importExport: {
      titulo: 'Importar / Exportar Excel',
      icono: '📊',
      pasos: [
        'Exportar: descarga un archivo .xlsx con todos tus pedidos actuales.',
        'Sirve para ver tus pedidos en Excel o Google Sheets.',
        'Importar: sube un Excel con el mismo formato para agregar pedidos masivamente.',
        'Las columnas son: Nombre, Teléfono, Dirección, Courier, Fecha, Estado, Costo, Notas.'
      ],
      faq: [
        {q:'¿El Excel sirve de respaldo?', a:'Solo parcial: guarda los datos básicos. Para un respaldo COMPLETO (con tracking y config), usa el módulo 🛡️ Respaldo.'}
      ],
      tips: [
        'Para respaldar todo el sistema de forma fiel, usa Respaldo (.json), no Excel.'
      ]
    },

    respaldo: {
      titulo: 'Respaldo completo',
      icono: '🛡️',
      toby: 'Haz un respaldo <b>antes</b> de importar Excel o de un cambio grande: si algo sale mal, vuelves exacto a como estabas.',
      pasos: [
        'Crear respaldo: descarga un archivo .json con <b>TODO</b> el sistema (pedidos, tracking, config, couriers, días, notas).',
        'Guarda ese archivo en un lugar seguro (tu PC, Drive, etc.).',
        'Restaurar: sube un archivo de respaldo para dejar la app exactamente como estaba en esa fecha.',
        'Antes de restaurar, el sistema crea un respaldo de seguridad del estado actual por si necesitas deshacer.',
        'Siempre se pide confirmación antes de restaurar.'
      ],
      faq: [
        {q:'¿En qué se diferencia del Excel?', a:'El respaldo .json guarda TODO (incluido tracking y configuración); el Excel solo guarda columnas básicas de pedidos.'},
        {q:'¿Restaurar borra lo que tengo ahora?', a:'Sí, reemplaza todo por el respaldo. Por eso se crea un respaldo de seguridad automático antes, y se pide confirmación.'},
        {q:'¿Cada cuánto debo respaldar?', a:'Se recomienda un respaldo semanal, o antes de hacer cambios grandes.'}
      ],
      tips: [
        'Haz un respaldo antes de importar Excel o de hacer cambios masivos.',
        'Guarda los respaldos con su fecha; el nombre del archivo ya la incluye.'
      ]
    },

    participantes: {
      titulo: 'Participantes / Usuarios',
      icono: '👥',
      pasos: [
        'Esta sección lista las personas con acceso al panel.',
        'Cada participante puede ver y gestionar los pedidos según su rol.'
      ],
      faq: [
        {q:'¿Cómo agrego un usuario?', a:'Desde la configuración de acceso del panel. (Función en evolución.)'}
      ],
      tips: [
        'Comparte el acceso solo con personas de confianza: el panel maneja datos de clientes.'
      ]
    },

    notificaciones: {
      titulo: 'Notificaciones',
      icono: '🔔',
      actualizado: '2026-07-14',
      pasos: [
        'La campana 🔔 muestra avisos del sistema (pedidos que llegaron a destino, cambios importantes).',
        'Un punto verde indica que hay novedades sin revisar.',
        'Toca la campana para ver el detalle.',
        'Algunas notificaciones traen un botón <b>🔗 Link</b> para abrir el documento o el pedido al instante.'
      ],
      faq: [
        {q:'¿Las notificaciones llegan al cliente?', a:'No, son avisos internos para ti en el panel.'},
        {q:'¿Se sincronizan entre mis dispositivos?', a:'Sí. Si marcas una como leída o impresa en un celular, se ve igual en los demás — el estado vive en la nube, no solo en ese equipo.'}
      ],
      tips: [
        'Revisa las notificaciones al inicio del día para ver qué pedidos avanzaron.'
      ]
    },

    shalomConfig: {
      titulo: 'Configuración Shalom',
      icono: '🚚',
      actualizado: '2026-12-21',
      toby: 'Todo lo de esta sección pide tu <b>clave para cambiar estado</b> 🔒: así nadie apaga el seguimiento por un toque sin querer.',
      pasos: [
        '<b>🚪 Puerta a Shalom</b> 🔒: el interruptor maestro. Apagada, nada consulta a Shalom (ni el botón ⟳). Debajo ves su <b>estado real</b>: puede pausarse sola tras varios fallos de Shalom aunque la tengas encendida.',
        '<b>🕐 Seguimiento automático</b> 🔒: consulta tus guías vivas desde el servidor en los <b>Horarios</b> elegidos (en punto o y media). Funciona con el panel cerrado.',
        '<b>Mover etiquetas</b> 🔒: Apagado (solo registra) · Semiautomática (todo menos FINALIZADO) · Automática (mueve todo).',
        '<b>▶️ Correr ahora</b>: una vuelta del seguimiento sin esperar al horario. Debajo, la <b>Última corrida</b>.',
        '<b>📱 Mostrar en el link del cliente</b> 🔒: si el cliente ve el estado de Shalom en su seguimiento.',
        '<b>📝 Declaración jurada</b> 🔒: la que Shalom pide en cada registro (uno o masivo). Viene <b>Herramientas / Ferretería</b>; con <b>🔄</b> traes la lista vigente de Shalom.',
        '<b>Shalom Pro</b>: una línea, «● Conectada · tu correo». Si no hay cuenta, aparecen correo, contraseña y <b>Conectar</b>; con «cambiar cuenta» puedes poner otra.',
        '<b>🏢 Agencia de origen</b>: desde dónde despachas (una sola para todo el negocio).'
      ],
      faq: [
        {q:'¿Por qué no cambió la etiqueta sola?', a:'Mira <b>Mover etiquetas</b>: en Semiautomática FINALIZADO lo pones tú, y en Apagado no se mueve nada.'},
        {q:'¿El cliente ve el estado de Shalom?', a:'Solo con <b>📱 Mostrar en el link del cliente</b> encendido.'},
        {q:'¿Qué significa «pausada»?', a:'Shalom falló varias veces seguidas y la puerta se cerró sola un rato para no gastar de más. Se reabre sola.'}
      ],
      tips: [
        'Si una guía no actualiza, revisa que guía y código sean los del ticket: la mayoría de fallos es un dígito cambiado.'
      ]
    },

    registroShalom: {
      titulo: 'Registrar el envío en Shalom',
      icono: '🚚',
      toby: 'Elige la <b>caja</b> de un toque, marca <b>Registrar al guardar</b> y pulsa Guardar: el pedido pasa solo a ALISTADO y la clave queda en tu nota privada 🔒.',
      actualizado: '2026-11-10',
      pasos: [
        '<b>🔑 Clave de recojo</b>: los 4 dígitos que tu cliente necesita para retirar el paquete en la agencia. Se genera sola al abrir un pedido nuevo de Shalom y se le manda a Shalom al registrar el envío. <b>Díctasela al cliente</b> — sin ella no se lo entregan.',
        '<b>📦 Tamaño de la caja</b>: tócala (✉️ Sobre, XXS, XS, S, M o L), como en Shalom Pro. No hace falta medir ni pesar. Si no sabes cuál, toca <b>📏 Medidas</b>: con largo, ancho, alto y peso se calcula sola (el peso cuenta: 20×15×12 con 3 kg no entra en XS, se va a M).',
        '<b>🔌 Cuenta de Shalom Pro</b>: la que el panel usa para registrar. Se comprueba sola al abrir el panel (no gasta cuota) y, <b>si se cayó, se reconecta sola</b> con lo que guardaste.',
        '<b>Conectar</b> (⚙️ Config → Shalom): escribe tu correo y contraseña de pro.shalom.pe <b>una sola vez</b>. El panel usa SOLO la cuenta con tu correo —nunca otra—, la crea si no existe y, si ya está conectada, no vuelve a entrar.',
        '<b>Tus credenciales</b> se guardan cifradas en Secret Manager y <b>no se pueden volver a leer desde el panel</b> — ni por ti. Por eso los campos salen siempre vacíos: no es que se olviden, es que no hay forma de pedirlas de vuelta.',
        '<b>🏢 Agencia de origen</b>: desde dónde despachas. <b>Es UNA sola para todo el negocio</b>, no por pedido: si la cambias aquí, cambian todos los envíos que registres después.',
        '<b>🚚 Registrar al guardar</b>: en <b>POR ALISTAR</b> o <b>ALISTADO</b>, cuando no falta nada aparece <b>☐ Registrar en Shalom al guardar</b>. Márcalo y el botón dice <b>Guardar y registrar</b>: se guarda, y en cuanto sube se crea la guía. El pedido pasa a ALISTADO.',
        '<b>🔒 La clave en tu nota privada</b>: al registrarse por Shalom Pro, la clave y la guía se anotan solas en la nota privada del pedido (doble clic en el nombre). Esa nota <b>nunca</b> la ve el cliente.',
        '<b>⏰ Registrar de nuevo</b>: si pasan 24 h y no dejaste el paquete, la guía vence. Aparece <b>🔁 Registrar de nuevo</b>: antes de cobrar se pregunta a Shalom, y si el paquete ya entró a una agencia no se hace nada. La clave sigue igual.'
      ],
      faq: [
        {q:'¿Tengo que guardar y volver a abrir para registrar?', a:'Ya no. Lo que falta se calcula con lo que tienes en pantalla, y con <b>Registrar al guardar</b> se registra en cuanto el pedido sube a la nube (el servidor registra con lo guardado, por eso espera a que suba).'},
        {q:'Puse la guía a mano. ¿Por qué no sale «Registrado»?', a:'Porque ese envío no lo registró Shalom Pro desde aquí. La clave, la guía y el código del bloque solo salen cuando el registro se hizo por Shalom Pro.'},
        {q:'¿Qué es el simulacro?', a:'Un ensayo: decide todo igual, te enseña exactamente lo que mandaría, y NO llama a Shalom. No cuesta nada. Con el simulacro apagado, el botón se pone naranja y cada clic crea un envío real que se cobra.'},
        {q:'Pulsé registrar y dice "no sabemos si se creó". ¿Vuelvo a pulsar?', a:'<b>No.</b> Shalom no anula envíos y no tiene clave de idempotencia: un segundo intento sería un segundo paquete y un segundo cobro. Usa el botón <b>Recuperar</b> que sale ahí mismo: solo lee los pendientes de Shalom y rellena la guía si el envío sí se creó.'},
        {q:'¿Por qué el pedido sigue en ALISTADO si ya lo registré?', a:'Porque registrar crea la guía, no mueve el paquete. Pasa a ENVIADO cuando Shalom fecha el ingreso a la agencia de origen — es decir, cuando de verdad lo dejaste allí.'},
        {q:'¿Puedo registrar dos veces el mismo pedido?', a:'No. En cuanto tiene guía, el botón desaparece: no está gris, no existe. Y la clave de recojo se congela, porque la que se le dio a Shalom es la que tu cliente va a usar.'},
        {q:'Dice que mi cuenta "ya no existe en Shalom".', a:'El panel se reconecta solo con tu correo guardado. Si aun así lo ves, ve a ⚙️ Config → Shalom y pulsa <b>Conectar</b>.'},
        {q:'Dice que mi plan llegó al límite de instancias.', a:'Tu plan de Shalom API no admite más cuentas conectadas. Libera una que no uses en tu panel de Shalom API y vuelve a pulsar <b>Conectar</b>.'}
      ],
      tips: [
        'El plazo es de <b>24 horas</b>: si no dejas el paquete en la agencia, Shalom borra la guía. La cuenta atrás sale junto al pedido en cuanto lo registras.',
        'Con el desplegable cerrado, la cabecera te dice lo importante: la caja, la clave y si falta algo. Si se pone ámbar, hay algo que hacer ahora.'
      ]
    }

  };

  function _esc(s){
    return String(s==null?'':s)
      .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }
  function _fmt(s){
    var e = _esc(s);
    return e.replace(/&lt;b&gt;/g,'<b>').replace(/&lt;\/b&gt;/g,'</b>');
  }

  function _injectCSS(){
    if(document.getElementById('ayuda-css')) return;
    var css = [
      '.ay-overlay{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:99999;display:none;align-items:flex-end;justify-content:center}',
      '.ay-overlay.open{display:flex}',
      '.ay-sheet{background:var(--bg);border:1px solid var(--bd);border-radius:18px 18px 0 0;width:100%;max-width:520px;max-height:85vh;overflow-y:auto;padding:20px;animation:aySlide .25s ease}',
      '@keyframes aySlide{from{transform:translateY(100%)}to{transform:translateY(0)}}',
      '.ay-title{font-family:Syne,sans-serif;font-weight:800;font-size:18px;margin-bottom:4px;color:var(--text)}',
      '.ay-sub{font-size:11px;color:var(--text2);margin-bottom:14px}',
      '.ay-section{font-size:11px;font-weight:800;letter-spacing:.8px;color:var(--blue);margin:16px 0 8px;text-transform:uppercase}',
      '.ay-step{display:flex;gap:10px;padding:10px 0;border-bottom:1px solid rgba(255,255,255,.05)}',
      '.ay-step:last-child{border-bottom:none}',
      '.ay-num{width:22px;height:22px;border-radius:50%;background:color-mix(in srgb,var(--blue) 15%,transparent);border:1px solid color-mix(in srgb,var(--blue) 30%,transparent);color:var(--blue);font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;flex-shrink:0}',
      '.ay-text{font-size:13px;color:var(--text);line-height:1.5}',
      '.ay-faq{padding:8px 0;border-bottom:1px solid rgba(255,255,255,.05)}',
      '.ay-faq:last-child{border-bottom:none}',
      '.ay-q{font-size:13px;color:var(--text);font-weight:700;margin-bottom:3px}',
      '.ay-a{font-size:12px;color:var(--text2);line-height:1.5}',
      '.ay-tip{font-size:12px;color:var(--text2);line-height:1.6;padding-left:18px;position:relative}',
      '.ay-tip:before{content:"💡";position:absolute;left:0}',
      '.ay-close{width:100%;margin-top:18px;padding:12px;background:var(--bg3);border:1px solid var(--bd);border-radius:9px;color:var(--text2);font-size:13px;cursor:pointer;font-family:inherit}'
    ].join('');
    var st = document.createElement('style');
    st.id = 'ayuda-css';
    st.textContent = css;
    document.head.appendChild(st);
  }

  function _overlay(){
    var ov = document.getElementById('ayudaOverlay');
    if(!ov){
      ov = document.createElement('div');
      ov.id = 'ayudaOverlay';
      ov.className = 'ay-overlay';
      ov.innerHTML = '<div class="ay-sheet" id="ayudaSheet"></div>';
      ov.addEventListener('click', function(e){ if(e.target===ov) ov.classList.remove('open'); });
      document.body.appendChild(ov);
    }
    return ov;
  }

  Ayuda.register = function(clave, seccion){
    if(!clave || !seccion) return;
    DOCS[clave] = seccion;
  };

  Ayuda.abrir = function(clave){
    var doc = DOCS[clave];
    if(!doc){
      if(typeof window.toast==='function') window.toast('Sin ayuda para esta sección');
      console.warn('[Ayuda] No existe documentación para:', clave);
      return;
    }
    _injectCSS();
    var ov = _overlay();
    var sheet = document.getElementById('ayudaSheet');

    var html = '';
    if(window.Toby){
      var neg=''; try{ neg = (typeof S!=='undefined' && S && S.config && S.config.name) || ''; }catch(e){}
      var dice = doc.toby || (doc.tips && doc.tips[0]) || 'Aquí tienes cómo funciona esta sección.';
      html += window.Toby.globo('¡Hola'+(neg?', '+_esc(neg):'')+'! 👋 '+_fmt(dice), 'Guía del panel');
    }
    html += '<div class="ay-title">'+_esc(doc.icono||'📖')+' '+_esc(doc.titulo)+'</div>';
    html += '<div class="ay-sub">Guía del módulo · actualizado '+_esc(doc.actualizado||ACTUALIZADO)+'</div>';

    if(doc.pasos && doc.pasos.length){
      html += '<div class="ay-section">Cómo funciona — paso a paso</div>';
      html += doc.pasos.map(function(p,i){
        return '<div class="ay-step"><div class="ay-num">'+(i+1)+'</div><div class="ay-text">'+_fmt(p)+'</div></div>';
      }).join('');
    }

    if(doc.faq && doc.faq.length){
      html += '<div class="ay-section">Preguntas frecuentes</div>';
      html += doc.faq.map(function(f){
        return '<div class="ay-faq"><div class="ay-q">'+_fmt(f.q)+'</div><div class="ay-a">'+_fmt(f.a)+'</div></div>';
      }).join('');
    }

    if(doc.tips && doc.tips.length){
      html += '<div class="ay-section">Recomendaciones</div>';
      html += '<div style="display:flex;flex-direction:column;gap:8px">'+
        doc.tips.map(function(t){ return '<div class="ay-tip">'+_fmt(t)+'</div>'; }).join('')+
        '</div>';
    }

    html += '<button class="ay-close" onclick="document.getElementById(\'ayudaOverlay\').classList.remove(\'open\')">Cerrar</button>';

    sheet.innerHTML = html;
    sheet.scrollTop = 0;
    ov.classList.add('open');
  };

  Ayuda.modulos = function(){ return Object.keys(DOCS); };
  Ayuda.docs = function(){ return DOCS; };

  (window._ayudaCola || []).forEach(function(x){ Ayuda.register(x[0], x[1]); });
  window._ayudaCola = [];

})();
