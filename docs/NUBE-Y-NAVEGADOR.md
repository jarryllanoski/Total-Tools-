# Qué corre en la nube y qué en el navegador

| En la nube (Functions, Firestore, Storage) | En el navegador |
|---|---|
| Claves de Shalom (Secret Manager) y todas las llamadas a Shalom | Pantallas, filtros y búsqueda |
| Registrar, rastrear, ticket manual y **ticket automático** | Armar el mensaje de WhatsApp |
| Barrido programado cada 30 min y avisos (webhook) de Shalom | Leer listas de stock (Excel/PDF) |
| Opiniones públicas, garantías, seguimiento del cliente | Impresión de etiquetas |
| Reglas: `panel/**` y `stock/` solo administradores verificados | Copia local (IndexedDB) para abrir rápido |

## Carga y conexión
- Al entrar hay **una sola** carga y **una sola** revisión de cambios
  (`_initFirebase` con candado; `_fbListen` una vez).
- La revisión lee solo `ts` y `formTs` de la configuración (máscara de campos).
- Al volver a la pestaña espera 0,6 s, renueva la sesión y consulta.
- La renovación de sesión es única aunque la pidan varias partes; un 429/5xx
  de Google se trata como «sin red» y no expulsa.
- El punto de la nube se pone rojo solo tras 2 fallas o 20 s.

## Ticket automático (`functions/ticketAuto.js`)
- Se intenta cuando Shalom muestra un estado del paquete (aviso o barrido).
- Candado en transacción (`ticketAuto.en`), una sola vez si sale bien,
  «por dejar» espera al siguiente estado, errores hasta 3 con 25 min entre
  intentos, «vencida» se detiene y sale en Pendientes.

## Lecturas
- El barrido lee pedidos activos y finalizados con avisos de Shalom por
  cancelar (índice `status + shalomAvisos`); si el índice no existe aún, lee
  todo como antes.

## Redis
No se usa: Memorystore cuesta desde ~US$35–50/mes y pide conector de VPC. Con
el volumen de la tienda alcanzan la memoria de las Functions, Firestore y los
trabajos programados.

## Riesgo conocido
La sesión se guarda en el navegador y la CSP permite `unsafe-inline` por los
`onclick` del HTML. Lo mitigan el escapado de todo texto (probado) y la lista
de administradores. Quitar los `onclick` en línea queda como trabajo futuro.
