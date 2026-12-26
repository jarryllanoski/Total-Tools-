'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

module.exports = async ({bloque, ok}) => {
  bloque('Entrar: una sola carga y una sola revisión de cambios');
  {
    const init = E.trozo('index.html', 'let _initEnCurso = null;', 'window._trasEntrar = function(){');
    let cargas = 0, escuchas = 0, merges = 0;
    const w = {_nubeLista: false, _fbLoad: async () => { cargas++; await new Promise((r) => setTimeout(r, 20)); return {config: {name: 'X'}, shipments: [{id: 'a'}]}; },
      _mergeRemote: () => { merges++; w._nubeLista = true; }, _fbListen: () => { escuchas++; }};
    const ctx = vm.createContext({window: w, document: {getElementById: () => null}, setTimeout, lsGet: () => '0', _huboSuciosGuardados: false,
      _fbSaveWithRetry() {}, _avisar() {}, S: {shipments: [], suppliers: []}, console});
    vm.runInContext(init.replace(/const _initFirebase =/, 'var _initFirebase =') + ';this.ini=_initFirebase;', ctx);
    await Promise.all([ctx.ini(), ctx.ini(), ctx.ini()]);
    ok(cargas === 1 && merges === 1, '⚠️ aunque el inicio de sesión y la pantalla pidan la nube a la vez, se carga una sola vez (antes eran 2)');
    await ctx.ini();
    ok(cargas === 1, 'ya cargada, no vuelve a bajar todo');
    const nube = E.leerReal('panel/datos/nube.js');
    ok(/window\._fbListen = \(\) => \{\n\s*if\(window\._escuchando\) return;\n\s*window\._escuchando = true;/.test(nube), 'una sola revisión de cambios (antes podían quedar dos, el doble de lecturas)');
    ok(/const cfg = await fsGetCampos\(cfgPath\(\), \['ts', 'formTs'\]\);/.test(nube) && /mask\.fieldPaths=/.test(nube), 'cada revisión baja solo dos números, no la configuración entera');
    ok(escuchas >= 1, 'y arranca la revisión');
  }

  bloque('Conexión estable al entrar y salir');
  {
    const est = E.leerReal('panel/datos/estado.js');
    const ctx = {window: {}};
    vm.runInNewContext(est.slice(est.indexOf('const _fbEstado'), est.indexOf('window._mergeRemote')), ctx);
    const C = ctx.window._fbColor;
    ok(C('err', 1000) === null, 'un error suelto no pone el punto en rojo');
    ok(C('err', 2000).color === 'var(--red)', 'dos seguidos, sí');
    ok(C('ok', 3000).color === 'var(--green)' && C('err', 4000) === null, 'al volver a funcionar se reinicia');
    ok(C('err', 30000).color === 'var(--red)', 'si el error dura más de 20 s, también rojo');
    ok(/Sin internet/.test(C('offline', 1).titulo), 'sin internet tiene su propio aviso');
    const nube = E.leerReal('panel/datos/nube.js');
    ok(/await new Promise\(r => setTimeout\(r, 600\)\);\s*try\{ if\(window\._authEnsureToken\) await window\._authEnsureToken\(\); \}catch\(e\)\{\}/.test(nube),
       'al volver a la pestaña: espera que la red despierte y renueva la sesión antes de consultar');
    ok(/window\.addEventListener\('online', _volver\);/.test(nube), 'al recuperar internet consulta enseguida');
    const auth = E.leerReal('auth.js');
    ok(/if\(!_renovando\) _renovando = _refreshTokenUnaVez\(\)/.test(auth), 'la sesión se renueva una sola vez aunque varias partes la pidan a la vez');
    ok(/if\(r\.status === 429 \|\| r\.status >= 500\) return 'sin_red';/.test(auth), '⚠️ una caída momentánea de Google no te saca del panel');
  }
};
