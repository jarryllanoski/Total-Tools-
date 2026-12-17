'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const P = require('../functions/shalomPuerta.js');
const L = require('../functions/loteDocs.js');
const T = require('../functions/ticketShalom.js');

const INST = '5f0c7a2e-1b3d-4c9e-8a7f-2d6b9e1c4a30';
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200, 32)]);

function resp(status, cuerpo, cab) {
  const b = Buffer.isBuffer(cuerpo) ? cuerpo : Buffer.from(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo));
  const h = Object.assign({}, cab || {});
  return {ok: status >= 200 && status < 300, status, headers: {get: (k) => (h[k.toLowerCase()] !== undefined ? h[k.toLowerCase()] : null)},
    text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)};
}

function conFetch(lista) {
  const visto = [];
  const antes = global.fetch;
  global.fetch = async (url, op) => { visto.push({url, op}); return lista.shift(); };
  visto.restaurar = () => { global.fetch = antes; };
  return visto;
}

const hoy = () => new Date().toISOString();

function jalar(pedido, datos, desc, extra) {
  const v = {};
  return T.jalar(Object.assign({pedidoId: 'id_1', tipo: 'comprobante'}, datos), Object.assign({
    leerPedido: async () => pedido,
    instancia: async () => 'inst-del-servidor',
    descargar: async (dd, cual) => { v.pedido = dd; v.cual = cual; return desc; },
    subir: async (ruta, bytes, tipo) => { v.subido = {ruta, tipo}; return 'https://firebasestorage.googleapis.com/c?alt=media&token=t'; },
    guardar: async (c) => { v.guardado = c; },
    ahora: () => Date.now(),
  }, extra || {})).then((x) => Object.assign(v, {r: x}));
}

