# Shalom: rastreo, registro, tickets y avisos

Cómo se conecta el panel con Shalom Pro a través de su API
(`https://shalomapi.webnova.pe`, referencia en `docs/SHALOM-API.md`).

## El camino de una consulta

```
navegador → Cloud Function shalomPuerta → functions/shalomPuerta.js → API de Shalom
```

- El navegador **nunca** habla con la API ni conoce la clave. Habla con la
  función `shalomPuerta`, que exige sesión de Firebase y un correo de la
  lista `ADMINS`.
- `PERMITIDAS` es la lista blanca: cada operación declara su método, su ruta,
  los campos que puede mandar (`cuerpoCampos`), los valores fijos (`fijos`),
  los nombres que traduce (`renombrar`, por ejemplo `orderNumber → numero`) y
  la forma que debe tener cada dato (`cuerpoForma`, `consulta`). Lo que no
  está declarado no sale, y si un dato no tiene la forma, la petición ni se
  intenta.
- Las operaciones que escriben o tocan la cuenta son `soloServidor`: el
  navegador no las alcanza ni disfrazadas de diagnóstico.
- Los traductores devuelven siempre el mismo vocabulario al panel, aunque la
  API cambie nombres de campo. Sin un dato claro devuelven
  `FORMATO_DESCONOCIDO`, nunca un éxito inventado.

## El interruptor
`functions/interruptor.js`, estado en `panel/shalom`. Tras 5 fallos del
servicio seguidos (`SIN_RED`, `ERROR_SHALOM`, `BLOQUEADO`, `LIMITE`) la puerta
se pausa 60 s. Un 400/422 (petición mal armada) no cuenta. Las consultas de
diagnóstico pasan igual. Se puede apagar a mano en Configuración.

## La cuenta de Shalom Pro (instancia)
Cada clave de la API tiene sus propias cuentas («instancias»). El panel busca
la suya por el correo (o por el nombre «Total Tools Panel»), la crea si no
existe, entra con el correo y la clave de pro.shalom.pe guardados en Secret
Manager (`SHALOM_PRO_USER`, `SHALOM_PRO_PASS`) y guarda el id en
`panel/config.shalomInstancia`.

Si el id guardado ya no existe (por ejemplo, al cambiar de clave), la API
responde 403/404 hablando de la instancia: eso es `SIN_INSTANCIA_VALIDA`, no
una clave bloqueada, y el panel se reconecta solo con las credenciales
guardadas.

## Rastreo
- `POST /track` por guía y código. Traductor: `traducirTrack`.
- Reglas que no se rompen (ya costaron pedidos):
  - **`registrado` no es `origen`.** Una guía registrada sin entrar a la
    agencia devuelve `SOLO_REGISTRADO`, sin estado ni paso: el pedido no se
    mueve a ENVIADO con el paquete todavía en la tienda.
  - **La demora no reemplaza al paso.** Viaja aparte (`demora`); un paquete
    entregado con demora sigue «Entregado».
  - **Gana el paso más avanzado con fecha.** Un texto más atrasado no hace
    retroceder; `entregado: true` manda.
  - Quién recibió solo existe si se entregó.
- Si `/track` falla del lado de Shalom (`SHALOM_SIN_RESPUESTA`), se busca la
  guía en la lista de seguimiento de la cuenta (`/account/tracking-list`, 100
  por página, máximo 5 páginas por corrida).
- Si no se encuentra, se mira si sigue en pendientes: entonces es «por
  dejar», no «no existe».

## Los horarios de rastreo
`barridoShalom` corre cada 30 minutos y solo trabaja en las horas
configuradas. Consulta con `/track/batch`, **20 guías por llamada** (cada una
pasa por un reCAPTCHA), sin repetidos. Si la API devuelve menos resultados o en otro orden, no se asigna
nada a ciegas. Para sin gastar más si la puerta se cierra. Las escrituras van
en lotes de 400.

## Avisos (webhook)
`shalomWebhook` verifica la firma HMAC sobre el cuerpo **crudo** antes de
tocar la base de datos, descarta los repetidos por `eventId` (un reintento
llega con otra firma) y solo mueve el pedido con un `statusCode` conocido
(`POR_CODIGO` en `functions/avisosShalom.js`). Activar los avisos
(Configuración) pide a la API un secreto nuevo y lo guarda en Secret Manager
(`SHALOM_WEBHOOK_SECRET`).

