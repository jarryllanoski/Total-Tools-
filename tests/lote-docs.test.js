'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const P = require('../functions/shalomPuerta.js');
const L = require('../functions/loteDocs.js');

const INST = '5f0c7a2e-1b3d-4c9e-8a7f-2d6b9e1c4a30';
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200, 32)]);
const PNG = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 1, 2, 3]);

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

module.exports = async ({bloque, ok}) => {
  bloque('Rótulos y tickets en lote: qué pedidos entran');
  {
    ok(L.MAX === 10 && P.DOC_LOTE_MAX === 10, 'hasta 10 guías por llamada (cada una pasa por un reCAPTCHA)');
    ok(L.ids(['a', 'a', ' b ', '../x', '', null, 'c']).join() === 'a,b,c', 'ids de pedido limpios y sin repetir');
    const p = L.preparar([
      {name: 'ANA', courier: 'ENCOMIENDA SHALOM', shalomGuia: '101035310'},
      {name: 'LUIS', courier: 'SHALOM', trackingOrderNumber: '93972666', shalomGuia: '11111111'},
      {name: 'EVA', courier: 'SHALOM', shalomGuia: ''},
      {name: 'JUAN', courier: 'DELIVERY', shalomGuia: '101035399'},
      {name: 'ANA2', courier: 'SHALOM', shalomGuia: '101035310'},
      null,
    ]);
    ok(p.guias.join() === '101035310,93972666', 'solo Shalom con guía, sin repetir (la guía de seguimiento manda)');
    ok(p.sinGuia.join() === 'EVA' && p.noShalom.join() === 'JUAN', 'y dice cuáles quedaron fuera y por qué');
    ok(/^lotes\/2026-12-17\/rotulos-abc-123\.pdf$/.test(L.rutaPdf('rotulo', Date.parse('2026-12-17T10:00:00Z'), 'abc-123')) &&
       /tickets-x\.pdf$/.test(L.rutaPdf('ticket', 0, 'x../')), 'el PDF se guarda por día y tipo, con un nombre al azar limpio');
  }

  bloque('Rótulos y tickets en lote: la llamada a la API');
  {
    let v = conFetch([resp(200, PDF, {'content-type': 'application/pdf', 'x-total': '2', 'x-exitosos': '1', 'x-fallidos': '1', 'x-fallos': '93972666: sin rótulo'})]);
    let r;
    try { r = await P.descargarLoteDocs('CLAVE', {instanceId: INST, guias: ['101035310', '93972666', '101035310', 'malo']}, 'rotulo'); } finally { v.restaurar(); }
    const cuerpo = JSON.parse(v[0].op.body);
    ok(v[0].url === 'https://shalomapi.webnova.pe/track/label/batch' && v[0].op.method === 'POST' && v[0].op.headers['x-api-key'] === 'CLAVE',
       'POST /track/label/batch con la clave en la cabecera');
    ok(cuerpo.instanceId === INST && cuerpo.guias.join() === '101035310,93972666' && cuerpo.formato === 'pdf' && Object.keys(cuerpo).length === 3,
       'manda la cuenta, las guías (sin repetidas ni mal escritas) y formato=pdf, nada más');
    ok(r.ok && r.tipo === 'application/pdf' && r.resumen.total === 2 && r.resumen.fallidos === 1 && /sin rótulo/.test(r.resumen.fallos),
       'devuelve el PDF unido y cuántos fallaron (cabeceras X-Total, X-Fallidos, X-Fallos)');
    v = conFetch([resp(200, PDF, {})]);
    try { await P.descargarLoteDocs('K', {instanceId: INST, guias: ['101035310']}, 'ticket'); } finally { v.restaurar(); }
    ok(v[0].url === 'https://shalomapi.webnova.pe/track/voucher/batch', 'los tickets van por /track/voucher/batch');
    const once = Array.from({length: 11}, (_, i) => String(101035300 + i));
    v = conFetch([]);
    try {
      ok((await P.descargarLoteDocs('K', {instanceId: INST, guias: once}, 'rotulo')).motivo === 'SIN_DATO' &&
         (await P.descargarLoteDocs('K', {instanceId: INST, guias: []}, 'rotulo')).motivo === 'SIN_DATO' &&
         (await P.descargarLoteDocs('K', {instanceId: '../x', guias: ['101035310']}, 'rotulo')).motivo === 'SIN_INSTANCIA' &&
         (await P.descargarLoteDocs('', {instanceId: INST, guias: ['101035310']}, 'rotulo')).motivo === 'BLOQUEADO' &&
         (await P.descargarLoteDocs('K', {instanceId: INST, guias: ['101035310']}, 'otro')).motivo === 'NO_PERMITIDO', 'más de 10, ninguna, sin cuenta, sin clave u otro documento: no se llama');
    } finally { v.restaurar(); }
    ok(v.length === 0, 'y no salió ninguna petición');
    v = conFetch([resp(200, {data: {url: 'https://cdn.ejemplo.pe/lote.pdf'}}, {'content-type': 'application/json'}), resp(200, PDF, {})]);
    try { r = await P.descargarLoteDocs('K', {instanceId: INST, guias: ['101035310']}, 'rotulo'); } finally { v.restaurar(); }
    ok(r.ok && v.length === 2 && !v[1].op.headers['x-api-key'], 'si responde con un enlace, se baja (sin mandar la clave a otro servidor)');
    v = conFetch([resp(200, PNG, {})]);
    try { r = await P.descargarLoteDocs('K', {instanceId: INST, guias: ['101035310']}, 'rotulo'); } finally { v.restaurar(); }
    ok(!r.ok && r.motivo === 'FORMATO_DESCONOCIDO', 'un lote que no vuelve como PDF no se acepta');
    v = conFetch([resp(422, {detail: [{loc: ['body', 'guias'], msg: 'List should have at most 50 items'}]}, {})]);
    try { r = await P.descargarLoteDocs('K', {instanceId: INST, guias: ['101035310']}, 'rotulo'); } finally { v.restaurar(); }
    ok(r.motivo === 'PETICION_INVALIDA' && r.http === 422, 'un 422 se informa como petición inválida');
    const antes = AbortSignal.timeout; const ms = [];
    AbortSignal.timeout = (x) => { ms.push(x); return antes.call(AbortSignal, x); };
    v = conFetch([resp(200, PDF, {})]);
    try { await P.descargarLoteDocs('K', {instanceId: INST, guias: ['101035310']}, 'rotulo'); } finally { v.restaurar(); AbortSignal.timeout = antes; }
    ok(ms[0] === 100000, 'espera hasta 100 s (reCAPTCHA por documento)');
  }

  bloque('Rótulos y tickets en lote: el servidor');
  {
    const idx = E.leer('functions/index.js');
    const blk = idx.slice(idx.indexOf('if (paso.orquestar === "imprimirLote")'), idx.indexOf('if (paso.orquestar === "medirApi")'));
    ok(P.ORQUESTADAS.imprimirLote === true, 'es una operación del servidor (sesión y administrador)');
    ok(/const lista7 = loteDocs\.ids\(d7\.pedidoIds\);/.test(blk) && /lista7\.length > max7/.test(blk) && /const max7 = loteDocs\.maxDe\(tipo7\)/.test(blk) && /db\.getAll\(/.test(blk),
       'lee los pedidos marcados del servidor (no confía en guías mandadas por el navegador)');
    ok(/_lotePorLaPuerta\(\{instanceId: inst7,\s*guias: prep7\.guias\}, tipo7\)/.test(blk) && /cfg7\.shalomInstancia && cfg7\.shalomInstancia\.id/.test(blk),
       'la cuenta de Shalom Pro sale de la configuración del servidor');
    ok(/interruptor\.decidir\(estado, Date\.now\(\), false\)/.test(idx.slice(idx.indexOf('async function _lotePorLaPuerta'))), 'respeta el interruptor de la puerta');
    ok(/_subirAlBucket\(loteDocs\.rutaPdf\(tipo7, Date\.now\(\),\s*crypto\.randomUUID\(\)\), r7\.bytes, "application\/pdf"\)/.test(blk) && !/bytes:/.test(blk.slice(blk.indexOf('res.status(200).json({ok: true'))),
       'el PDF va a Storage y al navegador solo vuelve el enlace');
    ok(/motivo: "SIN_GUIAS"/.test(blk), 'si ninguno tiene guía, lo dice sin llamar a la API');
  }

  bloque('Rótulos y tickets en lote: el panel');
  {
    const src = E.leerReal('panel/shalom/lote-docs.js');
    const hecho = {toasts: [], pedidos: []};
    const el = {classList: {add() { el.on = true; }, remove() { el.on = false; }}, setAttribute() {}, querySelector: () => ({}), innerHTML: ''};
    const sel = new Set(['a', 'b', 'c']);
    const w = {
      S: {shipments: []}, toast: (t) => hecho.toasts.push(t), Seleccion: {tiene: (id) => sel.has(id)},
      visibleShipments: () => [{id: 'a', courier: 'SHALOM'}, {id: 'b', courier: 'SHALOM'}, {id: 'c', courier: 'DELIVERY'}, {id: 'd', courier: 'SHALOM'}],
      document: {getElementById: () => (el.creado ? el : null), createElement: () => { el.creado = true; return el; }, body: {appendChild() {}}},
      Shalom: {textoMotivo: (m) => 'motivo ' + m, imprimirLote: async (ids, t) => { hecho.pedidos.push([ids.join(), t]); return w._resp.shift(); }},
    };
    vm.runInNewContext(src, {window: w});
    const D = w.LoteDocs;
    ok(D.partir(Array.from({length: 23}, (_, i) => 'p' + i)).map((x) => x.length).join() === '10,10,3', '23 marcados: 3 partes (10, 10, 3)');
    ok(D.marcadosDe('SHALOM').join() === 'a,b', 'toma solo los marcados de ese grupo');
    w._resp = [{ok: true, url: 'https://firebasestorage.googleapis.com/x.pdf?alt=media&token=t', guias: 2, resumen: {fallidos: 0}, sinGuia: ['<b>EVA</b>']}];
    const e1 = await D.iniciar('SHALOM', 'rotulo');
    ok(hecho.pedidos[0][0] === 'a,b' && hecho.pedidos[0][1] === 'rotulo' && e1.partes[0].estado === 'listo', 'pide los rótulos de los marcados');
    ok(/<a class="lote-abrir" href="https:\/\/firebasestorage/.test(el.innerHTML) && /target="_blank" rel="noopener"/.test(el.innerHTML),
       'muestra «Abrir» con el enlace (lo toca la persona, así el navegador no lo bloquea)');
    ok(/&lt;b&gt;EVA&lt;\/b&gt;/.test(el.innerHTML) && !/<b>EVA<\/b>/.test(el.innerHTML), 'los nombres sin guía se escapan');
    w._resp = [{ok: true, url: 'javascript:alert(1)', guias: 1}];
    await D.iniciar('SHALOM', 'ticket');
    ok(!/javascript:/.test(el.innerHTML) && !/lote-abrir/.test(el.innerHTML), '⚠️ un enlace que no es https no se pinta');
    for (let i = 0; i < 15; i++) sel.add('x' + i);
    const muchos = Array.from({length: 15}, (_, i) => ({id: 'x' + i, courier: 'SHALOM'}));
    w.visibleShipments = () => muchos;
    hecho.pedidos.length = 0;
    w._resp = [{ok: false, motivo: 'PUERTA_CERRADA'}, {ok: true, url: 'https://a/b.pdf', guias: 5}];
    const e2 = await D.iniciar('SHALOM', 'rotulo');
    ok(hecho.pedidos.length === 1 && e2.partes[1].estado === 'mal' && /no se pidió/.test(e2.partes[1].texto), 'si la puerta se cierra, no pide las demás partes');
    sel.clear();
    ok(await D.iniciar('SHALOM', 'rotulo') === false && /Marca los pedidos/.test(hecho.toasts.pop()), 'sin marcados: lo dice');
    const lista = E.leerReal('panel/pantalla/lista.js');
    ok(/\$\{\/SHALOM\/i\.test\(courier\|\|''\)\?`<button class="cgroup-btn" title="Rótulos de Shalom de los marcados" aria-label="Rótulos de Shalom de los marcados"/.test(lista) &&
       /LoteDocs\.iniciar\('\$\{escJs\(courier\)\}','ticket'\)/.test(lista), 'botones 🏷️ y 🧾 solo en los grupos de Shalom');
    ok(/imprimirLote: function \(pedidoIds, tipo\)/.test(E.leerReal('panel/shalom/shalom.js')), 'el panel pide la operación al servidor');
  }
};
