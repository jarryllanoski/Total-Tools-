# Arquitectura — Total Tools

> **Qué es este documento.** El mapa del código: qué hay en cada archivo, cómo
> se hablan entre ellos, y hacia dónde vamos. Si vuelves a este proyecto dentro
> de seis meses, empieza por aquí.
>
> Estado a 15 de agosto de 2026. Las cifras están **medidas sobre el código**,
> no estimadas. **Actualizado el 10/11/2026** con la separación en módulos:
> ver § 0, que manda sobre el inventario viejo de § 3.

---

## 0. Hoy: el monolito modular, primera etapa (10/11/2026)

Un solo despliegue (GitHub Pages + Cloud Functions), partido por dentro en
módulos **por lo que hacen**. Sin herramientas de compilación: cada módulo es
un `<script>` clásico y el orden de las etiquetas es el orden de ejecución.

### Las tres páginas

| Página | Carga | Para qué |
|---|---|---|
| `index.html` | solo HTML (0 scripts en línea) + `panel/*.js` | el panel del negocio |
| `formulario.html` | `cliente/comun.js` + 11 módulos `cliente/form-*.js` | el cliente pide |
| `seguimiento.html` | `cliente/comun.js` + `cliente/seguimiento.js` | el cliente sigue su pedido (131 KB, sin App Check) |
| `tienda.html` | `cliente/tienda.js` (+ aparte: `tienda-plano.js`, `tienda-3d.js`, `tienda-3d-gente.js`, `tienda-juegos.js`, `tienda-recorrido.js` como respaldo 2D, `tienda-asesor.js`, `tienda-ficha.js` (ficha técnica), `tienda-sala.js`; motor `vendor/three.min.js`) | catálogo público y tienda recorrible (ver docs/CATALOGO.md) |

Los links viejos `formulario.html?seg=…` se redirigen a `seguimiento.html`
en el `<head>`, antes de descargar nada.

### `panel/` — en carpetas por capa (Fase 7), en el orden en que se cargan

Capas: `datos/` (lo único que habla con Firestore, y el estado) ·
`pedidos/` · `shalom/` · `compartir/` · `config/` (el negocio) ·
`pantalla/` (pintar y navegar). **Datos no llama hacia arriba:** cuando
algo cambia, avisa con un evento (`tt:config-cambiada`) y la pantalla
repinta. Lo mismo `datos/estado.js` (11/11/2026): ya no pinta ni muestra
mensajes; avisa con `tt:nube-sincronizada`, `tt:nube-lista` y `tt:aviso`, y
`pantalla/inicio.js` los atiende. Lo que se avisa antes de que la pantalla
escuche queda en cola y se entrega después: no se pierde ningún aviso.

**Los .js que estaban sueltos en la raíz** también están en su capa:
`datos/` storage · fotos · respaldo · mezclaConfig · errores ·
`pantalla/` floatpanel · seleccion · voz · dashboard · ayuda · whatsapp ·
`pedidos/` print · notify · delivery · `shalom/` shalom · tracking ·
qrtracking · ticket · guias · agencias-extractor · `config/` recursos ·
cotizacion. En la raíz quedan solo los compartidos con las páginas del
cliente o de infraestructura: `firebase-config.js`, `appcheck.js`, `auth.js`,
`loading-screen.js`.
Las pruebas los siguen nombrando por su nombre corto: `tests/_entorno.js`
traduce (`MOVIDOS`).

| Módulo | Qué hace | Venía de |
|---|---|---|
| `datos/nube.js` | **la única capa que habla con Firestore** (leer, escribir, sincronizar) | index.html |
| `datos/estado.js` | `S`, guardar, sucios, mezcla con la nube, `_initFirebase` | index.html |
| `pantalla/navegacion.js` | avisos, velo «sincronizando», pestañas, ventanas | index.html |
| `pantalla/lista.js` | estadísticas, búsqueda, chips, tarjetas, selección | index.html |
| `pantalla/tema.js` | tema (Automático / Oscuro / Claro) y estilo (Clásico / Total); marca `data-modo` y `data-estilo` antes de pintar | index.html |
| `pantalla/tema.css` | paleta en tokens (claro y oscuro del estilo Total) | index.html |
| `pantalla/clasico.css` | oscuro del estilo Clásico (el de por defecto): paleta y colores de antes del rediseño y emojis. **Generado** con `python3 herramientas/clasico.py` desde la versión `7b12785` y `herramientas/clasico-paleta.css`; no se edita a mano | index.html |
| `shalom/shalom-ajustes.js` | Shalom en Config: barrido, puerta, seguimiento, cuentas | index.html |
| `config/recursos-ui.js` | pantalla del centro de recursos | index.html |
| `pantalla/acciones.js` | resaltar, pegar, copiar, dictado, mensajes rápidos | index.html |
| `config/proveedores.js` | proveedores y su stock | index.html |
| `pedidos/estados-papelera.js` | cambiar estado, `confirmar()`, papelera | index.html |
| `pantalla/escaner.js` | QR y lectura del ticket por foto | index.html |
| `pantalla/inicio.js` | encabezado del negocio y **el arranque** (nube + primer pintado) | index.html |
| `pedidos/pin-papelera.js` | PIN y papelera | config.js |
| `pedidos/pedido-docs.js` | WhatsApp, documentos, visor, links, monto | config.js |
| `pedidos/pedido-form.js` | abrir el pedido, cliente recurrente, pegar WhatsApp | config.js |
| `shalom/shalom-registro.js` | clave de recojo y registro en Shalom | config.js |
| `shalom/shalom-origen.js` | agencia de origen y cuenta Shalom Pro | config.js |
| `pedidos/pedido-reniec.js` | DNI → RENIEC, agencia identificada | config.js |
| `pedidos/pedido-guardar.js` | `saveShipment()` — guardar el pedido | config.js |
| `compartir/excel.js` | exportar / importar | config.js |
| `compartir/links-tokens.js` | links de pedido y tokens de un solo uso | config.js |
| `config/configuracion.js` | la pantalla de Config, etiquetas, couriers | config.js |
| `pedidos/pedido-ui.js` | acordeones, cajas de Shalom, medidas | index.html (final) |