module.exports = async ({bloque, ok}) => {
  bloque('Comprobante de Shalom: la llamada a la API');
  {
    let v = conFetch([resp(200, PDF, {'content-type': 'application/pdf'})]);
    let r;
    try { r = await P.descargarDoc('CLAVE', {orderNumber: '101035310', instanceId: INST}, 'comprobante'); } finally { v.restaurar(); }
    ok(v[0].url === 'https://shalomapi.webnova.pe/comprobante?instanceId=' + INST + '&guia=101035310&formato=pdf' &&
       v[0].op.method === 'GET' && v[0].op.headers['x-api-key'] === 'CLAVE',
       'GET /comprobante por la guía, en PDF, con la clave en la cabecera');
    ok(r.ok && r.tipo === 'application/pdf', 'devuelve el PDF');
    v = conFetch([resp(200, PDF, {})]);
    try { await P.descargarLoteDocs('K', {instanceId: INST, guias: ['101035310', '93972666']}, 'comprobante'); } finally { v.restaurar(); }
    const cuerpo = JSON.parse(v[0].op.body);
    ok(v[0].url === 'https://shalomapi.webnova.pe/comprobante/batch' && cuerpo.formato === 'pdf' &&
       cuerpo.guias.join() === '101035310,93972666' && Object.keys(cuerpo).length === 3,
       'en lote: POST /comprobante/batch con las guías y formato=pdf (un solo PDF, no ZIP)');
    ok(P.loteMaxDe('comprobante') === 5 && P.loteMaxDe('rotulo') === 10 && P.loteMaxDe('ticket') === 10,
       'comprobantes de 5 en 5 (cada uno lleva su reCAPTCHA); rótulos y tickets siguen de 10');
    const seis = Array.from({length: 6}, (_, i) => String(101035300 + i));
    v = conFetch([]);
    try { r = await P.descargarLoteDocs('K', {instanceId: INST, guias: seis}, 'comprobante'); } finally { v.restaurar(); }
    ok(r.motivo === 'SIN_DATO' && /entre 1 y 5/.test(r.detalle) && v.length === 0, 'más de 5 comprobantes: no se llama');
    v = conFetch([resp(200, PDF, {})]);
    try { r = await P.descargarLoteDocs('K', {instanceId: INST, guias: seis.slice(0, 5)}, 'comprobante'); } finally { v.restaurar(); }
    ok(r.ok && v.length === 1, 'con 5 sí');
  }

  bloque('Comprobante de Shalom: se guarda en el pedido');
  {
    const ped = {courier: 'ENCOMIENDA SHALOM', shalomGuia: '101035310', status: 'EN CAMINO', shalomRegistradoEn: hoy(), trackingStatus: 'EN TRANSITO'};
    let v = await jalar(ped, {orderNumber: '101035310'}, {ok: true, bytes: PDF, tipo: 'application/pdf'});
    ok(v.r.ok && v.cual === 'comprobante' && v.pedido.instanceId === 'inst-del-servidor', 'pide el comprobante con la cuenta del servidor');
    ok(v.subido.ruta === 'shipments/id_1/comprobante-shalom.pdf', 'se sube a la carpeta del pedido');
    const d = v.guardado && v.guardado.docComprobanteShalom;
    ok(d && Object.keys(v.guardado).join() === 'docComprobanteShalom', 'y se apunta aparte (docComprobanteShalom), sin tocar ticket, rótulo ni la boleta de la tienda');
    ok(d.guia === '101035310' && d.n === 'comprobante-shalom.pdf' && d.origen === 'shalom' && d.storage === true, 'recuerda de qué guía es');
    v = await jalar(ped, {orderNumber: '999999999'}, {ok: true, bytes: PDF, tipo: 'application/pdf'});
    ok(!v.r.ok && v.r.motivo === 'SIN_DATO' && !v.pedido, '⚠️ solo de la guía guardada en el pedido');
    v = await jalar({courier: 'DELIVERY', shalomGuia: '101035310'}, {orderNumber: '101035310'}, {ok: true, bytes: PDF, tipo: 'application/pdf'});
    ok(!v.r.ok && !v.pedido, 'solo pedidos de Shalom');
    const porDejar = {courier: 'SHALOM', shalomGuia: '101035310', status: 'ALISTADO', shalomRegistradoEn: hoy()};
    v = await jalar(porDejar, {orderNumber: '101035310'}, {ok: true, bytes: PDF, tipo: 'application/pdf'});
    ok(!v.r.ok && v.r.motivo === 'POR_DEJAR' && !v.pedido, 'sin dejar el paquete todavía no hay comprobante: ni se llama');
    v = await jalar(ped, {orderNumber: '101035310'}, {ok: false, motivo: 'NO_ENCONTRADO'}, {esPendiente: async () => true});
    ok(!v.r.ok && v.r.motivo === 'POR_DEJAR' && !v.guardado, 'si Shalom no lo tiene y sigue en pendientes: por dejar');
    v = await jalar(ped, {orderNumber: '101035310'}, {ok: false, motivo: 'NO_ENCONTRADO'}, {esPendiente: async () => false});
    ok(!v.r.ok && v.r.motivo === 'NO_ENCONTRADO' && !v.guardado, 'si no está ni en pendientes: no encontrado, y no se toca el pedido');
    v = await jalar(ped, {orderNumber: '101035310'}, {ok: true, bytes: PDF, tipo: 'application/pdf'}, {instancia: async () => ''});
    ok(!v.r.ok && v.r.motivo === 'SIN_INSTANCIA' && !v.pedido, 'sin cuenta conectada: no se llama');
    v = await jalar(ped, {orderNumber: '101035310', tipo: 'otro'}, {ok: true, bytes: PDF, tipo: 'application/pdf'});
    ok(v.r.ok && v.cual === 'ticket' && v.guardado.docGuia, 'un tipo desconocido es el ticket de siempre');
    v = await jalar(ped, {orderNumber: '101035310', tipo: 'rotulo'}, {ok: false, motivo: 'NO_ENCONTRADO'}, {esPendiente: async () => true});
    ok(!v.r.ok && v.r.motivo === 'NO_ENCONTRADO', 'el rótulo no espera a dejar el paquete: un fallo es un fallo');
    ok(T.TIPOS.ticket.campo === 'docGuia' && T.TIPOS.rotulo.campo === 'docRotulo', 'ticket y rótulo siguen en sus campos');
  }

  bloque('Comprobante de Shalom: en lote');
  {
    ok(L.tipoDe('comprobante') === 'comprobante' && L.tipoDe('ticket') === 'ticket' && L.tipoDe('x') === 'rotulo',
       'el servidor acepta comprobante, ticket y rótulo (lo demás es rótulo)');
    ok(L.maxDe('comprobante') === 5 && L.maxDe('rotulo') === 10, 'hasta 5 pedidos por parte en comprobantes');
    ok(/comprobantes-ab\.pdf$/.test(L.rutaPdf('comprobante', 0, 'ab')), 'el PDF se guarda como comprobantes');
    const idx = E.leer('functions/index.js');
    const blk = idx.slice(idx.indexOf('if (paso.orquestar === "imprimirLote")'), idx.indexOf('if (paso.orquestar === "medirApi")'));
    ok(/const tipo7 = loteDocs\.tipoDe\(d7\.tipo\);/.test(blk) && blk.indexOf('tipoDe(d7.tipo)') < blk.indexOf('lista7.length > max7'),
       'el tope se calcula con el tipo antes de leer los pedidos');
  }

  bloque('Comprobante de Shalom: el panel');
  {
    const src = E.leerReal('panel/shalom/lote-docs.js');
    const hecho = {pedidos: []};
    const el = {classList: {add() {}, remove() {}}, setAttribute() {}, querySelector: () => ({}), innerHTML: ''};
    const sel = new Set(Array.from({length: 12}, (_, i) => 'p' + i));
    const w = {
      S: {shipments: []}, toast() {}, Seleccion: {tiene: (id) => sel.has(id)},
      visibleShipments: () => Array.from({length: 12}, (_, i) => ({id: 'p' + i, courier: 'SHALOM'})),
      document: {getElementById: () => (el.creado ? el : null), createElement: () => { el.creado = true; return el; }, body: {appendChild() {}}},
      Shalom: {textoMotivo: (m) => m, imprimirLote: async (ids, t) => { hecho.pedidos.push([ids.length, t]); return {ok: true, url: 'https://a/b.pdf', guias: ids.length}; }},
    };
    vm.runInNewContext(src, {window: w});
    const D = w.LoteDocs;
    await D.iniciar('SHALOM', 'comprobante');
    ok(hecho.pedidos.map((x) => x[0]).join() === '5,5,2' && hecho.pedidos.every((x) => x[1] === 'comprobante'),
       '12 marcados: comprobantes en partes de 5, 5 y 2');
    ok(/Comprobantes de Shalom/.test(el.innerHTML), 'el aviso dice «Comprobantes de Shalom»');
    ok(D.partir(Array.from({length: 12}, (_, i) => i)).length === 2, 'rótulos y tickets siguen de 10 en 10');
    const sh = E.leerReal('panel/shalom/shalom.js');
    ok(/\(tipo === 'ticket' \|\| tipo === 'comprobante'\) \? tipo : 'rotulo'/.test(sh) &&
       /if \(tipo === 'rotulo' \|\| tipo === 'comprobante'\) d\.tipo = tipo;/.test(sh), 'shalom.js pasa el tipo comprobante');
    const lista = E.leerReal('panel/pantalla/lista.js');
    ok(/title="Comprobantes de Shalom de los marcados" aria-label="Comprobantes de Shalom de los marcados" onclick="if\(window\.LoteDocs\)LoteDocs\.iniciar\('\$\{escJs\(courier\)\}','comprobante'\)">💳<\/button>/.test(lista),
       'botón 💳 en el grupo de Shalom, con nombre accesible');
    const tk = E.leerReal('panel/shalom/ticket.js');
    ok(/TicketModule\.comprobante = function \(\) \{ return _docDeLaGuia\('comprobante'\); \}/.test(tk) &&
       /c\.id = 'btnComprobanteShalom';/.test(tk) && /campo: 'docComprobanteShalom'/.test(tk),
       'botón «Comprobante de Shalom (PDF)» en el formulario');
    ok(/previo\.guia \|\| ''\) === guia && \/\^https:/.test(tk), 'si ya está guardado de esa guía, lo abre sin volver a pedirlo');
    ok(/data\.docComprobanteShalom=null/.test(E.leerReal('panel/pedidos/pedido-guardar.js')), 'si cambia la guía, se olvida el comprobante viejo');
  }
};