## Registro de envíos
`functions/registroShalom.js`. Por defecto en **modo prueba**
(`shalomRegistroSimulacro`): arma el cuerpo y no registra.

- Shalom no puede anular un envío y el registro no tiene llave de
  idempotencia. Si la conexión se corta, **no se registra de nuevo**: se busca
  el envío en pendientes por agencia de destino y DNI de quien recibe (o por
  clave de recojo, si la fila la trae). Si hay dos iguales, no se elige
  ninguno.
- Renovar una guía vencida: se registra la nueva y se borra la vieja de
  pendientes. El borrado primero se **simula** y solo se hace si la guía sale
  como borrable. Nunca se usa «borrar todos».

## Ticket, rótulo y comprobante
`functions/ticketShalom.js`. Los dos se piden por guía y en PDF, se
comprueban por sus bytes (PDF o imagen, hasta 3 MB) y se guardan en Storage
(`shipments/<id>/guia.pdf` y `rotulo.pdf`). Si la API devuelve un enlace
temporal, el servidor lo descarga en el momento; a un servidor ajeno nunca se
le manda la clave.

- El **ticket** sale cuando el paquete entra a la agencia.
- El **rótulo** sale apenas se registra la guía (es para pegar en la caja).
  Se guarda en `docRotulo` con la guía a la que pertenece. Si se cambia la
  guía a mano, se borra.
- El **comprobante** (boleta o factura de Shalom por el flete) sale cuando el
  paquete se deja y se paga en la agencia. Se guarda en
  `docComprobanteShalom` (`comprobante-shalom.pdf`), aparte de la boleta de la
  tienda, con su guía; si se cambia la guía a mano, se borra.
- **En lote:** en la lista, el grupo de Shalom tiene 🏷️ rótulos, 🧾 tickets y
  💳 comprobantes de los pedidos marcados. Sale un solo PDF por parte, que se
  guarda en `lotes/<día>/` y se abre desde el aviso.

## Cotizar y cambiar la clave de recojo
`functions/claveRecojo.js` y `panel/shalom/clave-tarifa.js`.

- **Cotizar:** en «Paquete y envío», «💰 Cotizar tarifa a esta agencia»
  consulta `POST /account/quote` de tu agencia de origen a la de destino del
  pedido y marca la tarifa de la caja elegida. No registra nada. El servidor
  guarda la respuesta 6 horas para no gastar consultas.
- **Cambiar la clave:** con guía de Shalom y sin entregar, junto a la clave
  aparece «🔄 Cambiar». Se escribe la nueva, se confirma y se pide el PIN.
  - El servidor vuelve a comprobar el PIN (el de Configuración, `1234` si no
    se cambió) y frena tras 5 intentos fallidos en 10 minutos.
  - Guía, código y cuenta salen del pedido y la configuración, no del
    navegador. El PIN nunca sale hacia Shalom ni a los registros.
  - Si Shalom confirma, se guarda la clave nueva, se reemplaza la línea
    «🔑 Clave Shalom» de la nota y queda en `shalomClaveCambios` quién y cuándo
    (sin guardar claves). Si Shalom dice que no, el pedido no se toca.
  - Guardar el pedido a medio cambio conserva la clave anterior.

## Estado de los avisos, limpieza, detalle e historial
`functions/avisosEstado.js` y `panel/shalom/avisos-estado.js`.

- **Revisar avisos** (Configuración → Shalom): pregunta a Shalom a qué
  dirección avisa y si es la de este proyecto, y cuenta las últimas 50
  entregas (bien, fallidas, en espera) con los últimos fallos.
- **Limpieza:** el barrido cancela la suscripción de los pedidos finalizados o
  entregados que siguen suscritos (`shalomAvisos` = `w1:<guía>`), hasta 30 por
  corrida y solo si le sobra tiempo. Usa los pedidos que ya leyó, sin lecturas
  extra. Si Shalom ya no la tenía, también se limpia la marca. Solo corre en
  los horarios del barrido.
- **Detalle de guía:** en el historial de una guía, «🔎 Detalle completo en
  Shalom» muestra los datos de `/track/detail`, sin tokens, llaves ni claves.
