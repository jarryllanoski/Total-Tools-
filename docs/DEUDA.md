# Deuda conocida — Total Tools

> **Qué es este documento.** Los fallos encontrados en la auditoría de agosto de
> 2026, con su estado. Un fallo escrito aquí ya no es una sorpresa: es una
> decisión pendiente.
>
> Casi todos comparten la misma causa: **algo falla y nadie se entera.** No hay
> aviso, no hay punto rojo, no hay registro. La app parece funcionar.

**Estado:** ✅ arreglado · ⬜ pendiente · 🔵 decisión tomada (se deja así)

---

## Arreglados

### ✅ 14 · Todo el rastreo Shalom (Motor A y B) — reCAPTCHA v3

El rastreo automático fallaba en silencio: Shalom protege su portal con
**reCAPTCHA v3**, que puntúa invisible cada visita, y un servidor nunca saca
nota — recibía 403 + login, pero el worker devolvía `ok:true` igual. Se retiró
todo (las 7 Cloud Functions, el worker Cloud Run, ~460 líneas de `tracking.js`)
y se sustituyó por una **puerta única** (`shalom.js`), hoy desconectada, lista
para la integración nueva contra `pro.shalom.pe`. Historia completa y plan de
reconexión: **docs/SHALOM.md**.

### ✅ 13 · La etiqueta retrocedía a ENVIADO al guardar la guía

