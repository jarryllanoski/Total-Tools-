'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const G = require('../functions/garantia.js');
const N = require('../functions/nroComprobante.js');

const lima = (s) => Date.parse(s + '-05:00');

function cargar(ships) {
  const els = {};
  const el = (id) => (els[id] = els[id] || {id, innerHTML: '', textContent: '', style: {}, className: '',
    classList: {_c: new Set(), add(c) { this._c.add(c); }, remove(c) { this._c.delete(c); }, toggle(c) { this._c.has(c) ? this._c.delete(c) : this._c.add(c); }, contains(c) { return this._c.has(c); }},
    querySelector: () => null, offsetWidth: 1});
  const memoria = {};
  const toasts = [];
  const abiertos = [];
  const w = {S: {shipments: ships}, Garantia: G, NroComprobante: N, Reclamos: {abrir: (id) => abiertos.push(id)},
    toast: (t) => toasts.push(t), render: () => {}};
  const ctx = vm.createContext({window: w, localStorage: {getItem: (k) => (k in memoria ? memoria[k] : null), setItem: (k, v) => { memoria[k] = String(v); }},
    document: {readyState: 'loading', addEventListener: () => {}, getElementById: el, createElement: () => el('x' + Math.random()), body: {appendChild: () => {}}},
    setTimeout: () => {}});
  vm.runInContext(E.leerReal('panel/pedidos/garantias-bandeja.js'), ctx);
  return {B: w.GarantiasBandeja, w, els, el, toasts, abiertos, memoria};
}