- **Entregados en Shalom:** lista paginada de `/account/history`, marcando las
  guías que ya están en el panel. No se guarda nada.

## Agencias cercanas en el formulario del cliente
`functions/agenciasCerca.js`, `formApi?action=agencias` y `AgRespaldo` en
`cliente/form-agencias.js`.

- El formulario sigue usando el catálogo guardado (`data/agencias-shalom.json`)
  para «Usar mi ubicación». Solo si no cargó o no tiene ninguna agencia de
  Shalom a menos de 25 km, pregunta al servidor por las cercanas.
- El navegador manda la ubicación redondeada a 2 decimales (~1 km). El
  servidor exige App Check, frena a 10 por minuto por IP y 300 al día, y
  responde de memoria la misma zona durante 24 horas.
- Devuelve hasta 20 agencias en el formato del catálogo, solo con campos
  públicos. Si la persona ya escribió algo, no se le cambia la lista.

## Declaración jurada
Configuración → Shalom → **📝 Declaración jurada** (con PIN). Viene
**HERRAMIENTAS / FERRETERÍA (USO PERSONAL)**. Se manda en cada registro, uno o
masivo. El servidor solo acepta las 8 de la documentación o las que trajo
**🔄** desde `GET /pedidos/masivo/declaraciones-juradas`; cualquier otra
vuelve a la de por defecto. Se guarda en `shalomDeclaracion` (y la lista en
`shalomDeclaraciones`) de `panel/config`.

## Registro masivo
`functions/registroMasivo.js`, `_registroMasivo` en `functions/index.js` y
`panel/shalom/registro-masivo.js` (se carga solo al usarlo).

- En la lista, el grupo de Shalom tiene 📤: toma los pedidos marcados (hasta
  20) y primero muestra la **revisión**: quiénes van y quiénes no, con el
  motivo. Las reglas son las mismas del registro individual.
- En modo simulación (Configuración) solo se revisa. Para registrar: confirmar
  y PIN (el servidor lo vuelve a comprobar, con freno tras 5 fallos).
- Si algo cambió entre la revisión y la confirmación (la «huella» no
  coincide), no se envía.
- Antes de llamar a Shalom, una transacción marca cada pedido con
  `shalomLote` (`enviando`). Un pedido marcado no entra en otro lote ni se
  registra uno por uno.
- Shalom registra todo o nada:
  - **Rechazado** (errores o 4xx, o la llamada ni salió): no se creó nada, se
    quita la marca y se muestran los errores.
  - **En duda** (5xx, corte, tiempo agotado): quedan marcados `duda`. No se
    reintenta solo. En cada pedido: «Recuperar guía» (busca en pendientes por
    DNI y agencia de destino) o «Liberar» (con PIN, solo si confirmaste en
    pro.shalom.pe que no se creó).
  - **Recibido**: si sobra tiempo, busca las guías en pendientes y las guarda.
    Si hay dos posibles para el mismo cliente y destino, no adivina. Los que
    quedan sin guía se recuperan desde el pedido.
- Nunca se usa `limpiar_previos`, para no tocar otros lotes preparados en
  Shalom.

## DNI y agencias
- DNI: `POST /account/person/search`. Si la respuesta trae otro DNI, el
  nombre no se usa; si no trae ninguno, se pone el consultado. El formulario
  público lo usa con tope diario y reintento ante fallas pasajeras.
- Agencias: `GET /agencies`. El catálogo llega al mapa con el mismo formato
  de siempre (`ter_id`, nombre, departamento, provincia, distrito, dirección,
  horario, coordenadas).

## Medir la API
Configuración → Shalom → «Medir respuestas de la API» llama a lo que se
puede consultar sin escribir nada (validar, cuentas, sesión, rastreo y lote
con la guía de un pedido tuyo, lista de seguimiento, pendientes, agencias y
DNI) y muestra **solo nombres y tipos de campos**. Con ese resultado se
ajustan los traductores sin adivinar.

## Historia
Hasta diciembre de 2026 el panel usaba otra API (`api.shalom-api.lat`). Se
reemplazó de raíz por la actual: las rutas, los traductores y las pruebas de
la anterior ya no existen. Las notas viejas siguen en
`docs/notas-del-codigo.md` como historia.
