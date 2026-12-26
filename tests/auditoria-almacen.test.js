'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function compras(extra) {
  const notas = [];
  const w = Object.assign({document: {getElementById: () => null}, _histAgregar: (s, e, d) => notas.push([s.id, e, d])}, extra || {});
  vm.runInNewContext(E.leerReal('panel/config/compras.js'), {window: w, Date, setTimeout, clearTimeout});
  return {C: w.Compras, notas};
}

module.exports = async ({bloque, ok}) => {
  bloque('Auditoría: cada paso queda en el historial del pedido');
  {
    const {C, notas} = compras();
    const S = {suppliers: [{id: 'sfr', name: 'SFR', items: []}], shipments: [{id: 'p1', name: 'ANA DEMO', status: 'EN PROCESO', cotizItems: [{codigo: 'TX1', desc: 'Uno', cant: 2, proveedor: 'sfr'}]}]};
    const g = C.armarDia(S, null).grupos[0];
    C.marcar(S, g, '2026-12-26', true);
    ok(notas[0].join('|') === 'p1|compra|TX1 x2 a SFR (OC-20261226-SFR)', 'pedido al proveedor: código, cantidad, proveedor y número de orden');
    C.marcarRecibido(S, '2026-12-26', {origen: 'pedido', pedidoId: 'p1', idx: 0, codigo: 'TX1'}, 'sfr', 1);
    ok(notas[1].join('|') === 'p1|recibido|TX1 1/2', 'lo que llegó, con cantidad');
    const al = E.leerReal('panel/pedidos/alistar.js');
    ok(/global\._histAgregar\(s, 'alistado', resumen\(s\)\)/.test(al) && /global\._histAgregar\(s, 'falta', /.test(al), 'alistado (con cómo se hizo) y faltas');
    const w = {document: {getElementById: () => null}};
    vm.runInNewContext(E.leerReal('panel/pedidos/historial.js'), {window: w});
    const l = w.Historial.linea({hist: [{e: 'compra', d: 'TX1 x2 a SFR (OC-1)', t: 3, u: 'ana'}, {e: 'recibido', d: 'TX1 1/2', t: 2}, {e: 'alistado', d: '2 unidades (2 escaneadas)', t: 4}, {e: 'falta', d: 'TX2 falta', t: 5}]});
    ok(l.map((x) => x.txt).join(' | ') === 'Al alistar: TX2 falta | Alistado: 2 unidades (2 escaneadas) | Pedido al proveedor: TX1 x2 a SFR (OC-1) | Llegó del proveedor: TX1 1/2', 'el historial lo muestra en palabras');
  }

  bloque('Reporte del día en el calendario');
  {
    const {C} = compras();
    const doc = {'2026-12-26': {sfr: {proveedor: 'SFR', total: 30, items: [{codigo: 'TX1', cant: 5, recibidos: 3}, {codigo: 'TX2', cant: 1, recibidos: 1}, {codigo: 'TX3', cant: 1}]}}};
    const ped = [{id: 'a', name: 'ANA DEMO', fechas: {ALISTADO: new Date(2026, 11, 26, 10).getTime()}, hist: [{e: 'falta', d: 'TX9 falta', t: new Date(2026, 11, 26, 11).getTime(), u: 'luis'}]}];
    const ev = C.eventos('2026-12', doc, ped)['2026-12-26'];
    ok(ev.alistados.length === 1 && ev.faltas.length === 1 && ev.faltas[0].u === 'luis', 'pedidos alistados y faltas del día (con quién)');
    ok(ev.diferencias.length === 1 && ev.diferencias[0].codigo === 'TX1' && ev.diferencias[0].recibidos === 3, 'diferencias de lo recibido (llegaron 3 de 5)');
    const h = C.calendarioHtml('2026-12', {'2026-12-26': ev}, '2026-12-26', '');
    ok(/📋1/.test(h) && /⚠️2/.test(h) && /llegaron 3 de 5/.test(h) && /TX9 falta/.test(h) && /Alistados/.test(h), 'el día muestra 📋 alistados y ⚠️ faltas/diferencias, con el detalle');
  }

  bloque('Limpieza: lo viejo lleva a lo nuevo');
  {
    const co = E.leerReal('panel/config/cotizacion.js');
    ok(!/_onStock/.test(co) && /📦 Listas de proveedores/.test(co), 'la cotización ya no sube «stock de tienda» por equipo: abre las listas en la nube');
    ok(/🛒 Ir al Pedido del día/.test(co) && /Compras\.abrir\('hoy'\)/.test(co) && !/this\.enviarProveedor\(s\.id\);\n    \},/.test(co), 'el botón de faltantes lleva al Pedido del día');
    ok(/van al Pedido del día/.test(co), 'al pasar a EN PROCESO avisa que van al Pedido del día (ya no abre otra ventana)');
    ok(!/suppGlobalSearch/.test(E.leerReal('panel/pantalla/lista.js')), 'se quitó el mini buscador «Pega código» (lo reemplaza 📦)');
  }
};
