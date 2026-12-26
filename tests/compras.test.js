'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function cargar(extra) {
  const w = Object.assign({document: {getElementById: () => null}}, extra || {});
  vm.runInNewContext(E.leerReal('panel/config/compras.js'), {window: w, Date, setTimeout, clearTimeout});
  return {C: w.Compras, w};
}

function datos() {
  return {
    config: {name: 'Tienda Demo'},
    suppliers: [{id: 'sfr', name: 'SFR', phone: '900000001', items: [{text: 'TX100 · Taladro', codigo: 'TX100', costo: 50, cant: 2, done: false}]},
      {id: 'fr', name: 'FRANK RUIZ', phone: '', items: []}, {id: 'sup_tienda', name: 'Tienda', tipo: 'tienda'}],
    shipments: [
      {id: 'p1', name: 'ANA DEMO', status: 'EN PROCESO', cotizItems: [
        {codigo: 'TSDLI0458', desc: 'Destornillador', cant: 2, enTienda: false, proveedor: null},
        {codigo: 'TFL013AAA58', desc: 'Linterna', cant: 1, enTienda: false, proveedor: 'sfr', costo: 33.53},
        {codigo: 'A1', desc: 'En tienda', cant: 1, enTienda: true},
        {codigo: 'ZZ9', desc: 'Raro', cant: 1, enTienda: false}]},
      {id: 'p2', name: 'LUIS DEMO', status: 'EN PROCESO', cotizItems: [{codigo: 'TSDLI-0458', desc: 'Destornillador', cant: 1, enTienda: false}]},
      {id: 'p3', name: 'EVA DEMO', status: 'ENVIADO', cotizItems: [{codigo: 'B2', desc: 'Ya enviado', cant: 1}]},
      {id: 'p4', name: 'JUAN DEMO', status: 'POR ALISTAR', cotizItems: [{codigo: 'C3', desc: 'Esperando', cant: 1, proveedor: 'fr', compra: {fecha: '2026-12-20', prov: 'fr'}, costo: 10}]}]
  };
}

const oferta = (codigo, pid) => {
  const t = {TSDLI0458: [{proveedorId: 'fr', costo: 33.5}, {proveedorId: 'sfr', costo: 36.33}], TFL013AAA58: [{proveedorId: 'sfr', costo: 33.53}]};
  const l = (t[String(codigo).replace(/[^A-Z0-9]/gi, '').toUpperCase()] || []).filter((o) => !pid || o.proveedorId === pid);
  return l[0] || null;
};

