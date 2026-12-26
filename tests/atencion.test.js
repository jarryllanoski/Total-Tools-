'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

const DIA = 86400000;
const AHORA = Date.parse('2026-12-07T15:00:00Z');
const hace = (d) => new Date(AHORA - d * DIA).toISOString();

function cargarAtencion(ships) {
  const box = {innerHTML: ''};
  const llamadas = [];
  const w = {S: {shipments: ships || []}, renderYa: () => llamadas.push('render'), goPage: (p) => llamadas.push('go:' + p), scrollTo() {},
    document: {getElementById: (id) => (id === 'atencionBox' ? box : id === 'fSearch' ? {value: 'x'} : null)}};
  const ctx = vm.createContext({window: w, Date: {now: () => AHORA, parse: Date.parse}});
  vm.runInContext(E.leerReal('panel/pantalla/atencion.js'), ctx);
  return {A: w.Atencion, box, llamadas, w};
}

function cargarAtajos(o) {
  const op = o || {};
  const hechos = [];
  const els = {};
  const el = (id) => (els[id] = els[id] || {id, value: '', innerHTML: '', focus() { hechos.push('foco:' + id); }, select() {}, classList: {_c: new Set(), add(c) { this._c.add(c); }, remove(c) { this._c.delete(c); }, contains(c) { return this._c.has(c); }},
    addEventListener() {}, querySelectorAll: () => [], setAttribute() {}});
  let handler = null;
  const w = {
    S: {shipments: [{id: 'a', name: 'José Pérez', status: 'ENVIADO'}, {id: 'b', name: 'Luis', status: 'NUEVO PEDIDO'}]},
    openForm: (id) => hechos.push('form:' + (id || 'nuevo')), goPage: (p) => hechos.push('go:' + p), irAlPedido: (id) => hechos.push('ir:' + id),
    Tema: {elegir: (t) => hechos.push('tema:' + t)},
    document: {getElementById: el, querySelector: (s) => (s === '.overlay.open, #paletaOv.on' ? (op.ventana ? {} : (els.paletaOv && els.paletaOv.classList.contains('on') ? {} : null)) : null),
      createElement: () => el('paletaOv'), body: {appendChild() {}}, addEventListener: (n, f) => { handler = f; }},
  };
  vm.runInNewContext(E.leerReal('panel/pantalla/atajos.js'), {window: w});
  const tecla = (key, extra) => {
    const e = Object.assign({key, ctrlKey: false, metaKey: false, altKey: false, target: {tagName: 'BODY'}, preventDefault() { e.prevenido = true; }}, extra || {});
    return {r: handler(e), e};
  };
  return {T: w.Atajos, hechos, tecla, els};
}

