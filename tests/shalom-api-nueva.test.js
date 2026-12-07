'use strict';
const E = require('./_entorno.js');
const P = require('../functions/shalomPuerta.js');

function conFetch(respuesta) {
  const visto = {urls: [], opciones: []};
  const antes = global.fetch;
  global.fetch = async (url, opciones) => {
    visto.urls.push(url); visto.opciones.push(opciones);
    return typeof respuesta === 'function' ? respuesta(url) : respuesta;
  };
  visto.restaurar = () => { global.fetch = antes; };
  return visto;
}
const resp = (status, cuerpo) => ({ok: status >= 200 && status < 300, status,
  text: async () => (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo))});

module.exports = async ({bloque, ok}) => {
  bloque('API nueva: dirección y clave');
  {
    ok(P.BASE === 'https://shalom.webnova.pe', 'la base es https://shalom.webnova.pe');
    const srv = E.leer('functions/shalomPuerta.js') + E.leer('functions/index.js') + E.leer('functions/cuentaShalom.js');
    ok(!/shalom-api\.lat/.test(srv), '⚠️ el servidor ya no nombra la API anterior');
    const f = conFetch(resp(200, {valid: true}));
    await P.llamar('validate', 'clave-de-prueba');
    f.restaurar();
    ok(f.urls[0] === 'https://shalom.webnova.pe/validate' && f.opciones[0].headers['x-api-key'] === 'clave-de-prueba',
       'la clave va en la cabecera x-api-key, como pide la documentación');
    ok(/defineSecret\("SHALOM_API_KEY"\)/.test(E.leer('functions/index.js')), 'y sale de Secret Manager (SHALOM_API_KEY), nunca del código');
  }

  bloque('/validate: se entiende con varias formas, y nunca ok sin dato');
  {
    const casos = [
      [{valid: true, limit: 1000, currentUsage: 10, remaining: 990}, 990],
      [{success: true, data: {limit: 500, usage: 100}}, 400],
      [{valid: true, plan: {monthly_limit: 50}, usage: {used: 5}}, 45],
      [{active: true, message: 'ok'}, null],
    ];
    casos.forEach(([j, restante]) => {
      const t = P.traducirValidate(j);
      ok(t.ok === true && t.restante === restante, 'se entiende ' + JSON.stringify(j).slice(0, 60) + ' → quedan ' + restante);
    });
    ok(P.traducirValidate({valid: false}).motivo === 'BLOQUEADO' && P.traducirValidate({success: false}).motivo === 'BLOQUEADO',
       'clave inválida o vencida: BLOQUEADO');
    ['', null, [], {}, {valid: 'si'}, {message: 'hola'}].forEach((x) => {
      ok(P.traducirValidate(x).motivo === 'FORMATO_DESCONOCIDO', 'sin un sí o un no claro, no se afirma: ' + JSON.stringify(x));
    });
    ok(P.traducirValidate({valid: true, limit: null}).ilimitado === true, 'límite nulo = plan sin límite');
  }

  bloque('«Medir la API»: solo nombres de campos, ningún dato');
  {
    const sinCuenta = P.sondas({});
    ok(sinCuenta.map((x) => x.de).join() === 'validate,instanceList', 'sin cuenta guardada: valida la clave y lista las instancias');
    const conCuenta = P.sondas({shalomInstancia: {id: 'inst-12345678'}});
    ok(conCuenta.map((x) => x.de).join() === 'validate,instanceList,instanceMe' && conCuenta[2].datos.instanceId === 'inst-12345678',
       'con cuenta: también mira su sesión');
    ok(P.sondas({shalomInstancia: {id: '../x'}}).length === 2, 'un id raro guardado no se manda');
    const m = P.medida('instanceList', {ok: true, json: {instances: [{instanceId: 'abc-123', username: 'maria@ejemplo.pe', isLoggedIn: true}]}});
    const txt = JSON.stringify(m);
    ok(m.ok && m.traduce === true && /username\\?":\\?"string/.test(txt) && !/maria@ejemplo|abc-123/.test(txt),
       '⚠️ la medida dice la forma (username: string) sin el correo ni el id');
    ok(P.medida('validate', {ok: true, json: {cosa: 1}}).traduce === false, 'y avisa cuando una respuesta NO se entiende');
    const malo = P.medida('validate', {ok: false, motivo: 'BLOQUEADO', http: 401, detalle: 'clave sk_live_ABCDEF123 vencida'});
    ok(malo.ok === false && malo.http === 401 && malo.detalle.indexOf('sk_live_ABCDEF123') < 0, 'un error se informa con la clave tapada');
    const srv = E.leer('functions/index.js');
    ok(/if \(paso\.orquestar === "medirApi"\)/.test(srv) && /_porLaPuerta\(lista\[i\]\.de, lista\[i\]\.datos, true\)/.test(srv),
       'el servidor mide con la puerta en modo diagnóstico (no cuenta como fallo del servicio)');
    ok(P.ORQUESTADAS.medirApi === true, 'medirApi es una operación del servidor, para administradores');
  }

  bloque('«Medir la API» en Configuración');
  {
    const c = E.leerReal('panel/shalom/shalom-cuenta.js');
    ok(/class="medir-api" onclick="cuentaShalomMedir\(\)"/.test(c) && /Shalom\.medir\(\)/.test(c), 'botón en Configuración → Shalom');
    ok(/escH\(txt\)/.test(c), 'el resultado se escapa antes de mostrarlo');
    ok(/medir: function \(\) \{ return _pedir\(\{op: 'medirApi'\}\); \}/.test(E.leerReal('panel/shalom/shalom.js')), 'pide la operación al servidor');
    const vm = require('vm');
    const ctx = vm.createContext({window: {}, Shalom: {textoMotivo: (x) => 'motivo ' + x}});
    vm.runInContext(c.slice(c.indexOf('function _medidaTexto'), c.indexOf('async function cuentaShalomMedir')) + ';this.f=_medidaTexto;', ctx);
    ctx.window.Shalom = ctx.Shalom;
    const t = ctx.f({ok: true, medidas: [{de: 'validate', ok: true, traduce: true, forma: {valid: 'boolean'}}, {de: 'instanceMe', ok: false, http: 404, motivo: 'SIN_INSTANCIA_VALIDA'}]});
    ok(/validate: se entiende/.test(t) && /"valid": "boolean"/.test(t) && /instanceMe: error 404 SIN_INSTANCIA_VALIDA/.test(t), 'texto listo para copiar y enviar');
  }

  bloque('Cuenta de Shalom con la clave nueva: se reconecta sola');
  {
    const C = require('../functions/cuentaShalom.js');
    const r = await C.estado({estado: async () => ({ok: false, motivo: 'SIN_INSTANCIA_VALIDA'})}, {idGuardado: 'vieja-12345678', hayCredenciales: true});
    ok(r.ok === true && r.conectada === false && r.motivo === 'NO_EXISTE', 'la instancia de la clave anterior figura como «ya no existe»');
    const panel = E.leerReal('panel/shalom/shalom-cuenta.js');
    ok(/const caida = r && r\.hayCredenciales && r\.motivo !== 'SIN_RED';/.test(panel) && /return _cuentaConectar\('', '', true\);/.test(panel),
       'y el panel reconecta solo con las credenciales guardadas (crea la instancia en la clave nueva)');
    const v = {crear: 0, entrar: 0};
    const deps = {
      listar: async () => ({ok: true, instancias: []}),
      crear: async () => { v.crear++; return {ok: true, json: {instanceId: 'nueva-1234'}}; },
      entrar: async () => { v.entrar++; return {ok: true, json: {}}; },
      estado: async () => ({ok: true, sesion: {conectada: true}}),
      guardarCuenta: async (id) => { v.id = id; },
    };
    const k = await C.conectar(deps, {usuario: 'demo@ejemplo.pe', clave: 'x', idGuardado: 'vieja-12345678'});
    ok(k.ok && k.id === 'nueva-1234' && v.crear === 1 && v.entrar === 1 && v.id === 'nueva-1234', 'crea una, entra y guarda el id nuevo');
    ok(!/shalom-api\.lat/.test(E.leer('functions/cuentaShalom.js')), 'los mensajes ya no nombran la API anterior');
  }
};