module.exports = async ({bloque, ok}) => {
  const {C} = cargar();

  bloque('Pedido del día: junta lo que falta de cada cliente, por proveedor');
  {
    const d = C.armarDia(datos(), oferta);
    const fr = d.grupos.find((g) => g.proveedorId === 'fr'), sfr = d.grupos.find((g) => g.proveedorId === 'sfr');
    ok(fr && fr.items.length === 2 && fr.items.every((x) => x.sugerido && x.costo === 33.5) && fr.items.map((x) => x.cliente).join() === 'ANA DEMO,LUIS DEMO',
       'lo que no tiene proveedor va al más barato (⭐ sugerido), con el nombre de cada cliente');
    ok(sfr && sfr.items.length === 2 && sfr.items[0].codigo === 'TFL013AAA58' && sfr.items[1].origen === 'manual' && sfr.items[1].desc === 'Taladro', 'respeta el proveedor ya elegido y suma lo agregado a mano');
    ok(fr.total === 100.5 && sfr.total === 133.53 && d.total === 234.03, 'total por proveedor y del día (costo × cantidad)');
    ok(d.sinProveedor.length === 1 && d.sinProveedor[0].codigo === 'ZZ9', 'lo que nadie tiene queda aparte para elegir');
    ok(!d.grupos.some((g) => g.items.some((x) => x.codigo === 'A1' || x.codigo === 'B2')), 'no pide lo que está en tienda ni lo de pedidos ya enviados');
    ok(d.pendientes.length === 1 && d.pendientes[0].codigo === 'C3' && d.pendientes[0].proveedor === 'FRANK RUIZ' && d.pendientes[0].fecha === '2026-12-20', 'lo pedido que no llegó pasa al día siguiente');
    ok(!d.grupos.some((g) => g.proveedorId === 'sup_tienda'), 'la tienda no es un proveedor');
    const mini = {suppliers: [{id: 'sfr', name: 'SFR', items: [{text: 'Hecho', done: true}]}, {id: 'sup_tienda', name: 'Tienda', tipo: 'tienda'}],
      shipments: [{id: 'q', name: 'ROSA DEMO', status: 'EN PROCESO', cotizItems: [{codigo: 'TSDLI0458', cant: 1, proveedor: 'sfr'}, {codigo: 'Q1', cant: 1, proveedor: 'borrado'}, {codigo: 'Q2', cant: 1, proveedor: 'sup_tienda'}]}]};
    const dm = C.armarDia(mini, oferta);
    ok(dm.grupos.length === 1 && dm.grupos[0].items.length === 1 && dm.grupos[0].items[0].costo === 36.33, 'si ya elegiste proveedor, toma su precio de la lista; lo hecho a mano no se repite');
    ok(dm.sinProveedor.map((x) => x.codigo).join() === 'Q1,Q2', 'un proveedor borrado o la tienda no cuentan como proveedor');
    const sin = C.armarDia(datos(), null);
    ok(sin.sinProveedor.length === 3 && sin.grupos.find((g) => g.proveedorId === 'sfr').items[0].costo === 33.53, 'sin listas cargadas: lo que no tiene proveedor espera a que lo elijas');
  }

  bloque('El mensaje al proveedor');
  {
    const d = C.armarDia(datos(), oferta);
    const fr = d.grupos.find((g) => g.proveedorId === 'fr');
    const m = C.mensaje(fr, '2026-12-25', 'Tienda Demo');
    ok(/^Hola FRANK RUIZ, te escribe Tienda Demo\.\nTe envío nuestro pedido del 25\/12 \(OC-20261225-FRARUI\):\n\n/.test(m) && /1°\.- \*TSDLI0458\* \.\.\.\.\.\. 3 und\n\(Destornillador\)/.test(m) && /Total: 1 producto, 3 unidades\./.test(m),
       'saludo amable, cada producto numerado con código y cantidad primero y la descripción corta debajo; junta el mismo código de varios clientes');
    ok(/¿Me confirmas stock y precio, por favor\? Muchas gracias\.$/.test(m), 'cierra pidiendo confirmación');
    ok(C.descCorta('LLAVE IMPACTO BRUSHLESS 20V 1750NM 3/4 2200BPM 2X8.0AH MALETIN', 'TIWLI20175') === 'Llave impacto brushless 20V 1750NM 3/4' && C.descCorta('TX1 · Martillo', 'TX1') === 'Martillo',
       'descripción corta y legible (sin el código repetido, sin gritar en mayúsculas, unidades como 20V y 1750NM)');
    ok(!/ANA|LUIS|33\.5/.test(m), '⚠️ no manda nombres de tus clientes ni tus costos al proveedor');
  }

  bloque('Orden: número, caja y recibido por cantidades');
  {
    ok(C.numeroOrden('2026-12-25', 'Frank Ruiz') === 'OC-20261225-FRARUI' && C.numeroOrden('2026-12-25', '') === 'OC-20261225-PROV', 'cada orden lleva número (fecha + proveedor)');
    const av = C.cajaAviso([{codigo: 'TX1', cant: 3, caja: 5}, {codigo: 'TX1', cant: 2, caja: 5}, {codigo: 'TX2', cant: 3, caja: 4}, {codigo: 'TX3', cant: 1}]);
    ok(av.length === 1 && /TX2 se vende por caja de 4 \(pides 3\)/.test(av[0]), 'avisa si lo que pides no completa la caja (sumando clientes)');
    const S = datos();
    S.shipments[3].cotizItems[0].cant = 5;
    const it = {origen: 'pedido', pedidoId: 'p4', idx: 0, codigo: 'C3'};
    let r = C.marcarRecibido(S, '2026-12-20', it, 'fr', 3);
    ok(r.n === 3 && S.shipments[3].cotizItems[0].compra.recibidos === 3 && !S.shipments[3].cotizItems[0].compra.recibido, 'llegaron 3 de 5: queda pendiente');
    ok(C.armarDia(S, oferta).pendientes[0].recibidos === 3, 'y se ve cuántos llegaron');
    r = C.marcarRecibido(S, '2026-12-20', it, 'fr', 6);
    ok(S.shipments[3].cotizItems[0].compra.recibido && S.shipments[3].cotizItems[0].compra.sobra === 1, 'si llega de más, se anota la diferencia');
    ok(C.marcarRecibido(S, '2026-12-20', it, 'fr', true).n === 5 && C.marcarRecibido(S, '2026-12-20', it, 'fr', false).n === 0, '«Llegó todo» y desmarcar');
    const h = C.cantHtml('p:0', 3, 5);
    ok(/data-cant="p:0:2"/.test(h) && /data-cant="p:0:4"/.test(h) && /<b>3\/5<\/b>/.test(h) && /Llegó todo/.test(h) && /faltan 2/.test(h), 'botones − / + / Llegó todo, con lo que falta');
    let escrito = null;
    const XL = {utils: {aoa_to_sheet: (a) => ({a}), book_new: () => ({}), book_append_sheet() {}}, writeFile: (wb, n) => { escrito = n; }};
    const {C: C5} = cargar({cargarXLSX: async () => XL});
    const filas = await C5.excelOrden({proveedor: 'SFR', items: [{codigo: 'TX1', desc: 'Uno', cant: 2, costo: 10}, {codigo: 'TX1', desc: 'Uno', cant: 1, costo: 10}, {codigo: 'TX2', desc: 'Dos', cant: 1, costo: ''}]}, new Date(2026, 11, 25, 10).getTime());
    ok(escrito === 'OC-20261225-SFR.xlsx' && filas[5].join('|') === 'TX1|Uno|3|10|30' && filas[6].join('|') === 'TX2|Dos|1||' && filas[filas.length - 1][4] === 30, 'orden en Excel: un renglón por código, con subtotal y total');
    ok(/✅/.test(C.cantHtml('x', 2, 2)) && /1 de más/.test(C.cantHtml('x', 3, 2)), 'completo o con sobrante');
  }

  bloque('Enviar: queda en el historial y se puede deshacer');
  {
    const S = datos();
    const escritos = []; const wa = []; const guardados = [];
    const nubeMes = {'2026-12-25': {sfr: {proveedor: 'SFR', total: 10, items: [{codigo: 'OLD', cant: 1}]}}};
    const {C: C2, w} = cargar({S, waOpen: (t, m) => wa.push([t, m]), save: (x) => guardados.push(x), navigator: {clipboard: {writeText: async () => {}}},
      _fbComprasMes: async () => JSON.parse(JSON.stringify(nubeMes)),
      _fbComprasDia: async (mes, dia, v) => { nubeMes[dia] = JSON.parse(JSON.stringify(v)); escritos.push([mes, dia, JSON.parse(JSON.stringify(v))]); }});
    const d = C2.armarDia(S, oferta);
    const g = d.grupos.find((x) => x.proveedorId === 'sfr');
    const ahora = new Date(2026, 11, 25, 10).getTime();
    const r = await C2.enviar(g, ahora);
    ok(wa[0][0] === '900000001' && /TFL013AAA58/.test(wa[0][1]), 'abre WhatsApp del proveedor con el pedido');
    ok(escritos[0][0] === '2026-12' && escritos[0][1] === '2026-12-25' && escritos[0][2].sfr.items.length === 3 && escritos[0][2].sfr.items[0].codigo === 'OLD' && escritos[0][2].sfr.total === 143.53,
       'se guarda en el día (un documento por mes) y se suma a lo ya pedido hoy a ese proveedor');
    ok(S.shipments[0].cotizItems[1].compra.fecha === '2026-12-25' && S.suppliers[0].items[0].compra.prov === 'sfr' && guardados.some((x) => Array.isArray(x) && x.includes('p1')) && guardados.includes('supp:sfr'),
       'cada ítem queda marcado como pedido (no se vuelve a pedir)');
    ok(C2.armarDia(S, oferta).grupos.every((x) => x.proveedorId !== 'sfr') && C2.armarDia(S, oferta).pendientes.length === 3, 'y pasa a «aún no llegan»');
    await C2.deshacer(g, r.fecha, r.orden);
    ok(!S.shipments[0].cotizItems[1].compra && !S.suppliers[0].items[0].compra && escritos[1][2].sfr.items.length === 1 && escritos[1][2].sfr.total === 10, 'Deshacer quita las marcas y lo saca del historial');
    const S2 = datos();
    const {C: C3} = cargar({S: S2, waOpen() {}, save() {}, _fbComprasMes: async () => ({}), _fbComprasDia: async () => { throw new Error('x'); }});
    const g2 = C3.armarDia(S2, oferta).grupos.find((x) => x.proveedorId === 'sfr');
    let fallo = '';
    await C3.enviar(g2, ahora).catch((e) => { fallo = e.message; });
    ok(/no se marcó/.test(fallo) && !S2.shipments[0].cotizItems[1].compra, '⚠️ si no se pudo guardar el historial, no queda marcado como enviado');
    const S3 = datos();
    const copiados = [];
    const {C: C4} = cargar({S: S3, save() {}, navigator: {clipboard: {writeText: async (t) => copiados.push(t)}}, _fbComprasMes: async () => ({}), _fbComprasDia: async () => {}});
    const r4 = await C4.enviar(C4.armarDia(S3, oferta).grupos.find((x) => x.proveedorId === 'fr'), ahora);
    ok(r4.sinTelefono && /TSDLI0458/.test(copiados[0]), 'sin teléfono: copia el pedido para pegarlo');
  }

  bloque('Recibir lo que llegó');
  {
    const S = datos();
    const escritos = [];
    const mes = {'2026-12-20': {fr: {proveedor: 'FRANK RUIZ', total: 10, items: [{codigo: 'C3', desc: 'Esperando', cant: 1, origen: 'pedido', pedidoId: 'p4', idx: 0, recibido: false}]}}};
    const {C: C2} = cargar({S, save() {}, _fbComprasMes: async () => JSON.parse(JSON.stringify(mes)), _fbComprasDia: async (m, d, v) => escritos.push(v)});
    const pend = C2.armarDia(S, oferta).pendientes[0];
    ok(await C2.recibir(pend.fecha, pend.proveedorId, pend, true) === true && S.shipments[3].cotizItems[0].compra.recibido === true && escritos[0].fr.items[0].recibido === true,
       'marca «Llegó» en el pedido del cliente y en el historial');
    ok(C2.armarDia(S, oferta).pendientes.length === 0, 'y deja de salir como pendiente');
    const S4 = datos();
    S4.suppliers[0].items[0].compra = {fecha: '2026-12-20', prov: 'sfr'};
    ok(C2.marcarRecibido(S4, '2026-12-20', {origen: 'manual', supIdx: 0, codigo: 'TX100'}, 'sfr', true).prov === 'sfr' && S4.suppliers[0].items[0].done === true, 'lo agregado a mano queda como hecho');
    ok(C2.marcarRecibido(S4, '2026-12-21', {origen: 'pedido', pedidoId: 'p4', idx: 0, codigo: 'C3'}, 'fr', true) === null, 'si la fecha no coincide, no toca nada');
  }

  bloque('Calendario: compras y envíos de cada día');
  {
    const dm = C.diasDelMes('2026-12');
    ok(dm.dias.length === 31 && dm.dias[0] === '2026-12-01' && dm.desfase === 1, 'diciembre 2026 tiene 31 días y empieza martes');
    ok(C.mesVecino('2026-12', 1) === '2027-01' && C.mesVecino('2026-01', -1) === '2025-12', 'cambia de mes y de año');
    const doc = {'2026-12-25': {sfr: {proveedor: 'SFR', total: 133.53, items: [{codigo: 'A', recibido: true}, {codigo: 'B'}]}}, '2026-11-30': {fr: {proveedor: 'FR', total: 5, items: []}}};
    const ped = [{id: 'a', name: 'ANA DEMO', createdAt: new Date(2026, 11, 25, 9).getTime(), fechas: {ENVIADO: new Date(2026, 11, 26, 9).getTime()}},
      {id: 'b', name: 'LUIS DEMO', createdAt: '2026-11-02T10:00:00', shalomRegistradoEn: new Date(2026, 11, 25, 15).toISOString(), fechas: {FINALIZADO: new Date(2026, 11, 27).getTime()}}];
    const ev = C.eventos('2026-12', doc, ped);
    ok(ev['2026-12-25'].compras.length === 1 && ev['2026-12-25'].gasto === 133.53 && ev['2026-12-25'].recibidos === 1 && !ev['2026-11-30'], 'compras del día con gasto y recibidos; otro mes no entra');
    ok(ev['2026-12-25'].nuevos[0].id === 'a' && ev['2026-12-26'].enviados[0].id === 'a' && ev['2026-12-25'].enviados[0].id === 'b' && ev['2026-12-27'].finalizados[0].id === 'b',
       'pedidos nuevos, enviados (fecha del cambio o del registro en Shalom) y finalizados');
    const r = C.resumenMes(ev);
    ok(r.gasto === 133.53 && r.envios === 2 && r.porProveedor.SFR === 133.53, 'resumen del mes por proveedor');
    const h = C.calendarioHtml('2026-12', ev, '2026-12-25', '2026-12-25');
    ok(/diciembre 2026/.test(h) && /🛒1/.test(h) && /🚚1/.test(h) && /aria-label="25 de diciembre: 1 compras, 1 envíos, 0 finalizados"/.test(h) && /aria-label="Mes anterior" title="Mes anterior"/.test(h), 'la grilla con marcas por día, accesible');
    ok(/Llegó/.test(h) && /LUIS DEMO/.test(h) && /class="cmp-dia hoy"/.test(h), 'al tocar un día: compras con «Llegó» y envíos del día');
    ok(/Sin movimientos/.test(C.detalleHtml('2026-12-02', undefined)), 'día sin nada');
    const esc = C.calendarioHtml('2026-12', C.eventos('2026-12', {'2026-12-01': {x: {proveedor: '<img src=x>', total: 1, items: [{codigo: '<b>'}]}}}, []), '2026-12-01', '');
    ok(!/<img src=x>/.test(esc) && /&lt;img src=x&gt;/.test(esc) && /&lt;b&gt;/.test(esc), 'todo va escapado');
  }

  bloque('Fechas de cada cambio de etiqueta');
  {
    const est = E.leerReal('panel/datos/estado.js');
    const ctx = {window: {}};
    vm.runInNewContext(est.slice(est.indexOf('function _histAgregar'), est.indexOf('window._fechasEstado')) + ';this.f=_fechasEstado;', Object.assign(ctx, {localStorage: {getItem: () => 'ana@x.com'}}));
    const s = {status: 'EN PROCESO'};
    ok(ctx.f(s, 1) === false && s.fechas.u === 'EN PROCESO' && !s.fechas['EN PROCESO'], '⚠️ un pedido viejo no recibe fecha falsa: solo se anota su estado actual');
    s.status = 'ENVIADO';
    ok(ctx.f(s, 500) === true && s.fechas.ENVIADO === 500 && s.fechas.u === 'ENVIADO', 'al cambiar de etiqueta se guarda la fecha');
    ok(ctx.f(s, 900) === false && s.fechas.ENVIADO === 500, 'guardar otra vez no la cambia');
    ok(/if\(window\._fechasEstado && window\._fechasEstado\(_s, _ahora\) && window\.Avisos\) window\.Avisos\.estadoCambiado\(_s\);/.test(est), 'se anota al guardar cada pedido (y queda en Mis acciones)');
  }

  bloque('Compras: conectado y seguro');
  {
    const nube = E.leerReal('panel/datos/nube.js');
    ok(/window\._fbComprasDia = async \(mes, dia, valor\) => \{\s*if\(!\/\^\\d\{4\}-\\d\{2\}\$\/\.test/.test(nube) && /fsPatch\(`\$\{RAIZ\}\/compras\/meses\/\$\{mes\}`, \{\[dia\]: valor\}\)/.test(nube),
       'un documento por mes en panel/compras (solo administradores), y solo escribe el día que cambió');
    const sh = E.leerReal('panel/shalom/shalom.js');
    ok(/'compras': 7,/.test(sh) && /'compras': 'config',/.test(sh), 'se carga solo al abrirlo');
    const li = E.leerReal('panel/pantalla/lista.js');
    ok(/Compras\.abrir\('hoy'\)/.test(li) && /aria-label="Pedido del día a proveedores" title="Pedido del día a proveedores">🛒/.test(li) && /Compras\.abrir\('cal'\)/.test(li), '🛒 y 📅 en Proveedores');
  }
};
