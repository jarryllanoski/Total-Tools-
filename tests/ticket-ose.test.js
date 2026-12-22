'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const P = require('../functions/shalomPuerta.js');
const T = require('../functions/ticketShalom.js');

const INST = '5f0c7a2e-1b3d-4c9e-8a7f-2d6b9e1c4a30';
const PDF = Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.alloc(200, 32)]);
const resp = (status, cuerpo) => {
  const b = Buffer.isBuffer(cuerpo) ? cuerpo : Buffer.from(JSON.stringify(cuerpo));
  return {ok: status >= 200 && status < 300, status, headers: {get: () => null},
    text: async () => b.toString('utf8'), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)};
};

async function urlDe(datos, cual) {
  const antes = global.fetch; let url = '';
  global.fetch = async (u) => { url = u; return resp(200, PDF); };
  let r;
  try { r = await P.descargarDoc('K', Object.assign({instanceId: INST}, datos), cual); } finally { global.fetch = antes; }
  return {url, r};
}

function jalar(pedido, datos, respuestas, ids) {
  const v = {pedidas: [], rastreos: []};
  return T.jalar(Object.assign({pedidoId: 'id_1'}, datos), {
    leerPedido: async () => pedido,
    instancia: async () => INST,
    descargar: async (dd, cual) => { v.pedidas.push([dd, cual]); return respuestas.shift(); },
    rastrear: async (g, c) => { v.rastreos.push([g, c]); return ids; },
    esPendiente: async () => v.pend === true,
    subir: async (ruta) => { v.ruta = ruta; return 'https://firebasestorage.googleapis.com/x?alt=media&token=t'; },
    guardar: async (c) => { v.guardado = c; },
    ahora: () => Date.now(),
  }).then((r) => Object.assign(v, {r}));
}

const PED = {courier: 'SHALOM', shalomGuia: '108241107', shalomCodigo: 'MKDP', trackingOrderNumber: '108241107', trackingOrderCode: 'MKDP',
  status: 'ENVIADO', trackingStatus: 'En tránsito'};

