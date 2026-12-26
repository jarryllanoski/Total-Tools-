'use strict';
const crypto = require('crypto');
const E = require('./_entorno.js');
const CP = require('../functions/cuentasPermitidas.js');

module.exports = async ({bloque, ok}) => {
  const admins = (E.leer('functions/index.js').match(/const ADMINS = \[([\s\S]*?)\];/)[1].match(/"([^"]+)"/g) || []).map((x) => x.slice(1, -1).toLowerCase());

  bloque('Solo los 2 correos del panel: limpieza en el servidor');
  {
    const lista = ['a.demo@x.com', 'B.Demo@x.com'];
    const us = [{uid: '1', email: 'a.demo@x.com'}, {uid: '2', email: 'b.demo@x.com'}, {uid: '3', email: 'intruso@x.com'}, {uid: '4'}, {uid: '5', email: ' A.DEMO@x.com '}];
    ok(CP.sobrantes(us, lista).join() === '3,4', 'borra cualquier cuenta que no sea de la lista (también sin correo); nunca las tuyas');
    ok(CP.sobrantes(us, []).length === 0 && CP.sobrantes(us, ['sin-arroba']).length === 0, '⚠️ si la lista viniera vacía no borra nada (no te deja fuera)');
    const borradas = []; let registro = 0;
    const auth = {listUsers: async (n, p) => (p ? {users: [{uid: '9', email: 'otro@x.com'}]} : {users: us, pageToken: 'p2'}), deleteUsers: async (l) => { borradas.push(...l); return {successCount: l.length}; }};
    const r = await CP.limpiar(auth, lista, async (n) => { registro = n; });
    ok(r.revisadas === 6 && r.borradas === 3 && borradas.join() === '3,4,9' && registro === 3, 'revisa todas las páginas de cuentas, borra y lo anota');
    const idx = E.leer('functions/index.js');
    ok(/exports\.limpiezaCuentas = onSchedule\(\{\n  schedule: "every 30 minutes"/.test(idx) && /cuentasPermitidas\.limpiar\(getAuth\(\), ADMINS,/.test(idx), 'corre sola cada 30 minutos con la misma lista del servidor');
  }

  bloque('Solo los 2 correos del panel: el panel rechaza a cualquier otro');
  {
    const a = E.leerReal('auth.js');
    const huellas = (a.match(/var PERMITIDOS = \[([^\]]+)\]/)[1].match(/'([0-9a-f]{64})'/g) || []).map((x) => x.slice(1, -1));
    ok(huellas.length === 2 && admins.length === 2 && admins.every((m) => huellas.indexOf(crypto.createHash('sha256').update(m).digest('hex')) >= 0), 'las 2 huellas del panel son exactamente los 2 correos del servidor');
    ok(!admins.some((m) => a.indexOf(m) >= 0), '⚠️ los correos no aparecen escritos en el código público (solo su huella)');
    ok(/if\(d\.idToken && !\(await _correoPermitido\(d\.email\)\)\)\{\n        await _rechazarCuenta\(d\);/.test(a) && /if\(d\.idToken && !\(await _correoPermitido\(d\.email \|\| email\)\)\)\{/.test(a), 'Google y contraseña: otro correo no entra');
    ok(/if\(d && d\.idToken && d\.isNewUser\) await fetch\('https:\/\/identitytoolkit\.googleapis\.com\/v1\/accounts:delete/.test(a), 'si la cuenta se acaba de crear, se borra en el acto');
    ok(/_correoPermitido\(guardado\) : true\)\.then\(function\(ok\)\{ if\(!ok\) _clearSession\(true\); \}\)/.test(a), 'una sesión guardada de otro correo se cierra al abrir');
    ['firestore.rules', 'storage.rules'].forEach((f) => {
      const t = E.leer(f);
      ok(/request\.auth\.token\.email_verified == true/.test(t) && admins.every((m) => t.toLowerCase().indexOf("'" + m + "'") >= 0), f + ': solo esos 2 correos verificados leen o escriben');
    });
  }
};
