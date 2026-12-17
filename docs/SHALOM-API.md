# API de Shalom: referencia

> El contrato de un servicio externo vive en el repositorio, no en un chat.
> Fuente: la documentación OpenAPI 3.1 «Shalom Pedidos API», versión 2.0, y
> la página de documentación de la API (diciembre de 2026).
>
> **Base:** `https://shalomapi.webnova.pe`
> ⚠️ `https://shalom.webnova.pe` es la **página web** de la documentación, no
> la API: está detrás de Cloudflare para navegadores y a un servidor le
> responde con una página de bloqueo (403 en HTML).
> **Clave:** cabecera `x-api-key`. Vive en Secret Manager como
> `SHALOM_API_KEY`; nunca en el código, el chat ni los registros.
> **Respuestas:** la documentación no detalla los campos de casi ninguna
> respuesta. Los traductores de `functions/shalomPuerta.js` aceptan varias
> formas y nunca afirman algo sin un dato claro. Para ver la forma real se usa
> **Configuración → Shalom → «Medir respuestas de la API»**: devuelve solo
> nombres y tipos de campos, sin ningún dato.

## Lo que usa el panel

| Operación interna | Método y ruta | Qué se manda | Para qué |
|---|---|---|---|
| `validate` | `GET /validate` | — | Comprobar la clave y la cuota |
| `instanceList` | `GET /instance/list` | — | Encontrar la cuenta de Shalom Pro del panel |
| `instanceMe` | `GET /instance/me?instanceId=` | instanceId | ¿La sesión sigue viva? (la API la renueva o reconecta) |
| `instanceCrear` | `POST /instance/create` | `name` («Total Tools Panel») | Crear la cuenta si no existe |
| `instanceLogin` | `POST /instance/login` | `instanceId`, `username`, `password` | Entrar con el correo y la clave de pro.shalom.pe (desde Secret Manager) |
| `track` | `POST /track` | `numero`, `codigo` | Rastrear una guía |
| `trackLote` | `POST /track/batch` | `envios: [{numero, codigo}]` (máx. 50) | Los horarios de rastreo |
| `trackingList` | `GET /account/tracking-list?instanceId=&page=&per_page=` | | Respaldo cuando `/track` falla del lado de Shalom |
| `register` | `POST /account/register` | `instanceId, origen, destino, content, cantidad, documento, name, firstname, lastname, phone, clave, declaracion_jurada` | Registrar un envío (terrestre; `aereo` no se manda) |
| `pendientes` | `POST /account/pending-shipments` | `instanceId`, `todas: true`, `completo: true` | Reconocer un envío tras un corte; saber si una guía no se dejó |
| `borrarPendiente` | `DELETE /account/pending-shipments` | `instanceId`, `guias: [...]`, `simular` | Borrar la guía vencida al renovar (primero `simular: true`) |
| `agencies` | `GET /agencies?q=` | `q` opcional | Catálogo de agencias |
| `dni` | `POST /account/person/search` | `documento`, `tipo_documento: "DNI"` | Nombre por DNI |
| `suscribir` | `POST /tracking/subscriptions` | `orderNumber`, `orderCode` | Recibir avisos de una guía |
| `avisosConfigurar` | `PUT /webhooks` | `url`, `rotateSecret: true` | Activar los avisos; devuelve el secreto una sola vez |
| ticket | `GET /track/voucher?instanceId=&guia=&formato=pdf` | | Ticket PDF original |
| rótulo | `GET /track/label?instanceId=&guia=&formato=pdf` | | Rótulo PDF para pegar en la caja |
| `cotizar` (`quote`) | `POST /account/quote` | `instanceId`, `origen`, `destino` | Tarifas por tipo de paquete, sin registrar nada; se guardan 6 h en memoria |
| `cambiarRecojo` (`pickupCode`) | `POST /shipments/pickup-code` | `instanceId`, `guia`, `codigo`, `clave` | Cambiar la clave de recojo; consume una operación |
| `avisosVer` | `GET /webhooks` | | A qué dirección avisa Shalom (se compara con la de este proyecto; el secreto no se muestra) |
| `avisosEntregas` | `GET /webhooks/deliveries` | `page`, `per_page`, `status` | Cómo van las últimas entregas de avisos |
| `desuscribir` | `DELETE /tracking/subscriptions?orderNumber=&orderCode=` | | Cancelar la suscripción de un pedido cerrado (el barrido, hasta 30 por corrida) |
| `detalle` | `POST /track/detail` | `numero`, `codigo` | Detalle completo de una guía (sin tokens ni claves) |
| `agenciasCerca` | `GET /agencies/search?near=lat,lng&per_page=20` | | Respaldo del catálogo en el formulario del cliente (`formApi?action=agencias`) |
| `registerBulk` | `POST /account/register-bulk` | `instanceId`, `origen`, `pedidos`, `enviar: true`, `limpiar_previos: false` | Registro masivo, todo o nada (hasta 20 por vez) |
| `declaraciones` | `GET /pedidos/masivo/declaraciones-juradas` | `instanceId` | Solo para medir: catálogo de declaraciones juradas |
| `historial` | `POST /account/history` | `instanceId`, `page` | Envíos entregados de la cuenta; solo se muestra, no se guarda |
| comprobante | `GET /comprobante?instanceId=&guia=&formato=pdf` | | Boleta o factura que Shalom emitió por el envío |
| `imprimirLote` | `POST /track/label/batch`, `/track/voucher/batch`, `/comprobante/batch` | `instanceId`, `guias`, `formato: "pdf"` | Un solo PDF con los rótulos, tickets o comprobantes de los marcados |