`cliente/`: `comun.js` (API, `CFG`, cabecera, pie, Toby, código de
seguimiento), `seguimiento.js`, `cliente.css`, y el formulario en módulos
(Fase 5, 11/11/2026), en su orden: `form-base` (estado, link de registro,
configuración, ayuda, pantalla) · `form-datos` (teléfono, DNI, nombre) ·
`form-courier` · `form-delivery` · `form-fecha` · `form-enviar` (confirmar,
WhatsApp) · `form-agencias` · `form-ubicacion` · `form-sedes-mapa` ·
`form-asistente` · `form-arranque` (los `window.X` de los botones e `init()`,
al final, cuando ya existe todo). Las reglas puras compartidas
con el servidor siguen en `functions/*.js` (capa 1 de § 5).

### Las reglas (las cuida `tests/fase3-modulos.test.js` y el CI)

1. **Un nombre global, un módulo.** Con scripts clásicos, un segundo
   `function toast()` pisa al primero **sin error**. La prueba lo prohíbe.
2. **Cada módulo con su `?v=`**, y se sube al cambiarlo (lo exige el CI).
3. **Nada corre al cargar si depende de un módulo de más abajo.** Por eso el
   arranque de la nube está en `inicio.js` y no en `estado.js`.
4. **Código nuevo, al módulo de su tema.** Si no encaja en ninguno, es un
   módulo nuevo (con cabecera que diga qué es), no un rincón de otro.
5. Para las pruebas, `E.leer('index.html')` es el HTML con sus módulos en
   línea y `E.leer('config.js')` sus diez módulos: lo que ejecuta el
   navegador. `E.leerReal()` lee el archivo tal cual.

### Reglas que viven en UN solo archivo (Fase 6, 11/11/2026)

