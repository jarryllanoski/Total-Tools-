# Guardia: apagado, modo bajo ataque y límites

- Interruptor en `panel/seguridad` (`modo`: normal | ataque | apagado, `motivo`,
  `t`, `u`). Se cambia desde Configuración → 🛡 Seguridad (módulo `seguridad`).
  El servidor lo lee con `guardia.cacheado` (como mucho 1 lectura cada 20 s por
  instancia); si la lectura falla, sigue en normal.
- **Apagado**: `formApi` (todas las acciones), `agenciasOlva` y `olvaListar`
  responden 503 `{status: "mantenimiento"}`. Lo de administradores
  (`shalomPuerta`, `extraerComprobante`, `barridoAhora`) sigue funcionando.
- **Bajo ataque**: límites por IP ×0,25 (mínimo 1) y App Check obligatorio en
  `create`, `reniec` y `agencias` (lo mismo que envía `cliente/comun.js`).
- Siempre: cuerpo máximo 256 KB (413); tope global de 40 pedidos nuevos por hora
  (`panel/guardia/items/crear_<hora>`, solo cuenta links válidos) con alerta en
  `panel/seguridad.alerta`; `olvaListar` con freno por IP y listado en memoria
  6 h; el DNI frena si el contador falla (`cerrado: true`).
- Cuentas: solo los 2 correos de `ADMINS`. `limpiezaCuentas` borra cada 30 min
  cualquier otra cuenta; el panel rechaza otros correos (huella SHA-256 en
  `auth.js`). En la consola: registro desactivado y protección de enumeración.
- No indexar: `robots.txt` (Disallow: /), `X-Robots-Tag: noindex` en Hosting,
  `noindex` en las páginas, `Referrer-Policy: no-referrer` en seguimiento.
- Inyección: no hay SQL; Firestore usa rutas validadas (`ID_RE`, tokens
  `t1_…`) y todo texto del cliente se limpia en el servidor y se escapa al
  mostrarlo.

## Pasos manuales recomendados (consola de Google Cloud)
1. Facturación → Presupuestos y alertas: alerta al 50 %, 90 % y 100 %.
2. Firebase → App Check: revisar las métricas antes de pasar a «aplicar».