module.exports = async ({bloque, ok}) => {
  const {B} = cargar([]);

  bloque('Bandeja: días hábiles en hora de Lima');
  {
    ok(B.diasHabiles(lima('2026-12-04T10:00'), lima('2026-12-04T20:00')) === 0, 'el mismo día: 0');
    ok(B.diasHabiles(lima('2026-12-04T10:00'), lima('2026-12-07T09:00')) === 1, 'de viernes a lunes: 1 día hábil (no cuenta sábado ni domingo)');
    ok(B.diasHabiles(lima('2026-11-30T10:00'), lima('2026-12-07T10:00')) === 5, 'una semana: 5');
    ok(B.diasHabiles(lima('2026-12-03T22:00'), lima('2026-12-04T08:00')) === 1, 'jueves 10 p. m. a viernes 8 a. m. en Lima: 1 (no se confunde con la hora UTC)');
    ok(B.diasHabiles(NaN, Date.now()) === 0 && B.diasHabiles(lima('2026-12-07T10:00'), lima('2026-12-01T10:00')) === 0, 'fechas inválidas o al revés: 0');
    ok([0, 4].every((d) => B.semaforo(d) === 'verde') && [5, 6].every((d) => B.semaforo(d) === 'ambar') && [7, 9].every((d) => B.semaforo(d) === 'rojo') && B.PLAZO === 7,
       'semáforo: verde hasta 4, ámbar 5 y 6, rojo desde el día 7 (tu plazo)');
  }

  bloque('Bandeja: orden, filtros y búsqueda sin leer la base');
  {
    const ahora = lima('2026-12-10T12:00');
    const ships = [
      {id: 'id_1', name: 'ANA', nroComprobante: 'B002-1', reclamo: {estado: 'RECIBIDO', tipo: 'falla', motivo: 'no_enciende', producto: 'Taladro 20V', fecha: '2026-12-08T10:00:00Z'}},
      {id: 'id_2', name: 'LUIS', reclamo: {estado: 'EN REVISIÓN', tipo: 'cambio', fecha: '2026-11-28T10:00:00Z'}},
      {id: 'id_3', name: 'EVA', reclamo: {estado: 'RESUELTO', tipo: 'falla', fecha: '2026-11-20T10:00:00Z'}},
      {id: 'id_4', name: 'RAUL', reclamo: {estado: 'APROBADO', tipo: 'falla', fecha: '2026-12-01T10:00:00Z'}},
      {id: 'id_5', name: 'SIN', reclamo: {estado: 'INVENTADO', tipo: 'falla'}},
      {id: 'id_6', name: 'NADA'},
      null,
    ];
    const c = B.casos(ships, ahora);
    ok(c.map((x) => x.id).join() === 'id_2,id_1,id_4,id_3', 'abiertos primero (el más antiguo arriba), luego cerrados (el más nuevo arriba); lo inválido no aparece');
    const r = (id, estado, fecha) => ({id, name: id, reclamo: {estado, tipo: 'falla', fecha: fecha + 'T10:00:00Z'}});
    const mezcla = B.casos([r('c1', 'RESUELTO', '2026-12-09'), r('a2', 'RECIBIDO', '2026-12-05'), r('c2', 'APROBADO', '2026-11-20'),
      r('a1', 'EN REVISIÓN', '2026-11-01'), r('c3', 'RECHAZADO', '2026-12-08'), r('a3', 'RECIBIDO', '2026-12-09')], ahora);
    ok(mezcla.map((x) => x.id).join() === 'a1,a2,a3,c1,c3,c2', 'los abiertos siempre primero, aunque haya cerrados más recientes');
    ok(c[1].codigo === 'B002-1' && c[0].codigo === 'ID_2' && c[1].producto === 'Taladro 20V', 'código: boleta si hay, si no el del pedido');
    ok(c[0].dias === 9 && B.semaforo(c[0].dias) === 'rojo' && c[1].dias === 2 && c[3].dias === 0, 'días hábiles solo para los abiertos');
    ok(B.filtrar(c, 'abiertos', '').length === 2 && B.filtrar(c, 'APROBADO', '').map((x) => x.id).join() === 'id_4' && B.filtrar(c, 'todos', '').length === 4, 'filtros');
    ok(B.filtrar(c, 'todos', 'taladro').map((x) => x.id).join() === 'id_1' && B.filtrar(c, 'todos', ' b002-1 ').length === 1 && B.filtrar(c, 'todos', 'luis').length === 1,
       'busca por producto, boleta o nombre, sin importar mayúsculas ni espacios');
    ok(B.nuevos(c, ['id_2|' + c[0].fecha]).map((x) => x.id).join() === 'id_1', 'nuevos: abiertos que no habías visto; los cerrados nunca avisan');
  }

  bloque('Bandeja: aviso especial una sola vez por caso');
  {
    const ships = [{id: 'id_1', name: '<img src=x onerror=alert(1)>', reclamo: {estado: 'RECIBIDO', tipo: 'falla', producto: '<b>x</b>', fecha: new Date().toISOString()}}];
    const t = cargar(ships);
    ok(t.B.revisar() === 1 && t.toasts.length === 1 && /Nueva solicitud de garantía/.test(t.toasts[0]), 'caso nuevo: mensaje (y sonido)');
    ok(t.B.revisar() === 0 && t.toasts.length === 1, '⚠️ al volver a pintar no repite el aviso (lo recuerda en este aparato)');
    ok(t.el('garBadge').textContent === '1' && t.el('garBadge').style.display === 'flex', 'el escudo muestra 1 caso abierto');
    t.B.toggle();
    ok(!/<img src=x|<b>x<\/b>/.test(t.el('garLista').innerHTML) && /Día 0 de 7/.test(t.el('garLista').innerHTML), 'nombre y producto escapados; semáforo visible');
    t.B.abrir('id_1');
    ok(t.abiertos.join() === 'id_1', 'tocar un caso abre su detalle para gestionarlo');
    ships[0].reclamo = Object.assign({}, ships[0].reclamo, {estado: 'RESUELTO'});
    t.B.revisar();
    ok(t.el('garBadge').style.display === 'none', 'resuelto: el contador baja a 0');
    ships.push({id: 'id_2', name: 'B', reclamo: {estado: 'RECIBIDO', tipo: 'falla', fecha: new Date().toISOString()}}, {id: 'id_3', name: 'C', reclamo: {estado: 'RECIBIDO', tipo: 'falla', fecha: new Date().toISOString()}});
    t.B.revisar();
    ok(t.toasts[1] === '🛡️ 2 solicitudes de garantía nuevas', 'varios a la vez: un solo mensaje');
    ok(JSON.parse(t.memoria.tt_garantias_vistas).length === 3, 'recuerda los casos vistos');
    const vencido = cargar([{id: 'id_9', name: 'X', reclamo: {estado: 'RECIBIDO', tipo: 'falla', fecha: '2026-01-05T10:00:00Z'}}]);
    vencido.B.revisar();
    ok(vencido.el('garBadge').className === 'rojo', 'si alguno pasó los 7 días hábiles, el contador se pone rojo');
  }

  bloque('Bandeja: conectada al panel y sin lecturas extra');
  {
    const idx = E.leerReal('index.html');
    const src = E.leerReal('panel/pedidos/garantias-bandeja.js');
    ok(/id="garantiasSlot"/.test(idx) && /panel\/pedidos\/garantias-bandeja\.js/.test(idx), 'escudo en la cabecera, aparte de las dos campanas');
    ok(!/_fb|fsGet|fsList|fetch\(/.test(src), 'no lee la base de datos: usa el resumen que ya viaja con cada pedido');
    ok(/motivo: r\.motivo, producto: r\.producto\.slice\(0, 60\), fecha,\s+historial: \[\{estado: "RECIBIDO", fecha\}\]\}/.test(E.leer('functions/index.js')), 'el servidor deja el resumen (motivo y producto) en el pedido');
    const w = {Garantia: G};
    vm.runInNewContext(E.leerReal('panel/pedidos/reclamos.js'), {window: w, document: {}});
    const g = w.Reclamos.armar({estado: 'RECIBIDO', tipo: 'falla', motivo: 'no_enciende', producto: 'Taladro', fecha: '2026-12-01T10:00:00Z'},
        {estado: 'EN REVISIÓN', respuesta: '', solucion: {}}, '2026-12-02T10:00:00Z');
    ok(g.motivo === 'no_enciende' && g.producto === 'Taladro' && g.tipo === 'falla', 'al gestionar un caso no se pierden motivo ni producto');
  }
};
