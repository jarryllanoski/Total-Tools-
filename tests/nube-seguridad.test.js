'use strict';
const fs = require('fs');
const path = require('path');
const E = require('./_entorno.js');

module.exports = async ({bloque, ok}) => {
  bloque('Nube: menos lecturas y los índices que hacen falta');
  {
    const idx = E.leer('functions/index.js');
    ok(/where\("status", "!=", "FINALIZADO"\)/.test(idx) && /where\("status", "==", "FINALIZADO"\)\s*\.where\("shalomAvisos", ">", ""\)/.test(idx),
       'el barrido lee solo pedidos activos y los finalizados con avisos de Shalom por cancelar (no toda la historia cada 30 min)');
    ok(/lectura reducida no disponible, se lee todo/.test(idx) && /juntar\(await db\.collection\(SHIP_COL\)\.get\(\)\);/.test(idx), '⚠️ si el índice aún no está publicado, lee todo como antes: nunca deja de funcionar');
    const ix = JSON.parse(E.leer('firestore.indexes.json'));
    ok(ix.indexes.some((i) => i.collectionGroup === 'items' && i.fields.map((f) => f.fieldPath).join() === 'status,shalomAvisos'), 'índice compuesto status + shalomAvisos');
    const fw = E.leer('.github/workflows/firebase.yml');
    ok(/if: steps\.cambios\.outputs\.indices == 'true'\n\s*continue-on-error: true\n\s*run: firebase deploy --only firestore:indexes/.test(fw), 'los índices se publican solos cuando cambian');
  }

  bloque('Seguridad: lo que corre en la nube y lo que no');
  {
    ok(/match \/panel\/\{document=\*\*\} \{\s*allow read, write: if esAdmin\(\);/.test(E.leer('firestore.rules')), 'todo el panel (pedidos, bitácora, compras, stock) es solo de administradores');
    ok(/request\.auth\.token\.email_verified == true/.test(E.leer('firestore.rules')), 'solo correos verificados');
    const idx = E.leer('functions/index.js');
    ok((idx.match(/verifyIdToken\(bearer\[1\]\)/g) || []).length >= 2 && (idx.match(/shalomPuerta\.esAdminDe\(/g) || []).length >= 2, 'el servidor comprueba la sesión y la lista de administradores');
    const cliente = ['index.html', 'formulario.html', 'seguimiento.html', 'auth.js'].concat(E.modulosPanel());
    const conHost = cliente.filter((f) => /shalomapi|webnova/i.test(E.leerReal(f)));
    ok(conHost.length === 0, '⚠️ ningún archivo del navegador habla directo con Shalom (la clave vive solo en el servidor)' + (conHost.length ? ': ' + conHost.join(', ') : ''));
    const carpetas = ['panel', 'cliente'];
    const archivos = [];
    carpetas.forEach((c) => {
      (function rec(d) { fs.readdirSync(path.join(E.RAIZ, d)).forEach((n) => { const r = d + '/' + n; if (fs.statSync(path.join(E.RAIZ, r)).isDirectory()) rec(r); else if (/\.js$/.test(n)) archivos.push(r); }); })(c);
    });
    ok(!archivos.some((f) => /SHALOM_API_KEY|x-api-key/i.test(E.leerReal(f))), 'ningún archivo del navegador menciona la clave de Shalom');
    ok(/const SECRETOS = \[\s*"shalomClave",/.test(E.leer('functions/pedidoPublico.js')), 'la clave de recojo nunca sale en el seguimiento');
    ok(/ticketAuto\.decidir/.test(idx) && !/ticketAuto/.test(E.leerReal('panel/shalom/ticket.js')), 'el ticket automático corre en la nube; el navegador solo tiene el botón manual');
  }
};