module.exports = async ({bloque, ok}) => {
  bloque('Documentos de Shalom: por guía, por ose_id o por serie y número');
  {
    let x = await urlDe({orderNumber: '108241107'}, 'ticket');
    ok(x.url === 'https://shalomapi.webnova.pe/track/voucher?instanceId=' + INST + '&guia=108241107&formato=pdf' && x.r.ok, 'por guía, como antes');
    x = await urlDe({orderNumber: '108241107', oseId: 4455667}, 'ticket');
    ok(/\/track\/voucher\?instanceId=[^&]+&ose_id=4455667&formato=pdf$/.test(x.url), 'con ose_id, se pide por ose_id (lo que Shalom identifica seguro)');
    x = await urlDe({serie: 'b223', numero: '0776978'}, 'comprobante');
    ok(/\/comprobante\?instanceId=[^&]+&serie=B223&numero=0776978&formato=pdf$/.test(x.url), 'el comprobante también por serie y número');
    x = await urlDe({serie: 'B223', numero: '0776978'}, 'ticket');
    ok(x.url === '' && x.r.motivo === 'SIN_DATO', 'serie y número solo valen para el comprobante');
    x = await urlDe({oseId: '0'}, 'ticket');
    ok(x.url === '' && x.r.motivo === 'SIN_DATO', 'un ose_id raro no sale');
    x = await urlDe({oseId: '12&x=1', orderNumber: '108241107'}, 'ticket');
    ok(/&guia=108241107&/.test(x.url) && !/x=1/.test(x.url), 'si el ose_id no es un número limpio, se usa la guía');
  }

  bloque('El rastreo da el ose_id y el comprobante (forma medida)');
  {
    const j = {success: true, ose_id: 4455667, numero: '108241107', codigo: 'MKDP', orden: {comprobante: {cop_id: 9, serie: 'B223', numero: '0776978', tipo: 'BOLETA'}}};
    const ids = P.idsDeRastreo(j);
    ok(ids.oseId === '4455667' && ids.serie === 'B223' && ids.numero === '0776978', 'ose_id, serie y número');
    ok(P.idsDeRastreo({data: {oseId: '77'}}).oseId === '77', 'también dentro de data');
    ok(P.idsDeRastreo({orden: {comprobante: {serie: 'B223', numero: '1'}}}).oseId === '' && P.idsDeRastreo({orden: {comprobante: {serie: 'B223', numero: '1'}}}).serie === 'B223',
       'sin ose_id, igual sirve la serie');
    ok(P.idsDeRastreo({success: false}) === null && P.idsDeRastreo(null) === null && P.idsDeRastreo([1]) === null, 'sin datos: nada');
    ok(P.idsDeRastreo({ose_id: 'x<y', orden: {comprobante: {serie: '<b>', numero: '1'}}}).serie === '', 'nada raro pasa');
  }

  bloque('Jalar ticket: si no aparece por guía, se busca por ose_id');
  {
    let v = await jalar(PED, {orderNumber: '108241107'}, [{ok: false, motivo: 'NO_ENCONTRADO'}, {ok: true, bytes: PDF, tipo: 'application/pdf'}], {oseId: '4455667'});
    ok(v.r.ok && v.pedidas.length === 2 && v.pedidas[1][0].oseId === '4455667' && v.pedidas[1][1] === 'ticket', 'el segundo intento va por ose_id y sale');
    ok(v.rastreos[0].join() === '108241107,MKDP', 'el rastreo usa la guía y el código del pedido');
    ok(v.guardado.docGuia && v.ruta === 'shipments/id_1/guia.pdf', 'y se guarda igual que siempre');
    v = await jalar(PED, {orderNumber: '108241107', orderCode: 'zz99'}, [{ok: false, motivo: 'NO_ENCONTRADO'}, {ok: true, bytes: PDF, tipo: 'application/pdf'}], {oseId: '1'});
    ok(v.rastreos[0][1] === 'zz99', 'si el panel manda el código del formulario, se usa ese');
    v = await jalar(PED, {orderNumber: '108241999'}, [{ok: false, motivo: 'NO_ENCONTRADO'}, {ok: true, bytes: PDF, tipo: 'application/pdf'}], {oseId: '1'});
    ok(v.rastreos[0][1] === '', 'con otra guía escrita a mano, no se usa el código del pedido guardado');
    v = await jalar(PED, {orderNumber: '108241107'}, [{ok: true, bytes: PDF, tipo: 'application/pdf'}], {oseId: '1'});
    ok(v.pedidas.length === 1 && !v.rastreos.length, 'si sale por guía, no se gasta un rastreo');
    v = await jalar(PED, {orderNumber: '108241107'}, [{ok: false, motivo: 'LIMITE'}], {oseId: '1'});
    ok(!v.rastreos.length && v.r.motivo === 'LIMITE', 'otros errores no disparan el segundo intento');
    v = await jalar(PED, {orderNumber: '108241107'}, [{ok: false, motivo: 'NO_ENCONTRADO', detalle: 'no existe'}], null);
    ok(v.pedidas.length === 1 && v.r.motivo === 'NO_ENCONTRADO' && v.r.detalle === 'no existe', 'sin ose_id: no encontrado, con lo que dijo Shalom');
    v = await jalar(PED, {orderNumber: '108241107'}, [{ok: false, motivo: 'NO_ENCONTRADO', detalle: 'a'}, {ok: false, motivo: 'SIN_SESION'}], {oseId: '1'});
    ok(v.r.motivo === 'SIN_SESION', 'si el segundo intento falla por otra cosa, se dice esa (más útil)');
    v = await jalar(PED, {orderNumber: '108241107'}, [{ok: false, motivo: 'NO_ENCONTRADO', detalle: 'a'}, {ok: false, motivo: 'NO_ENCONTRADO', detalle: 'b'}], {oseId: '1'});
    ok(v.r.detalle === 'a', 'si los dos no lo encuentran, queda el primer mensaje');
    v = await jalar(PED, {orderNumber: '108241107'}, [{ok: false, motivo: 'NO_ENCONTRADO'}, {ok: false, motivo: 'NO_ENCONTRADO'}], {oseId: '1'});
    ok(v.r.motivo === 'NO_ENCONTRADO', 'en tránsito y sin ticket: no encontrado (no «por dejar»)');
  }

  bloque('Comprobante y rótulo con el mismo respaldo');
  {
    let v = await jalar(PED, {orderNumber: '108241107', tipo: 'comprobante'},
      [{ok: false, motivo: 'NO_ENCONTRADO'}, {ok: false, motivo: 'NO_ENCONTRADO'}, {ok: true, bytes: PDF, tipo: 'application/pdf'}], {oseId: '1', serie: 'B223', numero: '0776978'});
    ok(v.r.ok && v.pedidas.length === 3 && v.pedidas[2][0].serie === 'B223' && v.pedidas[2][0].numero === '0776978', 'comprobante: guía, luego ose_id, luego serie y número');
    v = await jalar(PED, {orderNumber: '108241107', tipo: 'comprobante'}, [{ok: false, motivo: 'NO_ENCONTRADO'}, {ok: true, bytes: PDF, tipo: 'application/pdf'}], {oseId: '', serie: 'B223', numero: '1'});
    ok(v.r.ok && v.pedidas[1][0].serie === 'B223', 'sin ose_id, directo por serie y número');
    v = await jalar(PED, {orderNumber: '108241107', tipo: 'rotulo'}, [{ok: false, motivo: 'NO_ENCONTRADO'}, {ok: true, bytes: PDF, tipo: 'application/pdf'}], {oseId: '9', serie: 'B223', numero: '1'});
    ok(v.r.ok && v.pedidas[1][0].oseId === '9' && v.guardado.docRotulo, 'el rótulo también');
    v = await jalar(PED, {orderNumber: '108241107', tipo: 'rotulo'}, [{ok: false, motivo: 'NO_ENCONTRADO'}, {ok: false, motivo: 'NO_ENCONTRADO'}], {oseId: '9', serie: 'B223', numero: '1'});
    ok(v.pedidas.length === 2, 'serie y número nunca para el rótulo');
  }

  bloque('El servidor y el panel');
  {
    const idx = E.leer('functions/index.js');
    const blk = idx.slice(idx.indexOf('if (paso.orquestar === "jalarTicket")'), idx.indexOf('if (paso.orquestar === "imprimirLote")'));
    ok(/rastrear: async \(g, c\) => \{\s*if \(!c\) return null;/.test(blk) && /_porLaPuerta\("track",\s*\{orderNumber: g, orderCode: c\}\)/.test(blk) &&
       /shalomPuerta\.idsDeRastreo\(rt\.json\)/.test(blk), 'el rastreo pasa por la puerta (con su interruptor) y solo con código');
    const sh = E.leerReal('panel/shalom/shalom.js');
    ok(/ticket: function \(pedidoId, guia, tipo, codigo\)/.test(sh) && /if \(codigo && \/\^\[A-Za-z0-9\]\{4,8\}\$\/\.test/.test(sh), 'el panel manda el código, solo si es limpio');
    ok(/Shalom\.ticket\(id, data\.orderNumber, 'ticket', data\.orderCode\)/.test(E.leerReal('panel/shalom/ticket.js')), 'el botón del formulario lo usa');
    ok(/Shalom dijo: ' \+ String\(rt\.detalle\)\.slice\(0, 140\)/.test(E.leerReal('panel/shalom/ticket.js')), 'el aviso muestra lo que dijo Shalom');
  }

  bloque('Avisos centrados, legibles y accesibles');
  {
    const nav = E.leerReal('panel/pantalla/navegacion.js');
    const ini = nav.indexOf('function _toastTipo'); const fin = nav.indexOf('function cerrarToast');
    const el = {className: '', textContent: '', offsetWidth: 1, classList: {s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }}};
    const relojes = [];
    const ctx = {$: () => el, setTimeout: (f, ms) => { relojes.push(ms); return 1; }, clearTimeout() {}};
    vm.runInNewContext(nav.slice(ini, nav.indexOf('\n', fin) + 1) + ';this.toast=toast;this.cerrarToast=cerrarToast;this._toastTipo=_toastTipo;this._toastMs=_toastMs;', ctx);
    ctx.toast('✅ Guardado');
    ok(el.className === 'toast t-bien' && el.textContent === '✅ Guardado' && el.classList.s.has('show'), 'pinta el texto con su tipo');
    ok(ctx._toastTipo('❌ falló') === 'mal' && ctx._toastTipo('⚠️ ojo') === 'aviso' && ctx._toastTipo('🔒 sesión') === 'aviso' && ctx._toastTipo('Hola') === 'info',
       'el color sale del ícono: bien, cuidado, error');
    ok(ctx._toastMs('x') === 4000 && ctx._toastMs('x'.repeat(500)) === 9000 && ctx._toastMs('x'.repeat(100)) === 7000, 'dura según lo largo: de 4 a 9 segundos');
    ctx.cerrarToast();
    ok(!el.classList.s.has('show'), 'se cierra al tocarlo');
    ctx.toast(null);
    ok(el.textContent === '', 'sin texto no rompe');
    const html = E.leerReal('index.html');
    ok(/<div class="toast" id="toastEl" role="status" aria-live="polite" aria-atomic="true" onclick="cerrarToast\(\)"><\/div>/.test(html),
       'se anuncia a lectores de pantalla sin quitar el foco');
    const css = E.leerReal('panel.css');
    ok(/\.toast\{position:fixed;top:50%;left:50%;transform:translate\(-50%,-50%\)/.test(css) && /font-size:15px/.test(css.slice(css.indexOf('.toast{'), css.indexOf('.toast.show'))),
       'al centro de la pantalla y con letra grande');
    ok(/\.toast\.show\{[^}]*pointer-events:auto/.test(css) && /\.toast\.t-mal\{border-left-color:var\(--red\)\}/.test(css), 'tocable y con color por tipo');
    ok(/@media \(prefers-reduced-motion:reduce\)\{\.toast\{/.test(css), 'respeta «reducir movimiento»');
  }
  bloque('Jalar ticket: se pregunta a Shalom, no se frena por el estado del panel');
  {
    const recien = {courier: 'SHALOM', shalomGuia: '108241107', shalomCodigo: 'MKDP', status: 'ALISTADO', shalomPor: 'pro',
      shalomRegistradoEn: new Date().toISOString()};
    let v = await jalar(recien, {orderNumber: '108241107'}, [{ok: true, bytes: PDF, tipo: 'application/pdf'}], null);
    ok(v.r.ok && v.pedidas.length === 1, '⚠️ registrado por el panel y sin seguimiento aún: igual se pide (si ya lo dejaste, sale)');
    v = await jalar(recien, {orderNumber: '108241107'}, [{ok: false, motivo: 'NO_ENCONTRADO'}, {ok: false, motivo: 'NO_ENCONTRADO'}], {oseId: '1'});
    ok(v.r.motivo === 'NO_ENCONTRADO', 'si Shalom no lo tiene y no está en pendientes: no encontrado');
    const T2 = require('../functions/ticketShalom.js');
    const pend = async (ped, ahora) => T2.jalar({pedidoId: 'id_1', orderNumber: '108241107'}, {
      leerPedido: async () => ped, instancia: async () => INST, descargar: async () => ({ok: false, motivo: 'NO_ENCONTRADO'}),
      esPendiente: async () => true, subir: async () => '', guardar: async () => {}, ahora: () => ahora});
    ok((await pend(recien, Date.now())).motivo === 'POR_DEJAR', 'si sigue en pendientes: por dejar');
    ok((await pend(Object.assign({}, recien, {shalomRegistradoEn: '2026-01-01T00:00:00Z'}), Date.parse('2026-01-10T00:00:00Z'))).motivo === 'VENCIDA',
       'y si ya pasó el plazo: vencida');
    let reloj = 0; const vistos = [];
    const lento = await T2.jalar({pedidoId: 'id_1', orderNumber: '108241107'}, {
      leerPedido: async () => PED, instancia: async () => INST,
      descargar: async (dd) => { vistos.push(dd); reloj += T2.TIEMPO_RESPALDO_MS; return {ok: false, motivo: 'NO_ENCONTRADO'}; },
      rastrear: async () => { vistos.push('rastreo'); return {oseId: '1'}; }, reloj: () => reloj,
      subir: async () => '', guardar: async () => {}});
    ok(lento.motivo === 'NO_ENCONTRADO' && vistos.length === 1, 'si Shalom ya tardó mucho, no intenta el segundo camino (no se pasa del tiempo)');
    ok(/timeoutSeconds: 300\}/.test(E.leer('functions/index.js')), 'y la función tiene 5 minutos de margen');
  }

  bloque('«Medir la API» prueba el ticket');
  {
    const sd = P.sondaDoc({shalomInstancia: {id: INST}}, {guia: '108241107'});
    ok(sd && sd.orderNumber === '108241107' && sd.instanceId === INST, 'con una guía de tus pedidos y tu cuenta');
    ok(P.sondaDoc({}, {guia: '108241107'}) === null && P.sondaDoc({shalomInstancia: {id: INST}}, {guia: '12'}) === null, 'sin cuenta o sin guía válida: no');
    const bien = P.medidaDoc('ticket', {ok: true, bytes: PDF, tipo: 'application/pdf'});
    ok(bien.ok && bien.forma.tipo === 'application/pdf' && bien.forma.bytes === PDF.length && !('bytes' in bien), 'dice tipo y tamaño, sin mandar el PDF');
    const mal = P.medidaDoc('ticket', {ok: false, motivo: 'NO_ENCONTRADO', http: 404, detalle: 'clave sk_live_ABCDEF123 x'});
    ok(!mal.ok && mal.http === 404 && mal.motivo === 'NO_ENCONTRADO' && mal.detalle.indexOf('sk_live_ABCDEF123') < 0, 'o qué respondió Shalom, con la clave tapada');
    const idx = E.leer('functions/index.js');
    ok(/const doc6 = shalomPuerta\.sondaDoc\(cfg6, paso\.datos\);/.test(idx) && /salida6\.push\(shalomPuerta\.medidaDoc\("ticket", rd6\)\);/.test(idx), 'va en la medición');
  }
};
