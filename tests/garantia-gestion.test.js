'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const G = require('../functions/garantia.js');
const N = require('../functions/nroComprobante.js');

const escH = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function reclamos(extra) {
  const w = Object.assign({Garantia: G}, extra || {});
  const els = {};
  const ctx = vm.createContext({window: w, escH, escU: (u) => (/^https?:\/\//.test(String(u)) ? escH(u) : '#'), toast: (t) => (w._toasts = (w._toasts || []).concat(t)),
    document: {getElementById: (id) => els[id] || null, createElement: () => ({addEventListener() {}, style: {}}), body: {appendChild() {}}}});
  vm.runInContext(E.leerReal('panel/pedidos/reclamos.js'), ctx);
  return {R: w.Reclamos, w, els};
}

module.exports = async ({bloque, ok}) => {
  bloque('Gestión: solución, costo, fechas e historial limpios');
  {
    ok(JSON.stringify(G.solucion({tipo: 'cambio_pieza', costo: '35.5'})) === '{"tipo":"cambio_pieza","costo":35.5}' && G.solucion({tipo: 'regalo'}) === null &&
       G.solucion({tipo: '__proto__'}) === null && G.solucion(null) === null, 'solución solo de la lista');
    ok(G.costo(-5) === 0 && G.costo('abc') === 0 && G.costo(1e9) === 0 && G.costo('12.345') === 12.35, 'costo: positivo, con tope y 2 decimales');
    ok(G.dia('2026-12-05') === '2026-12-05' && G.dia('05/12/2026') === '' && G.dia(20261205) === '', 'fechas AAAA-MM-DD');
    const h = G.historial([{estado: 'RECIBIDO', fecha: 'f1'}, {estado: 'HACKEO'}, null, {estado: 'APROBADO', fecha: 'f2', texto: '<b>ok</b>', nota: 'secreto'}]);
    ok(h.length === 2 && h[1].texto === 'bok/b' && h[1].nota === undefined, 'historial: estados válidos, texto limpio, nada extra');
    ok(G.historial(Array.from({length: 30}, (_, i) => ({estado: 'EN REVISIÓN', fecha: String(i)}))).length === G.MAX_HISTORIAL &&
       G.historial(Array.from({length: 30}, (_, i) => ({estado: 'EN REVISIÓN', fecha: String(i)})))[0].fecha === '10', 'guarda los últimos 20');
    const p = G.publico({estado: 'RESUELTO', tipo: 'falla', fecha: 'f', solucion: {tipo: 'reparacion', costo: 0}, recibido: '2026-12-01', entregado: '2026-12-05',
      historial: [{estado: 'RECIBIDO', fecha: 'a'}, {estado: 'RESUELTO', fecha: 'b'}], notas: [{texto: 'interno'}], telefono: '999'});
    ok(p.solucion.tipo === 'reparacion' && p.solucion.costo === undefined && p.recibido === '2026-12-01' && p.historial.length === 2,
       'el cliente ve solución, fechas e historial');
    const sucio = G.publico({estado: 'APROBADO', tipo: 'falla', recibido: 'ayer', entregado: '5/12', historial: [{estado: 'HACKEO', fecha: 'x'}, {estado: 'APROBADO', fecha: 'y', extra: 1}]});
    ok(sucio.recibido === undefined && sucio.entregado === undefined && sucio.historial.length === 1 && sucio.historial[0].extra === undefined,
       'lo que sale al cliente se vuelve a limpiar (fechas inválidas e historial sucio no pasan)');
    ok(G.publico({estado: 'APROBADO', tipo: 'falla', historial: [{estado: 'NADA'}]}).historial === undefined, 'sin historial válido: no lo envía');
    ok(!JSON.stringify(p).includes('interno') && p.telefono === undefined, '⚠️ las notas internas y el teléfono nunca salen al cliente');
  }

  bloque('Gestión: reglas al guardar un caso');
  {
    const {R} = reclamos();
    ok(R.validar({estado: 'RESUELTO', solucion: {}}) === 'Elige el tipo de solución para cerrar el caso' && R.validar({estado: 'RESUELTO', solucion: {tipo: 'reembolso'}}) === '',
       'para cerrar como RESUELTO hay que elegir la solución');
    ok(/antes de la recepción/.test(R.validar({estado: 'EN REVISIÓN', recibido: '2026-12-05', entregado: '2026-12-01'})), 'la entrega no puede ser antes de la recepción');
    ok(/no válida/.test(R.validar({estado: 'EN REVISIÓN', recibido: 'ayer'})) && R.validar({estado: 'X'}) === 'Estado no válido', 'fechas y estado válidos');
  }

  bloque('Gestión: historial automático');
  {
    const {R} = reclamos();
    const prev = {estado: 'RECIBIDO', tipo: 'falla', motivo: 'no_enciende', producto: 'Taladro', fecha: '2026-12-01T10:00:00Z', historial: [{estado: 'RECIBIDO', fecha: '2026-12-01T10:00:00Z'}]};
    const a = R.armar(prev, {estado: 'EN REVISIÓN', respuesta: '', solucion: {}, recibido: '2026-12-03'}, 'T2');
    ok(a.historial.length === 2 && a.historial[1].estado === 'EN REVISIÓN' && a.historial[1].fecha === 'T2' && a.recibido === '2026-12-03', 'cambio de estado: entra al historial con su hora');
    const b = R.armar(a, {estado: 'EN REVISIÓN', respuesta: 'Lo enviamos al técnico', solucion: {}, recibido: '2026-12-03'}, 'T3');
    ok(b.historial.length === 3 && b.historial[2].texto === 'Lo enviamos al técnico', 'nueva respuesta: entra con su texto');
    const c = R.armar(b, {estado: 'EN REVISIÓN', respuesta: 'Lo enviamos al técnico', solucion: {}, recibido: '2026-12-03'}, 'T4');
    ok(c.historial.length === 3, 'guardar sin cambios no repite el historial');
    const d = R.armar(c, {estado: 'RESUELTO', respuesta: '', solucion: {tipo: 'cambio_pieza', costo: ''}, recibido: '2026-12-03', entregado: '2026-12-06'}, 'T5');
    ok(d.respuesta === undefined && d.solucion.tipo === 'cambio_pieza' && d.entregado === '2026-12-06' && d.motivo === 'no_enciende', 'cierre con solución y fecha; borra la respuesta vacía');
    const viejo = R.armar({estado: 'RECIBIDO', tipo: 'falla', fecha: 'F0'}, {estado: 'APROBADO', respuesta: '', solucion: {}}, 'T1');
    ok(viejo.historial.map((x) => x.fecha).join() === 'F0,T1', 'reclamos de antes sin historial: arranca con su fecha de envío');
    let largo = prev;
    for (let i = 0; i < 25; i++) largo = R.armar(largo, {estado: i % 2 ? 'APROBADO' : 'EN REVISIÓN', respuesta: '', solucion: {}}, 'T' + i);
    ok(largo.historial.length === G.MAX_HISTORIAL, 'el historial no crece sin límite');
  }

  bloque('Gestión: mensajes de WhatsApp por estado');
  {
    const {R} = reclamos();
    const r = {doc: {cliente: 'ANA PEREZ', tipo: 'falla', producto: 'Taladro', codigo: 'B002-1'}};
    ok(/en revisión en nuestra área de garantías\. Lo recibimos el 3 de diciembre\./.test(R.mensaje(r, {estado: 'EN REVISIÓN', recibido: '2026-12-03', solucion: {}})), 'en revisión: con la fecha en que lo recibiste');
    ok(/no procede\. El costo de la reparación es S\/ 80\. ¿Deseas que lo reparemos\?/.test(R.mensaje(r, {estado: 'RECHAZADO', solucion: {tipo: 'no_procede', costo: '80'}})),
       'no procede: le ofrece la reparación con su costo');
    ok(/Tu caso está resuelto\. Solución: Producto nuevo\. Te entregamos tu producto el 6 de diciembre\. Gracias$/.test(
        R.mensaje(r, {estado: 'RESUELTO', solucion: {tipo: 'producto_nuevo'}, entregado: '2026-12-06', respuesta: 'Gracias'})), 'resuelto: solución y fecha de entrega');
    ok(/^Hola ANA, te escribimos de Total Tools/.test(R.mensaje(r, {estado: 'RECIBIDO', solucion: {}})), 'saluda por el primer nombre');
  }

  bloque('Gestión: guardar y notas internas');
  {
    const escritos = [];
    const ship = {id: 'id_1', reclamo: {estado: 'RECIBIDO', tipo: 'falla', motivo: 'no_enciende', producto: 'Taladro', fecha: 'F0', historial: [{estado: 'RECIBIDO', fecha: 'F0'}]}};
    const t = reclamos({S: {shipments: [ship]}, render: () => {},
      _fbLeerReclamo: async () => ({cliente: 'ANA', tipo: 'falla', producto: 'Taladro', codigo: 'B1', notas: [{fecha: 'n0', texto: 'previa'}]}),
      _fbGuardarReclamo: async (id, d) => escritos.push(['reclamo', id, d]),
      _fbPatchShipment: async (id, d) => escritos.push(['pedido', id, d])});
    const val = {recEstado: 'APROBADO', recResp: '<b>Trae tu boleta</b>', recSol: 'reparacion', recCosto: '', recRecibido: '', recEntregado: '', recNota: 'Llamé al cliente'};
    Object.keys(val).forEach((k) => { t.els[k] = {value: val[k]}; });
    t.els.recHist = {innerHTML: ''}; t.els.recNotas = {innerHTML: ''}; t.els.recOv = {style: {}, innerHTML: ''};
    await t.R.abrir('id_1');
    t.els.recEstado = {value: 'APROBADO'}; t.els.recResp = {value: '<b>Trae tu boleta</b> & DNI'}; t.els.recSol = {value: 'reparacion'};
    t.els.recCosto = {value: ''}; t.els.recRecibido = {value: ''}; t.els.recEntregado = {value: ''}; t.els.recNota = {value: 'Llamé al cliente'};
    t.els.recHist = {innerHTML: ''}; t.els.recNotas = {innerHTML: ''};
    await t.R.guardar();
    const doc = escritos.find((e) => e[0] === 'reclamo');
    const ped = escritos.find((e) => e[0] === 'pedido');
    ok(doc && doc[2].estado === 'APROBADO' && doc[2].solucion.tipo === 'reparacion' && doc[2].historial.length === 2 && doc[2].notas === undefined,
       'guardar: actualiza el reclamo sin tocar las notas');
    ok(ped && ped[2].reclamo.estado === 'APROBADO' && ped[2].reclamo.historial.length === 2 && ped[2].reclamo.motivo === 'no_enciende' && ped[2].reclamo.notas === undefined,
       'y el resumen del pedido (lo que ve el cliente) sin notas internas');
    ok(!/<b>Trae/.test(t.els.recHist.innerHTML) && /Trae tu boleta\/b &amp; DNI/.test(t.els.recHist.innerHTML), 'el historial del panel va escapado');
    const antes = escritos.length;
    await t.R.agregarNota();
    const nota = escritos[antes];
    ok(escritos.length === antes + 1 && nota[0] === 'reclamo' && Object.keys(nota[2]).join() === 'notas' && nota[2].notas.length === 2 && nota[2].notas[1].texto === 'Llamé al cliente',
       '⚠️ la nota interna solo se guarda en el reclamo (nunca en el pedido que ve el cliente)');
    ok(t.els.recNota.value === '' && /Llamé al cliente/.test(t.els.recNotas.innerHTML), 'la nota aparece y el campo se limpia');
  }

  bloque('Gestión: lo que ve el cliente');
  {
    const seg = E.leerReal('cliente/seguimiento.js');
    const comun = E.leerReal('cliente/comun.js');
    const trozo = seg.slice(seg.indexOf('function _soles(n){'), seg.indexOf('function _nautiHtml(vit, bizPhone){')) +
      seg.slice(seg.indexOf('function _reclamoHtml(rc){'), seg.indexOf('function _garComprobante(ship){'));
    const ctx = vm.createContext({window: {Garantia: G}});
    vm.runInContext((/function esc\(s\)\{.*\}/.exec(comun) || [''])[0] + '\n' + trozo + ';this.api={_reclamoHtml};', ctx);
    const h = ctx.api._reclamoHtml({estado: 'RECHAZADO', tipo: 'falla', fecha: '2026-12-01T10:00:00Z', respuesta: 'Mal uso', solucion: {tipo: 'no_procede', costo: 80},
      recibido: '2026-12-03', historial: [{estado: 'RECIBIDO', fecha: '2026-12-01T10:00:00Z'}, {estado: 'RECHAZADO', fecha: '2026-12-04T10:00:00Z', texto: '<img src=x onerror=alert(1)>'}]});
    ok(/No procede \(mal uso\)/.test(h) && /Costo de reparación/.test(h) && /S\/ 80/.test(h) && /Recibimos tu producto/.test(h), 'solución, costo de reparación y fecha de recepción');
    ok(/Ver todo el avance \(2\)/.test(h) && !/<img src=x/.test(h), 'línea de tiempo desplegable y escapada');
    ok(!/Ver todo el avance/.test(ctx.api._reclamoHtml({estado: 'RECIBIDO', tipo: 'falla', historial: [{estado: 'RECIBIDO', fecha: 'x'}]})), 'con un solo paso no muestra la línea de tiempo');
  }

  bloque('Gestión: Excel de garantías');
  {
    const w = {Garantia: G, NroComprobante: N};
    vm.runInNewContext(E.leerReal('panel/pedidos/garantias-bandeja.js'), {window: w, document: {readyState: 'loading', addEventListener() {}}, setTimeout() {}});
    const B = w.GarantiasBandeja;
    const ahora = Date.parse('2026-12-10T12:00:00-05:00');
    const c = B.casos([{id: 'id_1', name: 'ANA', phone: '900000001', nroComprobante: 'B002-1',
      reclamo: {estado: 'RESUELTO', tipo: 'falla', motivo: 'no_enciende', producto: 'Taladro', fecha: '2026-12-01T15:00:00Z', solucion: {tipo: 'reparacion', costo: 50}, recibido: '2026-12-02', entregado: '2026-12-05', respuesta: 'Listo'}}], ahora);
    const f = B.filas(c, ahora)[0];
    ok(f.Cliente === 'ANA' && f['Boleta / pedido'] === 'B002-1' && f.Motivo === 'No enciende' && f.Solución === 'Reparación' && f['Costo S/'] === 50 &&
       f.Recibido === '2026-12-02' && f.Entregado === '2026-12-05' && f.Solicitado === '2026-12-01' && f['Días hábiles'] === '', 'cada caso con todas sus columnas');
    ok(Object.keys(f).length === 14, '14 columnas');
    ok(/onclick="GarantiasBandeja\.exportar\(\)"/.test(E.leerReal('panel/pedidos/garantias-bandeja.js')) && /conXLSX\(exportar\)/.test(E.leerReal('panel/pedidos/garantias-bandeja.js')),
       'botón «📊 Excel» en la bandeja (carga Excel solo al usarlo)');
  }
};