### Rastrear
`POST /track` con `numero` (NRO. ORDEN) y `codigo` del ticket, o `ose_id`.
Devuelve `estado` (Registrado, En origen, En tránsito, En destino, En reparto,
Entregado…), `ultima_fecha`, los datos de la `orden` y las `etapas` con sus
fechas. El ejemplo de la documentación (dentro del webhook):

```json
{"numero": "102891097", "codigo": "WJ3C", "ose_id": 123456,
 "estado": "En destino", "entregado": false,
 "ultima_fecha": "2026-12-04T14:15:00+00:00",
 "orden": {"ose_id": 123456},
 "etapas": {"destino": {"fecha": "2026-12-04T14:15:00+00:00"}}}
```

`/track/batch` acepta hasta 50 envíos y responde 200 con un resultado por
envío, **en el mismo orden**; los que fallan traen `error` y `status`. Los
duplicados se descartan, por eso el panel los quita antes de mandar.

**Tiempos.** Cada rastreo de un lote y cada documento pasa por un reCAPTCHA y
puede tardar. El panel manda lotes de **20** y espera hasta **100 s** por
lote; registro, inicio de sesión, ticket y rótulo esperan **60 s**; lo demás,
20 s. Los horarios no empiezan un lote que no alcanzaría a terminar.

**Errores.** `422` trae `detail`: una lista con `loc`, `msg` y `type` del
campo inválido. El panel lo muestra como «campo: mensaje».

### Documentos
`/track/voucher`, `/track/label` y `/comprobante` entregan el PDF original
de Shalom. En lote se pide `formato=pdf` para recibir un solo PDF unido (el
predeterminado de `/comprobante/batch` es un ZIP). Rótulos y tickets van de
10 en 10; comprobantes de 5 en 5, porque cada uno pasa por un reCAPTCHA. Las
cabeceras `X-Total`, `X-Exitosos`, `X-Fallidos` y `X-Fallos` dicen cuántos
faltaron. Con
`formato=url` devuelven un **enlace temporal**: el servidor lo descarga en el
momento y guarda el PDF en Storage, porque el enlace vence.

### Pendientes
`completo=true` devuelve los items tal como los entrega Shalom. Medido en
diciembre de 2026 vienen en `envios`, con `guideNumber`, `code`,
`destination.id`, `receiver.document` y `price`, y **ya no traen la clave de
recojo**; se siguen aceptando los nombres anteriores
(`service_order_guia_empresarial`, `code_val`, `destination_station.ter_id`).
La lista de seguimiento también viene en `envios`, el DNI en `persona`
(`name`, `lastname`, `surname`, `document`) y el rastreo por lote en
`resultados`, donde cada fila trae `ok`; una fila con `ok: false` sin código
HTTP se marca `NO_ENCONTRADO` si el mensaje lo dice, si no `ERROR_SHALOM`.
`todas=true` recorre hasta 30 páginas. Borrar es **irreversible**: solo toca
envíos pendientes de aprobación, y lo demás vuelve en `no_encontrados`. Con
`simular=true` solo muestra qué se borraría. `todos=true` borra todo: el panel
**nunca** lo manda.

### Webhook
La API manda un POST a la URL configurada cuando cambia el estado.

- Cabeceras: `X-Shalom-Event`, `X-Shalom-Event-Id`, `X-Shalom-Delivery` y
  `X-Shalom-Signature: t=<unix>,v1=<hex>`.
- Firma: HMAC-SHA256 sobre los bytes `t + "." + cuerpo`, con el secreto que
  devolvió `PUT /webhooks`.
- Cuerpo: `event: "tracking.status_changed"`, `eventId`, y en `data`:
  `orderNumber`, `orderCode`, `status`, `statusCode` (por ejemplo
  `IN_TRANSIT`, `AT_DESTINATION`), `previousStatus`, `delayed`, `statusAt` y
  `tracking` (el mismo resultado de `/track`).
- Hay que responder con un código 2xx.

## Lo que el panel no usa (a propósito)

- `POST /instance/logout` y `DELETE /instance/{id}`: borran la sesión o la
  cuenta y obligarían a volver a entrar.
- `GET /pedidos/masivo/terminales`: el destino sale de la agencia elegida.
- `GET /comprobante/lista`: el comprobante se pide por la guía del pedido.
- `GET /agencies/ubigeo`, `GET /tracking/subscriptions`, `DELETE /webhooks`.
- Administración de claves y `/panel/*`: son de quien administra la API.

Si alguno entra, se agrega a la lista blanca `PERMITIDAS` con su forma
declarada, solo desde el servidor si escribe algo, y con su prueba.