`_guardarEdicion` forzaba `ship.status='ENVIADO'` en cada guardado; un pedido ya
en *LLEGÓ A DESTINO* retrocedía con solo entrar a corregir la guía. Ahora
guardar conserva la etiqueta. (Era el "a veces cambia de etiqueta y se regresa
solo".) El caso de mover hacia atrás por QR desaparece con el Motor B retirado.

### ✅ 12 · `window.save` no existía — 4 módulos sin guardar nada

`save()` se declara con `const`, y **un `const` de nivel superior no se cuelga
de `window`** (a diferencia de las `function`, que sí). Los módulos que
preguntaban `typeof window.save === 'function'` veían `undefined`, y el guardián
escondía el fallo perfectamente.

Lo que estaba muerto:

| Módulo | Consecuencia |
|---|---|
| `respaldo.js:177` | **Restaurar un respaldo no persistía.** Al recargar se perdía entero |
| `print.js:328` | El marcado de "impreso" no sobrevivía a una recarga |
| `notify.js:230` | Igual, desde la campana |
| `tracking.js:365` | **El ciclo de auto-tracking nunca guardó un resultado.** Cada 12 h consultaba Shalom y lo perdía |

**Arreglado** con `window.save = save`. Y como tres de esas llamadas usaban
`save()` **sin id** —que sube los ~700 pedidos—, `save()` acepta ahora una lista
de ids: **8 ms en lote contra 6 483 ms llamando `save(id)` en bucle.**

### ✅ 11 · `_clienteHintUpdate` no existe

**Falsa alarma.** Sí existe, en `config.js:482`.

### ✅ 23 · Faltaban cabeceras en algunos archivos

**Falsa alarma también.** Los 19 `.js` tienen ya cabecera descriptiva. Los dos
que marcó la revisión (`cotizacion.js`, `voz.js`) fueron fallos del propio
patrón de búsqueda, no del código.

---

## Pendientes — pérdida silenciosa de escrituras

### ✅ 13 · El token vence cada hora y las escrituras caen sin avisar

**Era el más grave.** Si `_refreshToken()` fallaba, `_authHeaders()` **degradaba
a peticiones sin identificar** en vez de negarse:

```js
const ok = await window._authEnsureToken();
if(ok){ ...devuelve Authorization: Bearer... }
return {};     // ← sin cabecera
```

Las reglas exigen sesión → **403 a todo lo que escribieras durante esa hora**,
con el mismo punto rojo que significa "mal internet" como único aviso.

Y no era un sitio: eran **cuatro**, cada uno con su propia versión de *"si hay
token lo pongo, y si no, mando igual"*. Basta con que uno degrade para tener el
agujero entero.

| Sitio | Qué hacía |
|---|---|
| `index.html:_authHeaders` | `return {}` — las 6 llamadas a Firestore salían anónimas |
| `storage.js` (subir) | llamaba a `_authEnsureToken()` **ignorando la respuesta** |
| `storage.js` (borrar) | igual — un 403 silencioso: el archivo sigue ahí y el panel cree que no |
| `cotizacion.js` | `tok ? {...} : {}` |

(`shalom.js` ya se negaba solo con `SIN_SESION`. Se dejó como estaba.)

**Arreglado.** `auth.js` expone ahora **una puerta**, `window._authToken()`, que
devuelve el token **o lanza** — nunca cadena vacía, que era justo lo que dejaba
salir la petición. El error lleva `.auth` con el motivo (`vencida`,
`rechazado`, `sin_red`, `sin_token`) y las palabras las traduce
`_authTextoMotivo()` en **un solo sitio**, para que ninguna pantalla mande a
revisar el internet por una sesión muerta. Los cuatro sitios pasan por ahí.

Además:

- **Un fallo de sesión ya no reintenta la tanda uno por uno.** Daría el mismo
  error tantas veces como documentos haya y, peor, la regla de "si sueltos
  entraron todos, el endpoint está roto" habría apagado `:commit` para el resto
  de la sesión por algo que no tiene que ver con `:commit`.
- **Un solo aviso cada 30 s.** 971 documentos que fallan no pueden dar 971
  avisos.
- **Nada se pierde:** lo que no entró queda sucio, y el registro de sucios
  sobrevive a cerrar la pestaña.
- **El camino de respaldo** (un `auth.js` viejo en caché, sin la puerta) exige
  el token igual, pero no tumba el panel: un archivo desfasado no puede dejar a
  nadie fuera de su propio panel. Tiene su propia prueba — fue una mutación que
  sobrevivió a la primera ronda.

### ⬜ 1 · `_fbSaveShipmentNow` falla en silencio absoluto

> **Parcialmente arreglado.** `_fbSaveShipment` —el hermano sin reintentos—
> ya no se olvida: al fallar marca el pedido como sucio y lo graba, así que el
> siguiente guardado lo sube. Queda `_fbSaveShipmentNow`, que tras 3 intentos
> sigue haciendo solo `console.warn`, y son sus 8 llamadas las que mueven
> etiquetas.


Tras 3 reintentos solo hace `console.warn`. No escribe en localStorage, no marca
el pedido como sucio, no toca el punto de Firebase, no avisa.

La usan **8 sitios**, y son justo los que mueven etiquetas: cambio por QR
(`index.html:3030`), revertir QR (`3049`), finalizar entrega
(`delivery.js:370`), asignar motorizado (`delivery.js:262`), tracking
(`tracking.js:775, 908, 1012`), y `config.js:728, 735`.

**Es la explicación de "cambié la etiqueta y se regresó sola".**

### ⬜ 2 · El indicador de "datos pendientes" es código muerto

- `#pendingDot` **no existe en el HTML**. No se puede mostrar.
- `dpanel_pending` se **lee** y se pone en `'0'`, pero **nadie la pone nunca en
  `'1'`**.

Consecuencia: la recuperación de `index.html:1426` ("si quedó algo pendiente,
súbelo al reconectar") **nunca se ejecuta**. Un guardado fallido sin conexión no
se reintenta jamás.

### ⬜ 16 · Subir un documento cambia la etiqueta y no la guarda

`storage.js:186` llama a `autoEstadoPorDoc()`, que cambia `ship.status` **en
memoria y sin guardar**. Si cierras el modal sin pulsar Guardar, el archivo
queda en Storage pero el pedido no lo referencia.

### ⬜ 17 · El respaldo a base64 es mentira

Cuando falla la subida a Storage, avisa *"guardando localmente"* y cae a base64.
Pero `_slimDoc` lo reemplaza por `'[img]'` antes de subir a Firestore **y**
`_slimStateForLocal` hace lo mismo antes de escribir en localStorage. **La foto
vive solo en memoria y muere al recargar.**

---

## Pendientes — carreras de sincronización

### ⬜ 4 · Un cambio remoto puede descartarse para siempre

En `_poll`, `_mergeRemote()` sale sin hacer nada si hay un guardado en curso
—pero el llamante **igual anota `_S_TS = remoteTs`**. El panel tira los datos y
marca que los tiene. Ese cambio de otro dispositivo **no se vuelve a pedir**.

### ⬜ 5 · `_isSaving` es un booleano, no un contador

Con dos guardados solapados, el primero en terminar lo libera mientras el
segundo sigue vivo. La protección contra carreras queda abierta justo en el
momento de más tráfico.

### ⬜ 6 · La nube pisa cambios locales, y los pedidos locales desaparecen

`S.shipments = remote.shipments` es un reemplazo total. Un pedido creado sin
internet **desaparece** al recargar, sin rastro.

### ⬜ 7 · `_S_TS` retrocede en el tiempo

`_fbSave` captura `saveTs` al empezar y lo asigna al terminar, pisando un
`_S_TS` más nuevo que `save()` haya puesto durante la subida.

### ⬜ 8 · Fuga de costo al limpiar los sucios

`_fbSave` limpia `_dirtyShips` **entero** al terminar, incluidos los pedidos
marcados *durante* la subida que esa llamada nunca subió. El siguiente guardado
ve el conjunto vacío → sube **los ~700 pedidos**.

---

## Pendientes — la automatización contradice al operador

### ⬜ 3 · Mover una etiqueta hacia atrás se deshace solo

`shalomWebSync.js:138` y `tracking.js:253`:

```js
if (ESTADOS_PREVIOS.indexOf(ship.status) >= 0) return "ENVIADO";
```

Si un pedido tiene guía y lo mueves **hacia atrás** a *Alistado*, *Por alistar*,
*En proceso* o *Nuevo pedido* —lo que hace el escaneo QR—, la siguiente pasada
del Motor B lo empuja de vuelta a `ENVIADO`. **No hay ninguna marca de "esto lo
decidió el operador".**

**Y hay una carrera:** `runShalomWebSync` lee los 25 pedidos **de golpe al
inicio** y luego consulta uno por uno con pausas de 2,5 s. El pedido #20 se
escribe con una foto de minutos antes. Nunca relee antes de escribir.

---

## Pendientes — fragilidad y costo

### ⬜ 19 · Cada edición se escribe dos veces

`config.js:728+729` y `735+736` llaman a `_fbSaveShipmentNow(...)` **y** a
`save(...)`. Dos PATCH del mismo documento por guardado.

### ⬜ 9 · `lsSet` se traga el error de cuota

Cae a una copia en memoria (`_mem`) que muere al recargar. Sin aviso. Con 700
pedidos el estado ya pesa **~887 KB**, y el límite ronda los 5 MB.

### ⬜ 10 · El arranque no resiste un localStorage corrupto

`let S = JSON.parse(lsGet('dpanel')||'{}')` sin `try/catch`. Si esa entrada
queda a medias, **el panel no arranca**: pantalla en blanco.

### ⬜ 20 · 45 `catch` vacíos

Bloques `catch(e){}` donde el error desaparece sin dejar rastro:

| | | | |
|---|---:|---|---:|
| `formulario.html` | 14 | `cotizacion.js` | 4 |
| `index.html` | 8 | `ticket.js` | 2 |
| `voz.js` | 7 | `config.js` | 2 |
| `tracking.js` | 5 | `auth.js` · `notify.js` · `respaldo.js` | 1 c/u |

No todos importan igual. El crítico es **`auth.js:156`**, dentro de
`_refreshToken()`: se traga el error de renovación de token y devuelve `false`,
que es justo el arranque del hallazgo 13.

### ⬜ 18 · Nada vigila la sincronización

El centro de alertas cubre negocio (retrasados, sin guía, sin cerrar). **Ninguna
alerta observa si tus cambios llegan a Firestore.** La clase de fallo más cara
es la única sin cobertura.

### ✅ 25 · Storage dejaba escribir a cualquiera con cuenta de Google

`storage.rules` exigía solo esto para subir un archivo:

```js
allow write: if request.auth != null;
```

**`request.auth != null` es cualquiera que inicie sesión.** Firebase Auth con
Google acepta a todo el mundo: bastaba con entrar al proyecto con un Gmail
cualquiera para poder subir archivos, **pisar las fotos de las guías** o
llenar el bucket. Las reglas de **Firestore** ya exigían estar en la lista de
administradores desde septiembre; las de Storage se habían quedado atrás.

**Arreglado.** Los dos caminos (`shipments/` y `recursos/`) exigen ahora
`esAdmin()`, con la misma comprobación que Firestore — **incluido
`email_verified`**, sin el cual la lista se podría reclamar registrándose con
uno de esos correos.

**La lectura sigue siendo pública, a propósito:** esas URLs se mandan por
WhatsApp y el formulario de seguimiento las muestra. Son documentos de envío,
no secretos.

**Se comprobó antes de restringir** que nadie más escribe: la única subida del
proyecto está en `storage.js`, `formulario.html` no lo carga siquiera, y las
Cloud Functions usan el Admin SDK, que se salta las reglas. Exigir
administrador no le quita nada al cliente.

⚠️ **La lista de administradores está DUPLICADA** en los dos archivos, porque
Storage no puede leer de Firestore sin pagar una lectura por petición. Al
agregar o quitar un administrador hay que **tocar los dos** y desplegar:

```
firebase deploy --only firestore:rules,storage
```

`tests/reglas.test.js` **falla si las dos listas dejan de coincidir** — una
lista duplicada que nadie compara se desincroniza sola.

### ⬜ 24 · El webhook cobraba por cada golpe en la puerta

`shalomWebhook` era **la única puerta pública sin autenticación del sistema**.
Cuando rechazaba una petición con firma inválida hacía esto:

```js
await db.doc(WEB_DOC).set({
  rechazados: FieldValue.increment(1),
  ultimoRechazo: {ts: Date.now(), motivo: v.motivo},
}, {merge: true});
```

**Una escritura a Firestore por cada petición rechazada.** Quien encontrara la
URL podía convertirla en una factura sin pasar ni una sola firma válida. La
intención era buena —ver si alguien prueba la puerta— pero el costo lo paga el
dueño, no quien golpea.

**Estado: aparcado, no arreglado.** El 22/09/2026 se retiró el despliegue de la
función y su `exports` quedó detrás de `WEBHOOK_ACTIVO = false`
(`functions/index.js`), así que hoy la puerta no existe en internet. El código y
sus pruebas siguen enteros.

**Arreglo pendiente, obligatorio antes de volver a encenderlo:** que el contador
no escriba en cada golpe — contar en memoria y volcar como mucho una vez por
minuto, o dejarlo solo en `console.warn` y mirarlo en los registros. Hay una
prueba en `tests/webhook.test.js` que **falla sola** si alguien pone
`WEBHOOK_ACTIVO = true` sin haber tocado ese contador.

### ✅ 21 · El CI tenía una lista escrita a mano

Se cambió por un comodín, que no se puede desfasar. Y se añadieron tres
comprobaciones que no existían:

- **El JavaScript en línea de los `.html`** — ~4 674 líneas (2 398 en
  `index.html`, 2 276 en `formulario.html`) que ninguna comprobación miraba.
- **Que todo `<script src>` apunte a un archivo que existe.**
- **Que ningún `window.X` apunte a un `const`/`let` sin exportar** — la
  comprobación que hace imposible repetir el § 12. Verificada contra el commit
  anterior al arreglo: lo caza y nombra los cuatro archivos afectados.

### ✅ 22 · El `?v=N` dependía de que te acordaras

El CI compara ahora contra el commit base: si un `.js` de la raíz cambia y su
`?v=` sigue igual, la comprobación falla. El ancla `src="` evita que
`tracking.js` case dentro de `qrtracking.js`.

---

## Tensiones — decisiones pendientes del dueño

Casos donde "no cambiar el comportamiento" choca con "que sea correcto".

### 🔵 T-1 · Guardar la guía pasa el pedido a ENVIADO

**Decidido:** el pedido debe quedarse en `ALISTADO` hasta su **primera consulta
a Shalom**, manual o automática. Hay **dos** caminos que hay que quitar:

- `tracking.js:770` — guardar el número de guía
- `index.html:1945` — `_DOC_ESTADO.guia:'ENVIADO'`, al subir la **foto** de la guía

Los que **sí** deben seguir moviendo son `tracking.js:255` y
`shalomWebSync.js:138`, que son la consulta de verdad.

*Pendiente de ejecución.*

### ⬜ T-2 · Guardar la guía ignora el modo de etiquetas

`tracking.js:770` mueve a `ENVIADO` **sin pasar por `_puedeMoverEtiqueta()`**.
Aunque tengas el modo en `off` ("solo observar"), te mueve el pedido. Es un
bypass de la propia configuración.

### ⬜ T-3 · `autoEstado === null` significa dos cosas

Significa "Shalom dice en tránsito" **y** "Shalom no devolvió nada". Con la
regla actual, **una consulta que falla y vuelve vacía también mueve el pedido a
`ENVIADO`**. Lo correcto es exigir que Shalom **haya dicho algo**.

### ⬜ T-4 · Las funciones de escapar HTML no son iguales

`print.js` y `voz.js` **no escapan la comilla simple**; `formulario.html` y
`index.html` sí. Unificarlas sería un **arreglo**, no un refactor: un nombre con
apóstrofe puede romper la etiqueta.

### 🔵 T-5 · Los dos normalizadores de teléfono discrepan

`config.js:_norm9` toma los **últimos** 9 dígitos; `index.html:normPeruPhone`
los **primeros**. Para `"051925983268"` dan `925983268` y `051925983`.

Y como el backend (`handleClient`) usa `.slice(-9)` mientras lo que se **guarda**
usa `slice(0,9)`, **un teléfono mal escrito se guarda de una forma y se busca de
otra** → el reconocimiento del cliente falla en silencio.

**Decidido:** se deja como está por ahora. Tocarlo cambiaría las claves de
pedidos antiguos.

### 🔵 T-6 · El formulario público sigue escribiendo tres copias del DNI

Desde el 13/10/2026 **todos los lectores** pasan por `functions/dniPedido.js`,
así que las copias ya no pueden contradecir al original: `dni` manda siempre, y
`dniRecoger`/`dniDestinatario` solo se miran cuando el campo `dni` **no existe**
(pedidos anteriores a que lo hubiera).

Pero `formulario.html:1619-1672` **las sigue creando** en cada pedido nuevo, y
el panel las pone al día al guardar (`DniPedido.copiasAlDia`). Son dos campos
que no aportan nada y que el día que alguien lea por su cuenta vuelven a morder.

**Lo que falta:** que el formulario escriba solo `dni`, y quitar los dos campos
de `ORDER_FIELDS` y `FIELD_MAX` en `functions/index.js`.

**Por qué no se hizo el 13/10:** toca el camino por el que entran los pedidos de
los clientes, de noche y antes de un despliegue, para arreglar algo que ya no
puede fallar. Hay una prueba estructural en `tests/dni-pedido.test.js` que
impide que nadie vuelva a leerlas sueltas mientras tanto.

### 🔵 T-7 · `registroShalom.js` lee `p.dni` directo, no `DniPedido.de`

`faltan()` y `armar()` exigen 8 dígitos en **`p.dni`**. Para los pedidos de hoy
en adelante eso siempre es correcto —el panel y el importador escriben `dni`—
pero un pedido **anterior** a ese campo, con el documento solo en `dniRecoger`,
contesta *«el DNI del destinatario debe tener 8 dígitos»* con el número a la
vista en la pantalla.

**Por qué se deja:** los módulos UMD de `functions/` son todos autocontenidos —
ninguno depende de otro— y hacer que este dependa de `dniPedido` estrenaría
acoplamiento entre scripts cuyo orden de carga en el navegador nadie controla.
Y registrar en Shalom exige `POR ALISTAR` + medidas + clave, que son del flujo
nuevo: un pedido así ya tiene `dni`.


### ✅ T-8 · `SIN_DATO` estaba dos veces en la tabla de motivos — CERRADO 14/10/2026

`shalom.js` declaraba la clave dos veces en el mismo objeto literal. En
JavaScript la segunda **pisa a la primera en silencio**: no avisa el
navegador, no avisa ESLint, y ninguna prueba se pone roja porque las dos
líneas están a la vista y las dos parecen correctas. Consultar una guía sin
número contestaba *«Faltan datos para registrar»*.

No se eligió una de las dos. El mismo código sale de dos sitios que no
comparten contexto —consultar y registrar— y una tabla que traduce códigos no
sabe de cuál viene, así que el texto dice lo único cierto en ambos
(**«Faltan datos.»**) y la lista de lo que falta, que el registro sí pinta
debajo, se explica sola.

Un barrido por los 40 archivos `.js`/`.html` del proyecto dice que **era la
única**. Hay una prueba en `tests/shalom.test.js` que lee las claves **del
fuente** —en el objeto ya construido la repetida se perdió, que es justo el
problema— y mantiene la tabla sin repeticiones según crece.

### 🔵 T-9 · El documento de configuración se reescribe ENTERO en cada guardado

Descubierto el 24/10/2026. `_fbSave` (index.html) mete el documento `config`
como primer elemento de **todas** las escrituras, sin condición: editar un
pedido, imprimir o el seguimiento automático reescriben también `labels`,
`recursos`, `couriers`, `shalomInstancia`, `agenciaOrigen`… con lo que haya en
memoria en ese momento.

Es la raíz de que un pedido pueda pisar la configuración. Desde el 24/10 ya no
puede hacer daño —tres capas lo impiden: no se sube antes de que la nube
conteste, Config y Recursos están vetados hasta sincronizar, y nunca se
escriben los valores por defecto sobre un negocio real— pero la escritura
sobrante sigue ahí.

**Por qué no se quitó:** ese documento lleva el `ts` que los otros
dispositivos usan para enterarse de que hubo cambios. Dejar de escribirlo
haría que el móvil no viera los pedidos editados en la PC. Arreglarlo bien
exige escribir solo campos sueltos (`updateMask` de Firestore) y separar el
reloj compartido de la configuración. Es un cambio de arquitectura, no un
parche.

## T-10 · Cada cambio vuelve a descargar TODOS los pedidos (CERRADA 29/10/2026)

El latido (`_poll` en index.html) detecta que algo cambió en la nube —otra
PC, el formulario, el seguimiento automático— y llama a `_fbLoad()`, que baja
la colección ENTERA de pedidos y proveedores. Con ~1500 pedidos y dos PCs
abiertas son del orden de 150 000 lecturas al día, y crece con cada pedido.

Remedio previsto: SDK oficial de Firebase con caché persistente (IndexedDB) y
`onSnapshot`, que trae solo los documentos que cambiaron; reemplaza el sondeo
y el respaldo de `localStorage` (que tiene ~5 MB de techo). Requiere que cada
escritura (panel, formulario, barrido, ticket) marque su hora de cambio y que
los borrados se avisen. Va en una fase propia, con interruptor para volver al
sistema actual. La Fase 1 (28/10/2026: ticket, cola de fotos, compresión,
miniaturas, diagnóstico) no lo toca.

**Cerrada el 29/10/2026** sin el SDK (el inicio de sesión es REST y no se
tocó): `_mts` con la hora del servidor en toda escritura de pedidos y
proveedores (panel por `:commit` + REQUEST_TIME; servidor con `_conMts`),
lápidas en `panel/borrados` en la misma operación que el borrado, y
`_fbLoad` pide solo `_mts > marca − 60 s`. Carga completa ante cualquier
duda: sin `syncV`, sin copia local o marca, más de 12 h, «cambio sin rastro»
(alguien escribió sin `_mts`), pista `sinMarca`, error, o apagada en la PC.
Lógica en `functions/sincro.js`; probado contra el emulador de Firestore
(`tests/sincro-emulador.test.js`). Pendiente opcional: copia local en
IndexedDB (2C) y limpiar lápidas viejas.


## Catálogo y tienda (27/12/2026)
- La búsqueda de fotos en safari.com.pe se probó con respuestas simuladas: el
  entorno de desarrollo no llega a ese sitio. Si Safari cambia su web, el
  servidor anota «no encontrado» y se puede subir la foto a mano.
- Las conversaciones de `panel/tiendaChats` no se borran solas todavía.
- Los giros de `panel/tiendaJuegos/giros` tampoco se borran solos.
- El giro de la ruleta se cuenta por dispositivo: borrar los datos del
  navegador da otro dispositivo (frenado por el tope por IP).
- Delfi 3D se arma en código hasta que se suba `marca/delfi.glb`.
- La tienda en vivo usa una sola instancia: si se reinicia, la sala empieza de
  cero (es a propósito, nada se guarda).
