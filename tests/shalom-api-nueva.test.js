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
    ok(P.BASE === 'https://shalomapi.webnova.pe', '⚠️ la base es la de la API (shalomapi.webnova.pe), no la web de la documentación (shalom.webnova.pe, que bloquea Cloudflare)');
    const srv = E.leer('functions/shalomPuerta.js') + E.leer('functions/index.js') + E.leer('functions/cuentaShalom.js');
    ok(!/shalom-api\.lat/.test(srv), '⚠️ el servidor ya no nombra la API anterior');
    const f = conFetch(resp(200, {valid: true}));
    await P.llamar('validate', 'clave-de-prueba');
    f.restaurar();
    ok(f.urls[0] === 'https://shalomapi.webnova.pe/validate' && f.opciones[0].headers['x-api-key'] === 'clave-de-prueba',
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
    const EXTRA = ['detalle', 'historial', 'declaraciones', 'avisosVer', 'avisosEntregas'];
    const base = (lista) => lista.filter((x) => EXTRA.indexOf(x.de) < 0);
    ok(P.sondas({}).slice(-2).map((x) => x.de).join() === 'avisosVer,avisosEntregas', 'al final mide el estado de los avisos');
    const sinCuenta = base(P.sondas({}));
    ok(sinCuenta.map((x) => x.de).join() === 'validate,instanceList,agencies', 'sin cuenta guardada: valida la clave, lista las instancias y mira agencias');
    const conCuenta = base(P.sondas({shalomInstancia: {id: 'inst-12345678'}}));
    ok(conCuenta.map((x) => x.de).join() === 'validate,instanceList,instanceMe,trackingList,pendientes,agencies' && conCuenta[2].datos.instanceId === 'inst-12345678',
       'con cuenta: también mira su sesión');
    ok(base(P.sondas({shalomInstancia: {id: '../x'}})).length === 3, 'un id raro guardado no se manda');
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

  bloque('«Medir la API» también mide el rastreo, con una guía tuya');
  {
    const todo = P.sondas({shalomInstancia: {id: 'inst-12345678'}}, {guia: '102891097', codigo: 'wj3c'});
    const det = todo.find((x) => x.de === 'detalle');
    ok(det && det.datos.orderNumber === '102891097' && det.datos.orderCode === 'WJ3C' && todo.find((x) => x.de === 'historial').datos.page === 1,
       'con guía también mide el detalle, y con cuenta el historial (página 1)');
    const l = todo.filter((x) => ['detalle', 'historial', 'declaraciones', 'avisosVer', 'avisosEntregas'].indexOf(x.de) < 0);
    ok(l.map((x) => x.de).join() === 'validate,instanceList,instanceMe,track,trackLote,trackingList,pendientes,agencies', 'con guía: /track, el lote y la lista de seguimiento');
    ok(l[3].datos.orderNumber === '102891097' && l[3].datos.orderCode === 'WJ3C' && l[4].datos.envios.length === 1 && l[5].datos.per_page === '5',
       'una sola guía, y la lista con 5 filas (gasta lo mínimo)');
    ok(P.sondas({}, {guia: '12', codigo: 'x'}).filter((x) => x.de !== 'avisosVer' && x.de !== 'avisosEntregas').length === 3, 'una guía mal escrita no se manda');
    const lote = P.medida('trackLote', {ok: true, json: {results: [{numero: '102891097', estado: 'En destino'}]}}, {envios: [{numero: '102891097', codigo: 'WJ3C'}]});
    ok(lote.ok && lote.traduce === true, 'el lote se reconoce si vuelve un resultado por guía');
    ok(P.medida('trackLote', {ok: true, json: {nada: 1}}, {envios: [{numero: '102891097', codigo: 'WJ3C'}]}).traduce === false, 'y avisa si no');
    ok(P.medida('trackingList', {ok: true, json: {data: [{numero: '1'}]}}).traduce === true && P.medida('trackingList', {ok: true, json: {}}).traduce === false,
       'la lista se reconoce si trae filas');
    const c = E.leerReal('panel/shalom/shalom-cuenta.js');
    ok(/Shalom\.medir\(muestra && \(muestra\.trackingOrderNumber \|\| muestra\.shalomGuia\)/.test(c), 'el panel usa la guía de un pedido de Shalom que ya tengas');
    ok(/shalomPuerta\.medida\(lista\[i\]\.de, r6, lista\[i\]\.datos\)/.test(E.leer('functions/index.js')), 'el servidor pasa la guía a la medida');
  }

  bloque('«Medir la API» en Configuración');
  {
    const c = E.leerReal('panel/shalom/shalom-cuenta.js');
    ok(/class="medir-api" onclick="cuentaShalomMedir\(\)"/.test(c) && /await Shalom\.medir\(/.test(c), 'botón en Configuración → Shalom');
    ok(/escH\(txt\)/.test(c), 'el resultado se escapa antes de mostrarlo');
    ok(/return _pedir\(\{op: 'medirApi', datos: d\}\);/.test(E.leerReal('panel/shalom/shalom.js')), 'pide la operación al servidor');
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
  bloque('Rastreo nuevo: casos de borde');
  {
    const tt = P.traducirTrack;
    ok(tt({estado: 'En tránsito', etapas: {origen: {fecha: 'a'}, destino: {fecha: 'b'}}}).estado === 'En destino',
       '⚠️ si las etapas ya muestran destino, un texto más atrasado no hace retroceder');
    ok(tt({estado: 'En destino', entregado: 'false', ultima_fecha: 'u', etapas: {}}).estado === 'En destino',
       'entregado en TEXTO «false» no marca entregado');
    ok(tt({success: false, estado: 'En destino', etapas: {destino: {fecha: 'x'}}}).motivo === 'NO_ENCONTRADO',
       'success:false manda aunque traiga un estado');
    ok(tt({estado: 'En destino', orden: {destinatario: {nombre: 'Ana'}}, etapas: {destino: {fecha: 'x'}}}).recibio === null,
       'antes de entregar no hay «quién recibió», aunque la orden traiga destinatario');
    ok(tt({estado: 'Entregado', entregado: true, orden: {destinatario: {nombre: 'Ana', documento: '1'}}, etapas: {entregado: {fecha: 'x'}}}).recibio.nombre === 'Ana',
       'y al entregar sí');
    const env = [{numero: '102891097', codigo: 'WJ3C'}];
    ok(P.partirLote([{status: 404}], env)[0].motivo === 'NO_ENCONTRADO', 'un resultado con status 404 y sin texto de error también falla');
    ok(P.ultimaPagina({meta: {last_page: 0}}) === 1, 'una última página 0 se toma como 1');
    ok(P.deSeguimientoPro([{numero: '100000001', entregado: true}], '100000001').estado === 'Entregado', 'entregado:true en la lista nueva = Entregado');
    const idx = E.leer('functions/index.js');
    ok(/if \(rl && \(rl\.motivo === "PUERTA_CERRADA" \|\| rl\.motivo === "APAGADA"\)\) \{\s*cortado = rl\.motivo;\s*break;/.test(idx),
       'si la puerta se cierra o está apagada, el lote para y no sigue gastando');
  }

  bloque('Webhook nuevo: códigos y repetidos');
  {
    const A = require('../functions/avisosShalom.js');
    const ev = (code) => ({event: 'tracking.status_changed', data: {orderNumber: '102891097', orderCode: 'WJ3C', status: 'x', statusCode: code, statusAt: '2026-12-04T14:15:00+00:00'}});
    ok(A.leer(ev('IN_ORIGIN')).res.estado === 'En origen' && A.leer(ev('AT_ORIGIN')).res.pasos === 0 && A.leer(ev('IN_DELIVERY')).res.estado === 'En reparto',
       'acepta las variantes de código de origen y reparto');
    ok(A.leer(ev('AT_DESTINATION')).res.estado === 'En destino' && A.leer(ev('AT_DESTINATION')).codigo === 'WJ3C', 'el ejemplo de la documentación se aplica');
    ok(A.idDelEvento({'x-shalom-event-id': 'tracking.status_changed:abc123:2'}, {}) === 'ev_tracking_status_changed_abc123_2', 'el id del evento sale de la cabecera');
    ok(A.idDelEvento({}, {eventId: 'tracking.status_changed:abc123:2'}) === 'ev_tracking_status_changed_abc123_2', 'o del cuerpo');
    ok(A.idDelEvento({'x-shalom-event-id': '../../x y'}, {}) === '' && A.idDelEvento({}, {eventId: 'corto'}) === '' && A.idDelEvento(null, null) === '',
       'un id raro o corto no se usa (cae a la firma)');
    ok(A.idDelEvento({'x-shalom-event-id': ['tracking.a:b:1', 'otro']}, {}) === 'ev_tracking_a_b_1', 'si la cabecera viene repetida, toma la primera');
  }
  bloque('Registro y pendientes con la API nueva');
  {
    const f = [];
    const antes = global.fetch;
    global.fetch = async (url, o) => { f.push({url, o}); return {ok: true, status: 200, text: async () => '{"items":[]}'}; };
    try { await P.llamar('pendientes', 'k', {instanceId: 'inst-1', todas: false, completo: false, page: 9}); } finally { global.fetch = antes; }
    ok(JSON.parse(f[0].o.body).todas === true && JSON.parse(f[0].o.body).completo === true && Object.keys(JSON.parse(f[0].o.body)).join() === 'instanceId,todas,completo',
       'pendientes: todas las páginas y los items crudos de Shalom (los que sirven para reconocer un envío), siempre');
    const f2 = [];
    global.fetch = async (url, o) => { f2.push(o); return {ok: true, status: 200, text: async () => '{}'}; };
    let r;
    try { r = await P.llamar('pendientes', 'k', {instanceId: '../x'}); } finally { global.fetch = antes; }
    ok(r.motivo === 'SIN_DATO' && f2.length === 0, 'un id de cuenta raro no sale');
    ok(P.listaPendientes({items: [{a: 1}]}).length === 1 && P.listaPendientes({data: [{}, {}]}).length === 2 && P.listaPendientes([{}]).length === 1 &&
       P.listaPendientes({data: {items: [{}]}}).length === 1 && P.listaPendientes(null).length === 0, 'la lista de pendientes se encuentra en varias formas');
    const R = require('../functions/registroShalom.js');
    const crudo = [{service_order_guia_empresarial: '103100000', code_val: '1234', destination_station: {ter_id: 28}}];
    ok(R.buscarEnPendientes(crudo, {clave: '1234', destino: 28}).service_order_guia_empresarial === '103100000', 'reconoce el envío por clave y agencia (forma cruda)');
    ok(R.buscarEnPendientes([{guia: '103100001', clave: '5678', destino_id: 31}], {clave: '5678', destino: 31}).guia === '103100001',
       'y con nombres simples (clave, destino_id)');
    ok(R.buscarEnPendientes([{guia: '1', clave: '5678', destino: {ter_id: 31}}], {clave: '5678', destino: 31}).guia === '1', 'o destino como objeto');
    ok(R.buscarEnPendientes([{guia: '3', clave: '5678', destino: 31}], {clave: '5678', destino: 31}).guia === '3', 'o destino como número suelto');
    const idx = E.leer('functions/index.js');
    ok(/m\.lista = \(pr && pr\.ok\) \? shalomPuerta\.listaPendientes\(pr\.json\) : null;/.test(idx),
       '⚠️ «¿sigue pendiente?» usa la lista ya encontrada (con la respuesta cruda, una lista dentro de «items» se leía como vacía)');
    ok(/\(j\) => shalomPuerta\.traducirCon\("dni", j, \{dni: dni\}\)\);/.test(idx) && /shalomPuerta\.traducirCon\(destino, r\.json, paso\.datos\)/.test(idx),
       'el formulario público y el panel comprueban que el DNI devuelto sea el pedido');
    ok(R.buscarEnPendientes([{guia: '1', clave: '5678', destino_id: 31}, {guia: '2', clave: '5678', destino_id: 31}], {clave: '5678', destino: 31}) === null,
       '⚠️ si hay dos iguales, no elige ninguno');
    ok(R.guiaDe({success: true, data: {numero: '103100002', codigo: 'AB12', quote: 12.5}}).guia === '103100002', 'el registro reconoce la guía devuelta como «numero»');
    ok(R.enPendientes([{numero: '1'}, {guia: '103100003'}], '103100003') === true, 'y sabe si una guía sigue pendiente');
    const reg = P.PERMITIDAS.register;
    ok(reg.ruta === '/account/register' && reg.soloServidor && ['instanceId', 'origen', 'destino', 'documento', 'name', 'firstname', 'lastname', 'phone', 'content', 'clave']
      .every((k) => reg.cuerpoCampos.includes(k)) && !reg.cuerpoCampos.includes('aereo'), 'registrar: los campos obligatorios de la documentación; terrestre por defecto (sin aéreo)');
    const srv = E.leer('functions/index.js');
    ok(/simulacro: cfgDoc\.shalomRegistroSimulacro !== false/.test(srv), 'el registro sigue en modo prueba hasta que lo apagues');
  }

  bloque('Agencias y DNI con la API nueva');
  {
    const a = P.traducirAgencias({success: true, data: [{ter_id: 28, nombre: 'Arequipa Centro', departamento: 'AREQUIPA', provincia: 'AREQUIPA', zona: 'CERCADO',
      direccion: 'Av. 1', telefono: '999', hora_atencion: '8-6', latitud: '-16.4', longitud: '-71.5'}, null, {nombre: 'sin id'}]});
    ok(a.ok && a.total === 1 && a.sinId === 2 && a.agencias[0].distrito === 'CERCADO' && a.agencias[0].horario === '8-6', 'el catálogo sale con el mismo formato para el mapa');
    ok(P.traducirAgencias({data: [null]}).motivo === 'FORMATO_DESCONOCIDO', 'sin ninguna agencia válida no se reemplaza el catálogo');
    const m = P.medida('pendientes', {ok: true, json: {items: [{service_order_guia_empresarial: '103100000'}]}}, {});
    ok(m.traduce === true && !/103100000/.test(JSON.stringify(m)), 'medir pendientes: forma sí, guías no');
    const l = P.sondas({}, {dni: '12345678'});
    ok(l.some((x) => x.de === 'dni' && x.datos.dni === '12345678') && !P.sondas({}, {dni: '123'}).some((x) => x.de === 'dni'), 'mide el DNI solo con uno de 8 dígitos');
    const c = E.leerReal('panel/shalom/shalom-cuenta.js');
    ok(/muestra && muestra\.dni\)/.test(c), 'usa el DNI del mismo pedido de ejemplo');
  }
  bloque('Cuando la protección de la API (Cloudflare) bloquea');
  {
    const PAG = '<!DOCTYPE html>\n<!--[if lt IE 7]> <html class="no-js ie6 oldie" lang="en-US"> <![endif]-->\n<head><title>Attention Required! | Cloudflare</title></head>' +
      '<body><h1>Sorry, you have been blocked</h1><span>Error 1010</span> <span>Cloudflare Ray ID: <strong>8f1a2b3c4d5e6f70</strong></span></body></html>';
    const antes = global.fetch;
    const visto = [];
    global.fetch = async (u, o) => { visto.push(o); return {ok: false, status: 403, text: async () => PAG}; };
    let r;
    try { r = await P.llamar('validate', 'clave-de-prueba'); } finally { global.fetch = antes; }
    ok(r.ok === false && r.motivo === 'CORTAFUEGOS' && r.http === 403, '⚠️ un 403 con página web de bloqueo es CORTAFUEGOS, no «tu clave no sirve»');
    ok(/Cloudflare bloqueó la petición \(error 1010\): Attention Required! \| Cloudflare · Ray ID 8f1a2b3c4d5e6f70/.test(r.detalle) && !/<html|DOCTYPE/i.test(r.detalle),
       'el detalle dice el código y el Ray ID (lo que necesita quien administra la API), sin el HTML');
    ok(visto[0].headers['User-Agent'] === P.AGENTE && /^TotalToolsPanel\/1\.0/.test(P.AGENTE) && /application\/json/.test(visto[0].headers.Accept),
       'cada petición se identifica (User-Agent propio y Accept), en vez de salir como «node»');
    ok(visto[0].headers['x-api-key'] === 'clave-de-prueba' && !('x-api-key' in P.cabeceras('')), 'la clave solo va cuando corresponde');
    global.fetch = async () => ({ok: false, status: 403, headers: {get: () => ''}, text: async () => PAG, arrayBuffer: async () => Buffer.from(PAG)});
    let d;
    try { d = await P.descargarDoc('k', {orderNumber: '101035310', instanceId: '5f0c7a2e-1b3d-4c9e-8a7f-2d6b9e1c4a30'}, 'rotulo'); } finally { global.fetch = antes; }
    ok(d.motivo === 'CORTAFUEGOS' && /Ray ID/.test(d.detalle), 'también al bajar el ticket o el rótulo');
    ok(P.paginaDeBloqueo('{"a":1}') === null && P.paginaDeBloqueo('<html><title>Error</title></html>').cloudflare === false, 'solo una página web es bloqueo; sin rastros de Cloudflare se dice «página web»');
    global.fetch = async () => ({ok: true, status: 200, text: async () => '<html>x</html>'});
    try { r = await P.llamar('validate', 'k'); } finally { global.fetch = antes; }
    ok(r.motivo === 'FORMATO_DESCONOCIDO', 'un 200 con HTML no es bloqueo: es una respuesta rara');
    ok(require('../functions/interruptor.js').MOTIVOS_DE_SERVICIO.includes('CORTAFUEGOS'), 'el bloqueo cuenta para pausar la puerta (no se insiste contra un muro)');
    ok(/CORTAFUEGOS: +'La protección \(Cloudflare\) de la API bloqueó la consulta/.test(E.leerReal('panel/shalom/shalom.js')), 'el panel lo explica en palabras');
  }
  bloque('Dirección correcta y tiempos según la operación');
  {
    ok(P.BASE === 'https://shalomapi.webnova.pe' && !/shalom\.webnova\.pe/.test(E.leer('functions/shalomPuerta.js')), 'la API vive en shalomapi.webnova.pe');
    ok(P.esperaDe('trackLote') === 100000 && P.esperaDe('register') === 60000 && P.esperaDe('instanceLogin') === 60000 &&
       P.esperaDe('track') === 20000 && P.esperaDe('validate') === 20000 && P.esperaDe('inventada') === 20000 && P.ESPERA_DOC_MS === 60000,
       'lote 100 s, registro, entrar y documentos 60 s (pasan por reCAPTCHA); lo demás 20 s');
    const antes = AbortSignal.timeout;
    const pedidos = [];
    AbortSignal.timeout = (ms) => { pedidos.push(ms); return antes.call(AbortSignal, ms); };
    const f = conFetch(resp(200, {results: []}));
    try { await P.llamar('trackLote', 'k', {envios: []}); await P.llamar('track', 'k', {orderNumber: '102891097', orderCode: 'WJ3C'}); } finally { f.restaurar(); AbortSignal.timeout = antes; }
    ok(pedidos[0] === 100000 && pedidos[1] === 20000, 'cada llamada espera lo suyo');
    const idx = E.leer('functions/index.js');
    ok(/if \(Date\.now\(\) - arranque \+ shalomPuerta\.esperaDe\("trackLote"\) > TOPE_MS\) \{/.test(idx),
       '⚠️ los horarios no empiezan un lote que no alcanzaría a terminar antes del límite de la función');
  }

  bloque('Errores 422: qué campo falló, en palabras');
  {
    ok(P.textoDeError({detail: [{loc: ['body', 'numero'], msg: 'Field required', type: 'missing'}, {loc: ['query', 'instanceId'], msg: 'Invalid', type: 'x'}]}, 'crudo') ===
       'numero: Field required; instanceId: Invalid', 'la lista «detail» se resume por campo');
    ok(P.textoDeError({detail: 'Instancia no encontrada'}, '') === 'Instancia no encontrada' && P.textoDeError({message: 'm'}, '') === 'm' &&
       P.textoDeError(null, 'texto') === 'texto', 'y acepta un texto suelto, message o la respuesta cruda');
    const f = conFetch(resp(422, {detail: [{loc: ['body', 'codigo'], msg: 'String should match pattern', type: 'string_pattern_mismatch'}]}));
    let r;
    try { r = await P.llamar('track', 'k', {orderNumber: '102891097', orderCode: 'WJ3C'}); } finally { f.restaurar(); }
    ok(r.motivo === 'PETICION_INVALIDA' && r.detalle === 'codigo: String should match pattern', 'llega al panel como «codigo: …», no como JSON');
    const g = conFetch(resp(404, {detail: 'Instancia no encontrada'}));
    try { r = await P.llamar('instanceMe', 'k', {instanceId: 'vieja-12345678'}); } finally { g.restaurar(); }
    ok(r.motivo === 'SIN_INSTANCIA_VALIDA', 'un 404 con detail de instancia sigue reconociéndose');
  }
};
