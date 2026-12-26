'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function cargarHist() {
  const w = {document: {getElementById: () => null}};
  vm.runInNewContext(E.leerReal('panel/pedidos/historial.js'), {window: w});
  return w.Historial;
}

module.exports = async ({bloque, ok}) => {
  bloque('Historial: una sola línea de tiempo');
  {
    const H = cargarHist();
    const s = {name: 'ANA DEMO', courier: 'SHALOM', fromForm: true, createdAt: '2026-12-20T10:00:00Z', shalomRegistradoEn: '2026-12-21T09:00:00Z', shalomGuia: '109754322',
      hist: [{e: 'estado', d: 'EN PROCESO', t: Date.parse('2026-12-20T12:00:00Z'), u: 'jarry'}, {e: 'impreso', d: '', t: Date.parse('2026-12-21T08:00:00Z'), u: 'auto'},
        {e: 'estado', d: 'LLEGÓ A DESTINO', t: Date.parse('2026-12-24T10:00:00Z'), u: 'shalom'}, {e: 'whatsapp', d: 'LLEGÓ A DESTINO', t: Date.parse('2026-12-24T11:00:00Z'), u: 'jarry'}],
      ticketAuto: {estado: 'ok', ts: Date.parse('2026-12-22T10:00:00Z')},
      trackingHistory: [{date: '2026-12-22T09:00:00Z', status: 'En origen', source: 'shalom'}, {date: '2026-12-23T09:00:00Z', status: 'En tránsito', source: 'shalom'},
        {date: '2026-12-23T10:00:00Z', status: 'En tránsito', source: 'shalom'}, {date: '2026-12-23T11:00:00Z', status: 'x', source: 'manual'}]};
    const l = H.linea(s);
    ok(l[0].txt === 'WhatsApp enviado (LLEGÓ A DESTINO)' && l[l.length - 1].txt === 'Pedido creado', 'de lo más nuevo a lo más viejo');
    const t = l.map((x) => x.txt);
    ok(t.includes('Pasó a EN PROCESO') && t.includes('Etiqueta impresa') && t.includes('Registrado en Shalom') && t.includes('Ticket de Shalom jalado solo') &&
       t.includes('Shalom: En origen') && t.includes('Shalom: En tránsito'), 'cambios de etiqueta, impresión, registro, ticket y estados de Shalom juntos');
    ok(t.filter((x) => x === 'Shalom: En tránsito').length === 1 && !t.includes('Shalom: x'), 'sin repetir estados de Shalom ni contar consultas manuales');
    ok(l.find((x) => x.txt === 'Pasó a EN PROCESO').sub === 'por jarry' && l.find((x) => x.txt === 'Pasó a LLEGÓ A DESTINO').sub === 'por Shalom' &&
       l.find((x) => x.txt === 'Etiqueta impresa').sub === 'automático', 'dice quién lo hizo');
    const h = H.html(Object.assign({}, s, {trackingOrderNumber: '109754322', trackingOrderCode: 'HDJH', name: '<b>x'}));
    ok(/data-det="1"/.test(h) && /hst-lin/.test(h), 'con guía y código: botón del detalle completo de Shalom');
    ok(!/data-det/.test(H.html({hist: []})) && /Todavía no hay movimientos/.test(H.html({})), 'sin datos: lo dice');
    const x = H.html({hist: [{e: 'nota', d: '<img src=x>', t: 1}]});
    ok(!/<img src=x>/.test(x), 'todo escapado');
  }

  bloque('Historial: se anota en cada pedido');
  {
    const est = E.leerReal('panel/datos/estado.js');
    const ctx = {window: {_ultimoGesto: 0}, localStorage: {getItem: () => 'jarry.demo@x.com'}, Date};
    vm.runInNewContext(est.slice(est.indexOf('function _histAgregar'), est.indexOf('window._fechasEstado')) + ';this.h=_histAgregar;this.f=_fechasEstado;', ctx);
    const s = {status: 'NUEVO PEDIDO'};
    ctx.f(s, 1);
    s.status = 'EN PROCESO';
    ctx.window._ultimoGesto = Date.now();
    ctx.f(s, 100);
    ok(s.hist.length === 1 && s.hist[0].e === 'estado' && s.hist[0].d === 'EN PROCESO' && s.hist[0].u === 'jarry.demo', 'cada cambio de etiqueta queda con quién');
    ctx.window._ultimoGesto = 0;
    s.status = 'POR ALISTAR';
    ctx.f(s, 200);
    ok(s.hist[1].u === 'auto', 'un cambio sin que toques nada queda como automático');
    for (let i = 0; i < 50; i++) ctx.h(s, 'impreso', '', i);
    ok(s.hist.length === 40, 'guarda los últimos 40');
    ok(/_histAgregar\(s, 'impreso', ''\)/.test(E.leerReal('panel/pedidos/print.js')) && /_histAgregar\(s, 'ticket', 'manual'\)/.test(E.leerReal('panel/shalom/ticket.js')), 'impresión y ticket también');
    const B = require('../functions/barrido.js');
    const c = B.cambiosDe({status: 'ENVIADO', trackingStatus: 'En tránsito', courier: 'SHALOM', hist: [], fechas: {u: 'ENVIADO'}}, {ok: true, estado: 'En destino', pasos: 2}, 'auto');
    ok(c && (!c.campos.status || (c.campos.hist.slice(-1)[0].u === 'shalom' && c.campos.fechas.u === c.campos.status)), 'cuando el servidor mueve la etiqueta, también lo anota (por Shalom) y su fecha');
  }

  bloque('Historial: dónde está el botón');
  {
    const tk = E.leerReal('panel/shalom/tracking.js');
    ok(/📖 Ayuda<\/button>'\+\n\s*'<button type="button" class="trk-acc-btn" onclick="Tracking\.verHistorial\(\\''\+_esc\(s\.id\)\+'\\'\)" aria-label="Historial del pedido" title="Historial del pedido">🕐 Historial<\/button>'\+\n\s*'<i class="trk-qr"><\/i><\/span>'/.test(tk),
       'Shalom: entre «Ayuda» y «QR»');
    ok(!/trk-btn-hist/.test(tk), 'ya no está en la fila de botones');
    ok(/html\.replace\('<i class="trk-qr"><\/i>', qrBtn\);/.test(E.leerReal('panel/shalom/qrtracking.js')), 'el QR queda después');
    ok(/\(s\.trackingOrderNumber\|\|s\.shalomGuia\|\|s\.trackingStatus\)\?'':`<button class="wa-btn" onclick="event\.stopPropagation\(\);if\(window\.Tracking\)Tracking\.verHistorial\('\$\{s\.id\}'\)" aria-label="Historial del pedido" title="Historial del pedido">🕐<\/button>`/.test(E.leerReal('panel/pantalla/lista.js')),
       'otros couriers: 🕐 arriba a la derecha, junto a 💬');
  }
};