module.exports = async ({bloque, ok}) => {
  bloque('Requiere atención: qué entra en cada grupo');
  {
    const {A} = cargarAtencion();
    const ships = [
      {id: 'g', status: 'FINALIZADO', createdAt: hace(30), reclamo: {estado: 'EN REVISIÓN'}},
      {id: 'g2', status: 'FINALIZADO', reclamo: {estado: 'RESUELTO'}},
      {id: 'g3', status: 'FINALIZADO', reclamo: {estado: 'APROBADO'}},
      {id: 'g4', status: 'FINALIZADO', reclamo: {estado: 'RECHAZADO'}},
      {id: 'b', status: 'NUEVO PEDIDO', createdAt: hace(0), alertas: ['sin tiempo de llenado']},
      {id: 'b2', status: 'FINALIZADO', alertas: ['x']},
      {id: 'n', status: 'NUEVO PEDIDO', createdAt: hace(1.5)},
      {id: 'n2', status: 'NUEVO PEDIDO', createdAt: hace(0.5)},
      {id: 'p', status: 'PENDIENTE DE PAGO', createdAt: hace(4)},
      {id: 'p2', status: 'PENDIENTE DE PAGO', createdAt: hace(2)},
      {id: 's', status: 'ENVIADO', courier: 'SHALOM'},
      {id: 's2', status: 'ENVIADO', courier: 'SHALOM', docGuia: {}},
      {id: 's3', status: 'ENVIADO', courier: 'DELIVERY'},
      {id: 's4', status: 'POR ALISTAR', courier: 'SHALOM'},
      null, {status: 'NUEVO PEDIDO'},
    ];
    const g = A.calcular(ships, AHORA);
    const por = Object.fromEntries(g.map((x) => [x.k, x.ids.join()]));
    ok(por.garantia === 'g', 'garantías abiertas (recibido o en revisión), aunque el pedido esté finalizado');
    ok(por.bot === 'b', 'posibles bots solo en pedidos activos');
    ok(por.nuevos === 'n' && por.pago === 'p', 'nuevos de más de 1 día y pendientes de pago de más de 3 días');
    ok(por.guia === 's', 'Shalom ya enviado sin guía (no delivery, no antes de enviar, no con foto de guía)');
    ok(g[0].k === 'garantia' && g[0].urgente === true, 'las garantías van primero y en rojo');
    const DIA = 864e5;
    const g2 = A.calcular([{id: 'r', status: 'POR ALISTAR', courier: 'SHALOM', printed: true}, {id: 'r2', status: 'ALISTADO', courier: 'SHALOM', shalomGuia: '1', printed: true},
      {id: 'i', status: 'ALISTADO', courier: 'DELIVERY'}, {id: 'i2', status: 'ENVIADO'},
      {id: 'k', status: 'LLEGÓ A DESTINO', fechas: {'LLEGÓ A DESTINO': AHORA - 6 * DIA}}, {id: 'k2', status: 'LLEGÓ A DESTINO', fechas: {'LLEGÓ A DESTINO': AHORA - 2 * DIA}}, {id: 'k3', status: 'LLEGÓ A DESTINO'}], AHORA);
    const p2 = Object.fromEntries(g2.map((x) => [x.k, x.ids.join()]));
    ok(p2.registrar === 'r', 'por registrar en Shalom: listos para enviar y sin guía');
    ok(p2.imprimir === 'i', 'por imprimir: listos y sin etiqueta impresa');
    ok(p2.recoger === 'k', '5+ días sin recoger en la agencia (desde que llegó)');
    const g3 = A.calcular([{id: 'v', status: 'POR ALISTAR', printed: true, ticketAuto: {estado: 'vencida'}}, {id: 'v2', status: 'FINALIZADO', ticketAuto: {estado: 'vencida'}}], AHORA);
    ok(g3.length === 1 && g3[0].k === 'vencida' && g3[0].ids.join() === 'v', 'registro vencido en Shalom (lo marca el servidor) sale en Pendientes');
    ok(A.calcular([{id: 'x', status: 'ALISTADO', printed: true, createdAt: hace(10)}], AHORA).length === 0 && A.calcular(null, AHORA).length === 0, 'si no hay nada: lista vacía');
  }

  bloque('Requiere atención: filtrar y volver');
  {
    const ships = [{id: 'g', name: '<img src=x>', status: 'FINALIZADO', reclamo: {estado: 'RECIBIDO'}}, {id: 'o', status: 'ALISTADO', printed: true}];
    const t = cargarAtencion(ships);
    t.A.pintar();
    ok(/Requiere atención <span>1<\/span>/.test(t.box.innerHTML) && /Atencion\.ver\('garantia'\)/.test(t.box.innerHTML), 'muestra el total y cada grupo para tocar');
    t.A.ver('inventado');
    ok(t.A.activo() === null, 'un grupo inventado se ignora');
    t.A.ver('garantia');
    ok(t.A.activo() === 'garantia' && t.A.filtrar(ships).map((x) => x.id).join() === 'g' && t.llamadas.includes('go:envios'), 'al tocar: solo esos pedidos, en Envíos');
    t.A.pintar();
    ok(/Garantías abiertas · 1/.test(t.box.innerHTML) && /Atencion\.quitar\(\)/.test(t.box.innerHTML), 'arriba dice qué estás viendo y cómo volver');
    ships[0].reclamo.estado = 'RESUELTO';
    ok(t.A.filtrar(ships).length === 0, 'cuando lo resuelves, sale solo del grupo');
    t.A.quitar();
    ok(t.A.activo() === null && t.A.filtrar(ships).length === 2, 'Ver todo: vuelve la lista normal');
    const vacio = cargarAtencion([{id: 'o', status: 'ALISTADO', printed: true}]);
    vacio.A.pintar();
    ok(/Todo al día/.test(vacio.box.innerHTML), 'sin pendientes: «Todo al día»');
    const lista = E.leerReal('panel/pantalla/lista.js');
    ok(/if\(typeof Atencion!=='undefined' && Atencion\.activo\(\)\) return Atencion\.filtrar\(S\.shipments\);/.test(lista) &&
       /&& !\(typeof Atencion!=='undefined' && Atencion\.activo\(\)\);/.test(lista) && /if\(window\.Atencion\) Atencion\.pintar\(\);/.test(lista),
       'conectado a la lista (y deja ver garantías de pedidos finalizados)');
  }

  bloque('Atajos de teclado');
  {
    const t = cargarAtajos();
    ok(t.tecla('/').r === 'buscar' && t.hechos.includes('foco:fSearch'), '/ busca');
    ok(t.tecla('n').r === 'nuevo' && t.hechos.includes('form:nuevo'), 'N abre un nuevo envío');
    ok(t.tecla('n', {target: {tagName: 'INPUT'}}).r === '' && t.tecla('/', {target: {tagName: 'TEXTAREA'}}).r === '', '⚠️ escribiendo en un campo: las letras no se roban');
    ok(t.tecla('n', {ctrlKey: true}).r === '', 'con Ctrl no dispara N');
    const v = cargarAtajos({ventana: true});
    ok(v.tecla('n').r === '' && v.hechos.length === 0, 'con una ventana abierta: no abre otra encima');
    const k = t.tecla('k', {ctrlKey: true});
    ok(k.r === 'paleta' && k.e.prevenido === true && t.els.paletaOv.classList.contains('on'), 'Ctrl+K abre la paleta');
    ok(t.tecla('K', {metaKey: true}).r === 'paleta' && !t.els.paletaOv.classList.contains('on'), 'Cmd+K (Mac) también, y la vuelve a cerrar');
  }

  bloque('Paleta de comandos');
  {
    const t = cargarAtajos();
    const n = (q) => t.T.buscar(q).map((c) => c.t);
    ok(n('').length === t.T.comandos().length && n('').includes('Nuevo envío'), 'vacía: todas las acciones');
    ok(n('garantias').includes('Garantías') && n('TEMA').length === 3, 'sin importar tildes ni mayúsculas');
    ok(n('jose').includes('José Pérez') && n('j').every((x) => x !== 'José Pérez'), 'busca pedidos desde 2 letras');
    const i = t.T.buscar('jose').findIndex((c) => c.t === 'José Pérez');
    t.T.abrir();
    t.T.buscar('jose');
    ok(t.T.ejecutar(99) === false, 'una posición inexistente no hace nada');
    t.T.abrir();
    const inp = t.els.paletaIn;
    inp.value = 'jose';
    ok(i >= 0, 'el pedido aparece entre los resultados');
    const sp = E.leerReal('panel/pantalla/atajos.js');
    ok(/ArrowDown/.test(sp) && /ArrowUp/.test(sp) && /e\.key === 'Enter'/.test(sp) && /e\.key === 'Escape'/.test(sp), 'se maneja con el teclado (flechas, Enter, Esc)');
    ok(/_esc\(c\.t\)/.test(sp), 'nombres de clientes escapados en la paleta');
  }
};