| Regla | Archivo | La usan |
|---|---|---|
| Qué etapa es cada texto de Shalom (origen · camino · destino · entregado; la demora es bandera) | `functions/shalomEstado.js` | etiquetas automáticas (panel y barrido), seguimiento del cliente, Delfi |
| El código corto del pedido (#123456 / 4 caracteres en los antiguos) | `functions/codigoSeguimiento.js` | WhatsApp de confirmación, link de seguimiento, etiqueta impresa |

`tests/fase6-reglas.test.js` comprueba que panel y cliente den lo mismo para
cada texto, y **falla si alguien escribe otra copia** en cualquier archivo.
Divergencias que había: «En reparto» (panel: destino · cliente: «en
camino») y el código de un pedido antiguo sin fecha (etiqueta 4 · link 6).

### La cuenta de Shalom Pro (rehecha el 11/11/2026)

- **Servidor:** `functions/cuentaShalom.js` (reemplaza a `instanciaShalom.js`
  y `puertaInstancias.js`). Operaciones `conectarShalom` (con correo y
  contraseña opcionales: van UNA vez a Secret Manager) y `estadoShalom`.
  Regla de oro: solo la instancia cuyo `username` es tu correo; si ya está
  conectada no se vuelve a entrar; el servidor guarda `shalomInstancia`.
- **Navegador:** `panel/shalom/shalom-cuenta.js`. Una línea, un botón, y
  reconexión sola al entrar (una vez por sesión). `instances` e
  `instanceStatus` son `soloServidor`: la lista de instancias de la cuenta
  de la API (con correos de otros negocios) nunca llega al navegador.
- El panel ya NO escribe `shalomInstancia` en la configuración.

### Rendimiento (Fase 8, 11/11/2026)

- **Copia local** (`panel/datos/copia-local.js`): la copia de los pedidos
  sigue en localStorage mientras quepa (el panel abre pintado al instante) y
  además en IndexedDB. Si localStorage se llena (~5 MB), se libera y se marca
  `dpanel_en_idb`: al abrir, la copia se lee de IndexedDB antes de pedir a la
  nube, que sigue mandando solo lo que cambió. Una sola puerta de escritura:
  `_guardarCopiaLocal()` (datos/estado.js).
- **Lápidas** (`functions/limpieza.js`, función programada
  `limpiezaLapidas`, 03:17 de Lima): borra las de más de 30 días. Ningún
  equipo usa una de más de 12 h (`Sincro.COMPLETA_CADA_MS`).
- **Freno anti-bots**: sus registros llevan `rlExpira`; la política TTL de
  Firestore (grupo de colecciones `items`, campo `rlExpira`) los borra sola.
  Solo afecta a documentos que tengan ese campo.

### Lo que sigue (etapas siguientes)

Llevar cada módulo a su capa de § 5: `nube.js` → `datos/`; las reglas que hoy
viven repetidas en el panel → `functions/*.js` (dominio); y el resto agrupado
por negocio. Cada paso igual que este: **sin cambiar una línea de lógica**,
con la prueba de línea por línea y el panel cargado en un navegador antes y
después.

---

## 1. Qué es la app

Panel de gestión de envíos para un negocio de herramientas en Perú.

| Pieza | Qué es | Dónde vive |
|---|---|---|
| **Panel** | `index.html` — el administrador ve y mueve pedidos | GitHub Pages |
| **Formulario** | `formulario.html` — el cliente pide y hace seguimiento | GitHub Pages |
| **Backend** | `functions/` — Cloud Functions (Firebase) | despliegue aparte |
| **Worker** | `shalomweb-tracker/` — navegador real en Cloud Run | despliegue aparte |
| **Datos** | Firestore + Firebase Storage | `total-tools-24ce8` |

**No hay paso de compilación.** Los `.js` se sirven tal cual. Por eso cada
`<script src>` lleva `?v=N`: **si cambias un archivo y no subes su número, tus
clientes siguen con la versión vieja en caché.**

---

## 2. Cómo se comunican los archivos hoy

**Por el objeto `window`.** No hay `import`. Cada archivo cuelga sus funciones
de `window` y los demás las buscan ahí.

```
index.html  publica 170 nombres  ·  usa 58 de otros
config.js   publica 93           ·  tracking.js publica 38
```

Consecuencias que hay que tener presentes al tocar cualquier cosa:

- **El orden de los 19 `<script src>` es un contrato**, y solo está escrito en
  la secuencia de las etiquetas. Mover una línea puede romper la app.
- **Un nombre que falta no da error**, simplemente no pasa nada. Así estuvo
  `window.save` muerto durante meses (ver `DEUDA.md`).
- **Los 240 `onclick=` del HTML** llaman a nombres globales concretos. Renombrar
  una función obliga a barrer el HTML.

> ⚠️ **Regla mientras esto siga así:** si añades una función que otro archivo va
> a usar, cuélgala con `window.miFuncion = miFuncion`. Y si la declaras con
> `const` o `let`, **no llega a `window` sola** — solo las `function` lo hacen.

---

## 3. Inventario — qué hace cada archivo

### Panel (raíz)

| Archivo | Líneas | Qué hace |
|---|---:|---|
| `index.html` | 3 219 | Página + **2 380 líneas de JavaScript**: estado global `S`, capa Firestore, render de tarjetas, estadísticas, QR, voz |
| `config.js` | 1 559 | **Nueve cosas distintas** (ver aviso abajo) |
| `tracking.js` | ~640 | UI de tracking Shalom: tarjeta, edición de guía, historial, avisos "llegó a destino". El rastreo pasa por `shalom.js` (ver docs/SHALOM.md) |
| `shalom.js` | ~65 | Puerta única a Shalom (consultar/ticket/agencias/registrar); hoy desconectada |
| `cotizacion.js` | 785 | Cotizaciones y comprobantes |
| `print.js` | 644 | Etiquetas y listas para imprimir |
| `floatpanel.js` | 570 | Mini paneles flotantes (solo PC) |
| `voz.js` | 496 | Asistente de voz |
| `ayuda.js` | 468 | Ayuda dentro del panel |
| `recursos.js` | 185 | Centro de recursos: enlaces a Drive, videos y catálogos |
| `functions/agencias.js` | 180 | La agencia de destino identificada (compartido: panel, formulario público y servidor) |
| `functions/pedidoPublico.js` | 120 | Qué ve el cliente de su pedido — lista blanca |
| `delivery.js` | 417 | Rutas de motorizado |
| `alertas.js` | 376 | Centro de alertas |
| `loading-screen.js` | 361 | Pantalla de carga del seguimiento del cliente |
| `notify.js` | 353 | Campana de notificaciones |
| `storage.js` | 347 | Subida de documentos a Firebase Storage |
| `dashboard.js` | 344 | Métricas |
| `qrtracking.js` | 291 | Lectura de QR para tracking |
| `auth.js` | 266 | Sesión y renovación de token |
| `agencias-extractor.js` | 261 | Extractor de catálogos de agencias |
| `respaldo.js` | 259 | Respaldo y restauración |
| `ticket.js` | 223 | Ticket de Shalom en PNG |
| `seleccion.js` | 159 | Qué pedidos están marcados, **solo en este dispositivo** |
| `errores.js` | 152 | Registro de fallos: qué se rompió y en qué equipo |
| `firebase-config.js` | 7 | Claves del proyecto |

### Nota · Dónde viven los datos (`RAIZ`)

**Todas** las rutas de Firestore salen de una constante, `RAIZ`, en la cabecera
de `index.html`. Ninguna se escribe suelta en medio del código.

No es manía de orden: es la puerta por la que este panel podrá servir a más de
un negocio. El día que haya un segundo, `RAIZ` pasa a valer `negocios/<id>` y no
hay que cazar rutas por cuatro archivos — que es la parte que, **con datos vivos
dentro**, duele de verdad.

**Hoy no se migra nada.** `RAIZ` vale `panel`, y los ~1042 pedidos se quedan
donde están. Mover mil documentos para ganar cero hoy es un riesgo que no se
paga solo.

⚠️ Hay **cuatro** sitios que apuntan a lo mismo y no se enteran entre ellos:

| | |
|---|---|
| `index.html` | `RAIZ` — el panel |
| `functions/index.js` | `CFG_DOC`, `SHIP_COL`, `TOK_COL`, `FORMCFG_COL` |
| `firestore.rules` | `match /panel/{document=**}` |
| `storage.rules` | las rutas de documentos |

Los cuatro cambian juntos, o no cambia ninguno.

### Nota · El diálogo de confirmar (`confirmar()`)

Hay **un solo** diálogo de "¿seguro?" en el panel, y **seis** pantallas lo
usan: borrar pedido, borrar varios, borrar proveedor, vaciar papelera, borrar
link y borrar etiqueta/courier.

Antes, cada una escribía a mano sobre el mismo botón —texto, color, acción y
`disabled`— y tenía que **acordarse de dejarlo limpio para las otras cinco**.
Dos se olvidaron:

| Pantalla | Qué olvidaba |
|---|---|
| Pedido → papelera | al terminar **bien** dejaba el botón en `"Moviendo…"` y **deshabilitado** (solo lo reponía si fallaba) |
| Borrar link · borrar etiqueta | no reponían **ni el texto ni el `disabled`** al abrir |

Resultado: borrabas un pedido y el siguiente borrado de link **nacía muerto**.
Y no fallaba siempre — fallaba según lo que hubieras hecho antes, que es lo
peor que puede hacer un fallo: parece que se arregla solo.

**Ahora nadie toca el botón.** `confirmar({texto|html, textoSi, trabajando,
siFalla, alConfirmar})` lo pone en su sitio al abrir y lo devuelve **siempre**
al terminar, salga bien o mal.

> ⚠️ **La regla, y lo que la sostiene:** `delYes` solo puede aparecer **dos
> veces en todo el proyecto** — el botón en el HTML y la línea que lo toma
> dentro de `confirmar()`. Hay una prueba que se pone roja si alguien le
> escribe encima por su cuenta, y otra que comprueba que las seis pantallas
> siguen pasando por la puerta. Eso es lo que impide que vuelva dentro de seis
> meses.

Y una decisión pequeña que se nota: **si la acción falla, el diálogo NO se
cierra.** El aviso se lee con él delante y se puede reintentar sin volver a
buscar el pedido.

### Nota · Qué ve el cliente (`functions/pedidoPublico.js`)

El link de seguimiento es **público**: quien tenga la dirección ve lo que este
archivo decida, y solo eso.

**Es una lista BLANCA, y eso no es un detalle de estilo.** Antes `handleTrack`
copiaba el pedido **entero** y borraba una lista de campos prohibidos. Con ese
diseño **cada campo nuevo nace público**: nadie se acuerda de prohibir algo
que aún no existe, y el fallo no se ve — el dato simplemente viaja.

**Pasó de verdad:** la clave de recojo (`shalomClave`) se añadió al pedido y
empezó a salir en la respuesta del link sin que nada avisara. Un link se
reenvía, se queda en un historial y **no caduca**; una clave que viaja por ahí
deja de proteger el paquete.

Es **OWASP API3:2023 — Broken Object Property Level Authorization** (antes
*Excessive Data Exposure*), cuya causa documentada es *"serializar objetos
enteros y confiar en que el cliente filtre"* y cuyo remedio es exactamente
este: **enumerar lo permitido.**

**Dos rejas independientes, no una:**

1. Solo salen los campos de `CAMPOS`.
2. Y aunque alguien meta un secreto en `CAMPOS` por error, `SECRETOS` lo quita
   igual. **Hacen falta dos equivocaciones para filtrar algo.**

**Y la lista no se puede quedar corta sin que salte:** una prueba lee los
campos que `formulario.html` usa **de verdad** (`ship.X`) y exige que estén
permitidos. Si mañana la página lee uno nuevo y nadie lo declara, falla la
suite — en vez de que el cliente vea un hueco en blanco.

⚠️ **El respaldo `.json` sigue llevándolo todo, a propósito.** Un respaldo
incompleto no sirve para restaurar, y ese archivo ya contiene DNIs,
direcciones y teléfonos: la clave no cambia su naturaleza. Trátalo como lo que
es.

### Nota · La agencia identificada (`functions/agencias.js`)

Registrar un envío en Shalom exige el **`ter_id`** de la agencia de destino
(`POST /account/register`). Ese id **solo se conoce sin adivinar en el instante
en que se elige la agencia de la lista**: después solo queda el texto, y en
Lima hay siete "SJL" y tres en "Los Jardines".

Vive en `functions/` por lo mismo que `etiquetas.js`: lo comparten **tres**
consumidores —el panel, el formulario público y la Cloud Function que recibe
los pedidos—. Una copia por lado divergiría, y divergir aquí es que el
servidor acepte lo que el panel rechaza.

**La regla:** el id y el texto **no pueden divergir nunca**. Y se hace cumplir
comparando el **texto**, no escuchando eventos — `fAddr` dispara `onAddrInput`
también **al recibir el foco**, así que colgarse de los eventos habría borrado
el id por solo tocar el campo. Comparando el texto quedan cubiertos de una vez
escribir, pegar, el relleno desde WhatsApp, cambiar de courier y cualquier
cambio por código que venga mañana.

**`verificar()` antes de gastar.** Medido con dos catálogos reales (19 jul y
5 sep 2026): 539 de 546 ids estables, pero el **671** pasó de
`CALLAO/VENTANILLA` ("POR DEFINIR") a `AREQUIPA/SACHACA` — Shalom **recicla los
ids de los huecos**. Se compara por **departamento/provincia/distrito**, no por
nombre: contra esos mismos catálogos el distrito da **1 aviso verdadero y 0
falsas alarmas**; el nombre daría **13 falsas** ("HUARAZ" → "HUARAZ CO") y el
aviso dejaría de leerse.

**No toca nada antiguo.** `limpiar()` devuelve `{}` —no nulls— cuando el pedido
nunca tuvo agencia, así que abrir y guardar un pedido viejo **no le añade ni un
campo**. Solo escribe nulls cuando sí la tenía y se rompió, porque ahí el
borrado tiene que viajar a la nube.

**El servidor valida, no solo recorta.** `agenciaId: "../x"` recortado sigue
siendo basura, y tres campos sin el cuarto harían que el panel dijera
"identificada" sobre algo que no se puede registrar: o entran los cuatro con un
id válido, o no entra ninguno.

**Tu agencia de ORIGEN** (`POST /account/register` pide `origen`, también un
`ter_id`) se elige **una vez** en Config con el mismo buscador y el mismo
`elegida()`, y vive en `S.agenciaOrigen` — **hermana** de `config`, no dentro,
por la misma razón que los recursos.

### Nota · Centro de recursos (`recursos.js`)

El botón 📚 de la cabecera abre **`page-recursos`**: una página con la misma
cara que Envíos —las clases de `panel.css` no dicen "envío" en ningún nombre,
así que se reutilizan tal cual y **no hay CSS nuevo** salvo la rejilla del
mosaico, en línea—. No tiene pestaña a propósito: cuatro no entran en un
teléfono de 360 px sin dejar "Config" en "Confi…".

**Dónde viven los datos.** En `S.recursos`, clave **hermana** de `config`
dentro del mismo documento — **nunca dentro de `config`**. `handleConfig`
(`functions/index.js`) devuelve el objeto `config` **entero** al formulario
público, así que meterlos ahí publicaría los precios mayoristas y los
comunicados internos. Misma razón que `msgTemplates` y `labels`.

**Lo que cuesta: nada.** Viaja en el documento de configuración que el panel ya
lee al arrancar, y se guarda con `save('config')` — ese documento, no los 1169
pedidos.

**Dos ejes de filtro, no uno repetido.** Los chips filtran por **categoría**
(Manuales, Videos, Procesos, Catálogos, Garantía); las cuatro tarjetas de
arriba, por **tipo de archivo** (carpetas, videos, archivos). Son dos preguntas
distintas y las dos se hacen.

**Las portadas no se guardan cuando se pueden deducir.** YouTube da su
miniatura (fiable, sin permisos) y un archivo de Drive también (**no
garantizada**: exige compartir, y Google ha movido ese endpoint). Si Google lo
cambia, se toca **una función**; guardadas, habría que arreglar cuarenta
registros con una URL muerta. Lo que hace que una fuente poco fiable sea segura
no es la URL: es el **`onerror`** que cae al icono. Nunca una imagen rota.

⚠️ Una **carpeta** de Drive no tiene miniatura, y se descarta en sus **dos**
formas: `/folders/` y la antigua **`folderview?id=`** — esta última trae un
`id=` y se colaba por el patrón genérico devolviendo el id de la carpeta como
si fuera de un archivo. Lo destapó una mutación que sobrevivió.

**Solo `https://`**, para el enlace **y para la portada**: una portada es otra
dirección de la que el navegador va a cargar algo. Se valida al guardar y se
escapa al pintar, en la fila **y** en la tarjeta del mosaico.

**La selección vive en memoria y NUNCA en `seleccion.js`**, que es el marcado de
*pedidos*: compartirlo haría que marcar un catálogo marcara un envío, y que el
🗑️ de Envíos borrara lo que marcaste aquí.

**Las portadas subidas** van a `recursos/` en Storage (regla propia en
`storage.rules`; sin ella la subida daría un 403 que parece un problema de
sesión), con el `uploadFile` de siempre, que ahora acepta carpeta destino.

Las escrituras a Storage exigen ser administrador (`esAdmin()` en
`storage.rules`, la misma comprobación que Firestore). La lista está duplicada
en los dos archivos por obligación —Storage no puede leer de Firestore sin
pagar una lectura por petición— y `tests/reglas.test.js` falla si dejan de
coincidir.

### Nota · Avisos del número de guía (`guias.js`)

Dos avisos, los dos salidos de mirar los 971 pedidos reales:

| Aviso | Por qué existe |
|---|---|
| **El formato** | 484 de 487 guías tienen 8 dígitos. Tres están mal escritas y una, `939726661`, estaba EN TRÁNSITO: su seguimiento llevaba semanas muerto y nadie lo sabía. Un número mal escrito no da error, da silencio. **26/10/2026:** Shalom pasó el 99.999.999 y sus guías nuevas tienen 9 dígitos empezando por 1 (`100761787`); la regla es ahora «8, o 9 si empieza por 1» (`barrido.js` `GUIA_OK` = `guias.js` `FORMATO`). |
| **La guía repetida** | Tres números están en dos pedidos. Dos son el mismo cliente en un solo paquete; el tercero son dos clientes distintos, o sea un tipeo. |

> **Avisan, no impiden.** Repetir una guía es algo que el negocio hace a
> propósito — un retorno a origen reutiliza la misma. Bloquear rompería la
> forma de trabajar; callarse deja pasar el error. Avisar respeta las dos.

`revisar()` es lógica pura y se prueba sola; `vigilar()` es lo que pinta. Va
enganchado en **los dos** sitios donde se escribe una guía (`fShalomGuia` del
formulario y `trkOrdNum` del modal de seguimiento): con uno solo, se cuela por
el otro.

⚠️ El oyente se engancha **una vez** por campo, así que `pintar` lee el id del
pedido **del propio campo** y no de la variable de `vigilar`. Con la variable,
al abrir un segundo pedido se excluiría al equivocado y se avisaría de que la
guía está repetida consigo misma.

### Nota · Registro de errores (`errores.js`)

Varios vendedores usan el panel desde equipos distintos. Sin esto, un fallo en
el teléfono de uno muere en su pantalla y nadie más se entera — que es lo que
convierte cualquier problema intermitente en una cacería a ciegas.

Escribe en `<RAIZ>/errores/items`. **No guarda nada de clientes**: ni nombres,
ni teléfonos, ni direcciones, ni DNI. Un registro de errores es el sitio más
fácil para filtrar datos de personas sin darse cuenta, porque nadie lo revisa.
Por eso `extra` solo admite valores simples: un objeto anidado podría arrastrar
un pedido entero con el cliente dentro.

Tres frenos, porque un bucle de errores cuesta dinero: tope de 20 por sesión,
el mismo error no se repite antes de un minuto, y **nunca lanza** — si falla al
guardar, se calla. Reintentar justo cuando algo va mal es la forma más rápida
de convertir un fallo en una tormenta de escrituras.

### Nota · Las flechas `‹ ›` de la fila de etiquetas

**Cambian la etiqueta activa, una por toque. No desplazan la fila.**

```
‹  ← TODOS · NUEVO PEDIDO · EN PROCESO · … · AVISAR CUANDO LLEGUE →  ›
```

Desplazar era un botón caro para algo que el dedo ya hace. En cambio "etiqueta
anterior / siguiente" no tenía atajo: había que buscar el chip con la vista y
apuntarle. **La fila se mueve igual, pero como consecuencia** —
`renderChips()` llama a `ChipsNav.verActivo()`, que trae el chip activo a la
vista.

**Quién decide vive en `index.html`** (`navFiltro`, `filtroPuedeIr`,
`_secuenciaFiltros`), porque ahí están `_filt` y `S.labels`. `floatpanel.js`
solo pone los botones y los muestra u oculta. Que el carrusel tuviera que
alcanzar un `let` de otro script para decidir sería el acoplamiento que se
rompe en silencio (ver la comprobación de `window.X` en el CI).

Tres decisiones:

- **`TODOS` es la primera posición** del recorrido: es el filtro vacío.
- **Sin dar la vuelta.** De la última no se salta a `TODOS`: el chip `TODOS`
  está siempre visible y a un toque, y que la flecha desaparezca es la señal
  más clara de que llegaste al final.
- **Los chips se pintan al instante; la lista espera 120 ms.** Ir de `TODOS` a
  `ENVIADO` son cinco toques, y montar cinco listas de las que solo miras la
  última es trabajo tirado — sobre todo al pasar de largo por `FINALIZADO`,
  que son 924 tarjetas.

*(Historia: antes las flechas movían 120 px fijos, un número sin relación con
el ancho de ninguna etiqueta —van de ~60 px a ~230 px—, así que dejaban medias
etiquetas cortadas en el borde.)*

**Por qué no `::scroll-button()`** (revisado el 2026-09-12): hace exactamente
esto sin JavaScript y es lo que recomiendan los artículos de este año, pero
**solo funciona en Chrome/Edge 135+ — no es Baseline**. En un navegador sin
soporte las flechas no existirían y nadie sabría por qué. Cuando alcance
Baseline, `_fixChipsScroll` se puede borrar casi entero.

Lo que sí se usa es la mitad universal: **CSS Scroll Snap** (`panel.css`), que
alinea también el deslizamiento con el dedo. Con `proximity`, **no**
`mandatory`: una etiqueta más ancha que la pantalla puede atrapar el
desplazamiento con `mandatory` y dejarte sin poder pasar.

Dos reglas que no se rompen:

1. **Cada flecha se ve si hay etiqueta hacia ese lado**, no según si se puede
   desplazar. En `TODOS` no hay `‹`; en la última etiqueta no hay `›`.
2. **Las flechas viven sobre el carrusel, no sobre la fila.** Estaban sobre la
   fila entera y la izquierda tapaba los ~25 px iniciales del chip `TODOS`, que
   ahí dejaba de responder al toque.

> ✅ **Resuelto el 10/11/2026:** `config.js` se partió en diez módulos de
> `panel/` (ver § 0). Lo de abajo queda como historia.
>
> ⚠️ **`config.js` no es configuración.** Dentro conviven: PIN de seguridad,
> papelera, WhatsApp, documentos adjuntos, enlaces y deuda, reconocimiento de
> cliente, Excel/CSV, links compartidos… y **`openForm()` + `saveShipment()`**,
> que son el corazón del negocio. Si buscas dónde se guarda un pedido, está
> aquí. Es el primer archivo que hay que partir.

### Backend (`functions/`)

| Archivo | Qué hace |
|---|---|
| `index.js` | Cloud Functions: `formApi`, `olvaListar`, `agenciasOlva`, `extraerComprobante`. (Shalom: `shalomPuerta`, `shalomWebhook`, `barridoShalom` y `barridoAhora`; ver docs/SHALOM.md) |
| `clienteLookup.js` | Reconocer al cliente que vuelve, por teléfono |
| `olvaNormalizar.js` | Traduce la agencia cruda de Olva al formato del catálogo |
| `comprobante.js` | Lectura de comprobantes |
| `catalogoFotos.js` | Fotos del catálogo desde safari.com.pe, una vez por código (endpoint `catalogoFotos`) |
| `catalogoFichas.js` | Ficha técnica (solo texto) desde la página y el PDF de safari.com.pe (endpoint `catalogoFichas`), datos clave y avisos «Para revisar» |
| `tiendaChat.js` | Chat del cliente con una persona del equipo (`formApi?action=tchat/tleer`) |
| `tiendaSala.js` | Tienda en vivo: presencia y chat de sala en memoria (endpoint `tiendaSala`) |
| `tiendaPagos.js` | Limpia los medios de pago de la caja (Yape, Plin, bancos, titular, contra entrega) antes de servir el catálogo |
| `tiendaRuleta.js` | Ruleta del día: limpia la configuración, sortea y arma el código (`formApi?action=ruletacfg/ruleta`) |

### Datos que no son código

| Archivo | Qué es |
|---|---|
| `data/agencias-shalom.json` | Catálogo de agencias Shalom |
| `data/agencias-olva.json` | 430 agencias Olva (413 con coordenadas, 25 departamentos) |
| `firestore.rules` | Solo entran los correos de la lista de administradores |
| `storage.rules` | Reglas de los archivos subidos |

---

## 4. Dónde viven los datos

```
panel/config                    configuración, etiquetas, couriers, papelera, salud
panel/shipments/items/{id}      un documento por pedido
panel/suppliers/items/{id}      proveedores
panel/tokens/items/{id}         links de cliente
panel/trash/items/{id}          papelera
panel/forms/configs/{id}        fotos del formulario
```

**Las escrituras usan `updateMask`** (`fsPatch` en `index.html`). Eso significa
que un PATCH toca **solo los campos enviados** y respeta el resto del documento.
Es la propiedad que evita que dos dispositivos se pisen mutuamente. **No la
pierdas al refactorizar.**

> Sin `updateMask`, un PATCH de Firestore **reemplaza el documento entero** y
> borra los campos que no mandaste.

---

## 5. A dónde vamos — las cuatro capas

El destino es un **monolito modular**: un solo despliegue, dividido por dentro
en módulos con fronteras declaradas. Regla única: **cada capa solo llama hacia
abajo, nunca hacia arriba.**

```
CAPA 4   index.html · formulario.html          solo estructura visual
   ↓
CAPA 3   pedidos/ ruta/ tracking/ agencias/    lo que hace el negocio
         compartir/ impresion/ avisos/ informes/
   ↓
CAPA 2   datos/                                lo único que habla con Firebase
   ↓
CAPA 1   dominio/                              reglas puras — compartido con functions/
```

**La capa 1 es la que más valor tiene.** Los módulos ES nativos funcionan igual
en el navegador y en Node, así que un solo `dominio/estados.js` lo pueden leer
el panel, el formulario **y las Cloud Functions**. Con eso desaparecen las reglas
duplicadas que hoy pueden desviarse entre sí (ver `INVARIANTES.md` § 5).

### Dónde caería cada cosa

```
dominio/     estados.js  telefono.js  codigo.js  shalom-lectura.js  texto.js
datos/       firestore.js  escritura.js  archivos.js  sesion.js
pedidos/     formulario.js  documentos.js  tarjeta.js  qr-mover.js  papelera.js
tracking/    consulta.js  aplicar.js  pantalla.js
ruta/ agencias/ compartir/ impresion/ avisos/ informes/
```

### La lógica para decidir dónde va algo

Cuatro preguntas **en orden**. La primera que dé "sí" manda:

1. ¿Funciona sin pantalla y sin internet? → `dominio/`
2. ¿Habla con Firebase o Storage? → `datos/`
3. ¿Pertenece a una función concreta del negocio? → esa carpeta
4. ¿Es solo estructura visual? → se queda en el `.html`

**Desempate — la prueba del cambio:** *"si mañana Shalom cambia sus estados,
¿cuántos archivos toco?"* Hoy: **13**. Después: **1**.

---

## 6. Reglas de trabajo

Estas cuatro son las que evitan volver al punto de partida:

1. **Se agrupa por lo que hace, no por lo que es.** Nada de `utils/`,
   `helpers/`, `common/`. Ahí es donde muere la cohesión — es exactamente cómo
   `config.js` llegó a tener nueve responsabilidades. Si algo "no encaja en
   ninguna carpeta", le falta su propia carpeta.

2. **La prueba del nombre.** Si el nombre del archivo no describe *todo* lo que
   hay dentro, hay que partirlo.

3. **Los errores se ven o no se atrapan.** Un `catch` que no avisa ni registra
   queda prohibido. Es el origen de casi toda la deuda de `DEUDA.md`.

4. **Nunca mover y editar en el mismo commit.** Un commit "mover" contiene solo
   cortar y pegar. Si una línea cambia, va en otro commit. Así el diff se
   revisa de un vistazo.

---

## 7. Cómo se verifica que un cambio no rompió nada

Como todo se publica en `window`, **el comportamiento externo del panel es
medible**: es la lista de nombres que hay en `window` con su tipo (unos 509
contando los del propio navegador), más el HTML que se pinta.

El procedimiento que se usó en el paso de `window.save`, y que conviene repetir
en cada movimiento de código:

1. Servir la versión **anterior** (`git archive HEAD`) y la **nueva** a la vez.
2. Abrir las dos y capturar: nombres de `window` con su tipo, número de botones,
   número de pestañas, y el HTML con los `<script>` quitados.
3. La regla: **0 nombres perdidos, 0 tipos cambiados, HTML visible idéntico.**

Un nombre que desaparece es un módulo que dejó de funcionar en silencio.

---

## 7-bis. El link de seguimiento: por qué no se adivina

El link que el cliente recibe por WhatsApp lleva un token, y ese token es lo
único que separa su pedido —nombre, dirección, documento— del resto del mundo.
La página es pública a propósito: obligar a alguien a iniciar sesión para ver
dónde está su paquete no es una opción.

**El fallo.** El token *era* `id_` + `Date.now()`. Eso no es un secreto: es un
número que avanza solo. Y `handleTrack` no tenía freno de peticiones, así que
nada impedía recorrer valores hasta dar con pedidos ajenos.

**No existe un servicio de Google para esto**, y conviene saberlo para no
buscarlo: Firebase Dynamic Links se apagó en agosto de 2025 y nunca sirvió
para esto; las Signed URLs de Cloud Storage solo firman archivos de un bucket;
Cloud Armor exige un balanceador de carga delante y se paga. Lo que hace
Google por dentro es lo mismo que hacemos aquí: pedirle bytes al generador
criptográfico. Son tres líneas y viven en `functions/enlaceSeguimiento.js`.

### Las tres rejas de `handleTrack`, en este orden

| # | Reja | Por qué en este sitio |
|---|---|---|
| 1 | **La forma** (`tipoDe`) | Lo que no parece token se rechaza **sin tocar Firestore**. Antes, `token=basura` costaba una lectura: el robot nos cobraba a nosotros cada intento |
| 2 | **El freno** (`formApi_track`, 120/min) | Antes de leer nada |
| 3 | **Buscar** | Token nuevo → consulta por campo. Token viejo → documento por id |

### Por qué 120/min y no 30

La página se refresca sola cada 30 s (2 peticiones/min por pestaña), y en Perú
Claro y Movistar meten miles de usuarios detrás de una misma IP pública
(CGNAT). Un freno de 30 habría **bloqueado clientes reales**: un autogol. Con
120 caben 60 pestañas desde una misma IP y aun así recorrer un día de
milisegundos le toma a un raspador medio año.

### Por qué el token nuevo lleva el prefijo `t1_`

Sin prefijo, un token al azar podría empezar por `id_` una vez cada 262.144. El
servidor lo tomaría por un id viejo, no encontraría el documento, y el cliente
vería "link no disponible" sin que nadie entendiera por qué. El prefijo lo hace
**imposible por construcción**, no improbable. El `1` es la versión: si un día
hace falta otro formato será `t2_`, y los `t1_` seguirán abriendo.

### La puerta trasera, y cómo se cierra

Un pedido nuevo guarda token al azar, pero **su id de documento sigue siendo
`id_` + el reloj** (cambiarlo obligaría a tocar el panel entero). Sin más, ese
pedido se abriría por su id adivinable igual que antes y el token sería
decoración. Por eso `aceptaLegado()`: un pedido **con** token solo se abre por
su token; uno **sin** token —los de ayer— se sigue abriendo por su id.

### Las dos familias de id, medidas antes de escribir la reja

Contadas sobre los **1197 pedidos reales** (30 sep 2026), no supuestas:

| Forma | Cuántos | |
|---|---|---|
| `id_#############` | 879 | 73% — `id_` + el reloj |
| `id_#############_xxxx` | 318 | 27% — …y cuatro caracteres más |

**Medir esto no fue un trámite.** El primer instinto fue exigir `id_` + 13
dígitos, que es lo que produce `Date.now()`. Habría rechazado las 318 del
segundo grupo: el 27% de los clientes con su link muerto, y sin enterarnos
hasta que alguno llamara. Por eso `LEGADO` solo exige el prefijo `id_`: aquí
el error caro es **rechazar de más**, porque lo que pase esa reja todavía
tiene que existir en la base de datos — aceptar de más no abre ninguna puerta.

### Lo que NO se arregla, dicho en voz alta

Los pedidos anteriores a este cambio siguen con link adivinable. Migrarlos
**rompería los más de mil links ya enviados por WhatsApp**, que es peor que el
problema. Se van entregando y quedando congelados solos.

Y el DNI sale recortado a 5 dígitos (`75162***`), no oculto: 5 de 8 dejan 1000
combinaciones. Eso **no** convierte el documento en un secreto; reduce lo que
se regala de un vistazo —una captura reenviada, alguien mirando la pantalla—.
Lo que de verdad protege el dato es que el link no se pueda adivinar. Se
enseña el **principio** y no el final porque en un DNI peruano los primeros
dígitos van ligados a época y lugar de emisión, o sea que son los más
deducibles; los últimos son los que más cuesta inferir.

## 7-ter. "Llévame a ese pedido" — una sola puerta

`irAlPedido(id)` en `index.html`. La usan el **botón Ver** de la campana
(`notify.js`) y **crear un pedido** (`config.js`). Antes eran dos caminos, y
uno estaba roto.

**El fallo (30 sep 2026).** Al guardar un pedido nuevo, el panel no saltaba a
él ni lo resaltaba. `config.js` hacía `setFilt(data.status)` esperando que
repintara, y luego buscaba la tarjeta en el DOM. Pero `setFilt` tiene una
optimización legítima:

```js
if (v === _filt) return;   // tocar el chip ya activo no reconstruye 1200 tarjetas
```

Si el filtro **ya** estaba en "NUEVO PEDIDO" —lo normal tras crear dos
pedidos seguidos— `setFilt` se salía por ahí y no repintaba. La tarjeta nunca
llegaba al DOM, `querySelector` devolvía null, y el resaltado hacía
`if(!c) return;`: se callaba.

**El error de fondo no es ese `return`.** Es que un camino dependía de un
**efecto secundario** de `setFilt` en vez de pedir el repintado que
necesitaba. El repintado ahora está garantizado porque `clearAdvSearch()`
llama a `render()` siempre, pase lo que pase con el filtro — esa era la pieza
que a `notify.js` sí le sobraba y al otro camino le faltaba.

**Por qué una sola puerta.** `notify.js` llevaba meses haciéndolo bien.
Mantener dos versiones de "llévame a ese pedido" garantiza que la que no se
usa a diario se pudra sin que nadie lo note — que es exactamente lo que pasó.

**Y ya no se calla.** Si la tarjeta no aparece tras tres intentos por frame,
se avisa, y se distinguen los dos casos porque tienen arreglos distintos: que
el pedido no exista es un problema de guardado; que exista y no se vea es de
filtro o de repintado.

**Reintentos por frame, no `setTimeout(250)`.** Con 1200 pedidos el repintado
puede tardar más que cualquier número elegido a ojo — y un número a ojo falla
justo en el equipo más lento, que es donde menos se prueba.

## 8. Documentos relacionados

| Documento | Para qué |
|---|---|
| `INVARIANTES.md` | Las reglas del negocio que no se deben romper sin querer |
| `DEUDA.md` | Los fallos conocidos y su estado |
| `PLAN-SEGURIDAD.md` | Auditoría de seguridad y producción |
| `plan-tracking-atomico.md` | Diseño del escritor atómico de tracking |

## Fase 3 (12/11/2026): código sin comentarios

El código va sin comentarios ni emojis. El porqué de cada decisión vive en
`docs/` (este archivo, SHALOM.md, INVARIANTES.md) y en `docs/notas-del-codigo.md`,
que guarda los comentarios que había, con su archivo y línea. Solo quedan las
directivas `/* global */` que pide ESLint y el aviso de licencia de Lucide.
En `functions/`, `require-jsdoc` y `valid-jsdoc` están apagadas, y un `catch`
vacío es válido. Los emojis de los textos de la interfaz se muestran como
iconos (panel/pantalla/iconos.js).

## Avisos, mis acciones y vistas (encabezado)
- `panel/pantalla/avisos.js` (siempre cargado, pequeño): botón 🔔, notificaciones
  arriba tipo WhatsApp (4,5 s, máximo 3, se cierran deslizando, se pausan con
  el mouse), registro de acciones y vistas, resumen «Mientras no estabas».
- `panel/pantalla/avisos-panel.js` (bajo demanda): pestañas Pendientes
  (reglas de `atencion.js`), Acciones y Vistas.
- Compartido en un documento `panel/bitacora` (campos `a` y `v`): se agrega con
  `appendMissingElements` (una escritura por ráfaga, sin leer antes) y se
  recorta a 40 con precondición `updateTime` cuando pasa de 70.
- Solo se anota como acción un cambio de etiqueta hecho dentro de los 5 s de
  un toque o tecla: los cambios automáticos de Shalom no se atribuyen a nadie.
- El Dashboard (`panel/pantalla/dashboard.js`) ahora se carga al abrirlo
  (doble toque en el logo o Ctrl+K).
