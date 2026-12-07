'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const M = require('../functions/montoPedido.js');

const FIXED = ['NUEVO PEDIDO', 'EN PROCESO', 'POR ALISTAR', 'ALISTADO', 'ENVIADO', 'LLEGÓ A DESTINO', 'PENDIENTE DE PAGO', 'FINALIZADO'];

function cargar(o) {
  const op = o || {};
  const guardados = [];
  const toasts = [];
  const pines = [];
  const confirmaciones = [];
  const el = {classList: {add() {}, remove() {}}, querySelector: () => ({textContent: '', style: {}, offsetWidth: 1}), setAttribute() {}};
  let ahora = op.ahora || 1000000;
  const w = {
    S: {shipments: op.pedidos || [], trash: []},
    FIXED_LABELS: FIXED, MontoPedido: M,
    save: (id) => guardados.push(id), render: () => {}, toast: (t) => toasts.push(t),
    stIcon: () => '', _avisoSaleDeActivos: () => '',
    openPin: (cb) => pines.push(cb),
    confirmar: (c) => confirmaciones.push(c),
    _fbWriteTrashItem: op.fallaPapelera ? async () => { throw new Error('x'); } : async () => {},
    _fbDeleteShipment: () => {}, _fbDeleteTrashItem: async () => {},
    navigator: {},
    document: {readyState: 'complete', getElementById: (id) => (id === 'deshacerEl' ? el : null), createElement: () => el, body: {appendChild() {}}, querySelectorAll: () => [], addEventListener() {}},
  };
  const timers = [];
  const ctx = vm.createContext({window: w, Date: {now: () => ahora}, setTimeout: (f, ms) => { timers.push({f, t: ahora + ms}); return timers.length; }, clearTimeout() {}});
  vm.runInContext(E.leerReal('panel/pedidos/siguiente-paso.js'), ctx);
  return {P: w.SiguientePaso, w, guardados, toasts, pines, confirmaciones, avanzarReloj: (ms) => { ahora += ms; timers.filter((x) => !x.hecho && x.t <= ahora).forEach((x) => { x.hecho = true; x.f(); }); }};
}

module.exports = async ({bloque, ok}) => {
  bloque('Siguiente paso: siempre el estado que sigue');
  {
    const {P} = cargar();
    ok(FIXED.slice(0, -1).every((st, i) => P.siguiente(st) === FIXED[i + 1]), 'cada etiqueta fija avanza a la siguiente, en orden');
    ok(P.siguiente('FINALIZADO') === '' && P.siguiente('RECLAMOS') === '' && P.siguiente('') === '' && P.siguiente(null) === '', 'finalizado o etiqueta propia: no hay siguiente (se usa ⋯)');
    ok(/Marcar alistado →/.test(P.boton({id: 'a', status: 'POR ALISTAR'})) && P.boton({id: 'a', status: 'FINALIZADO'}) === '', 'el botón dice la acción con palabras');
    ok(!/<img/.test(P.boton({id: '"><img src=x>', status: 'ENVIADO'})) && /&quot;&gt;&lt;img/.test(P.boton({id: '"><img src=x>', status: 'ENVIADO'})), 'id raro: escapado');
  }

  bloque('Revisión antes de avanzar');
  {
    const {P} = cargar();
    ok(P.avisos({courier: 'SHALOM'}, 'ENVIADO').join() === 'Falta la guía de Shalom', 'Shalom sin guía al marcar enviado: avisa');
    ok(P.avisos({courier: 'SHALOM', shalomGuia: '123'}, 'ENVIADO').length === 0 && P.avisos({courier: 'SHALOM', docGuia: {}}, 'ENVIADO').length === 0 &&
       P.avisos({courier: 'SHALOM', trackingOrderNumber: '9'}, 'ENVIADO').length === 0, 'con número de guía o foto de la guía: no molesta');
    ok(P.avisos({courier: 'DELIVERY'}, 'ENVIADO').length === 0, 'delivery: no pide guía');
    ok(/saldo pendiente de S\/ 120\.00/.test(P.avisos({cost: '120'}, 'FINALIZADO').join()) && P.avisos({cost: ''}, 'FINALIZADO').length === 0,
       '⚠️ finalizar con deuda: avisa (regla de tus invariantes)');
    ok(P.avisos({createdAt: '2026-12-01T10:00:00Z', monto: '120', adelanto: '120', cost: ''}, 'FINALIZADO').length === 0, 'pagado completo: no avisa');
  }

  bloque('Un toque, clave por 10 minutos y Deshacer');
  {
    const t = cargar({pedidos: [{id: 'a', name: 'ANA', status: 'POR ALISTAR'}, {id: 'b', name: 'LUIS', status: 'ALISTADO', courier: 'SHALOM'}]});
    t.P.avanzar('a');
    ok(t.pines.length === 1 && t.w.S.shipments[0].status === 'POR ALISTAR', 'la primera vez pide la clave y no cambia nada antes');
    t.pines[0]();
    ok(t.w.S.shipments[0].status === 'ALISTADO' && t.guardados.join() === 'a', 'con la clave: avanza y guarda');
    ok(t.P.deshacer() === true && t.w.S.shipments[0].status === 'POR ALISTAR' && t.guardados.join() === 'a,a', 'Deshacer: vuelve y guarda');
    ok(t.P.deshacer() === false, 'Deshacer dos veces no hace nada');
    t.avanzarReloj(1000);
    t.P.avanzar('a');
    ok(t.pines.length === 1 && t.w.S.shipments[0].status === 'ALISTADO', 'dentro de los 10 minutos: no vuelve a pedir la clave');
    t.avanzarReloj(t.P.CLAVE_MS + 1);
    t.w.S.shipments[0].status = 'POR ALISTAR';
    t.P.avanzar('a');
    ok(t.pines.length === 2, 'pasados los 10 minutos: la pide otra vez');
    t.P.avanzar('b');
    ok(t.confirmaciones.length === 1 && /Falta la guía de Shalom/.test(t.confirmaciones[0].texto) && t.w.S.shipments[1].status === 'ALISTADO', 'con aviso: pregunta antes y no cambia');
  }

  bloque('Errores que se evitan');
  {
    const t = cargar({pedidos: [{id: 'a', name: 'ANA', status: 'POR ALISTAR'}]});
    t.P.avanzar('a'); t.P.avanzar('a');
    ok(t.pines.length === 1, '⚠️ doble toque: solo cuenta uno');
    ok(t.P.aplicar('a', 'ENVIADO') === false && t.w.S.shipments[0].status === 'POR ALISTAR', 'no se puede saltar pasos por este botón');
    const u = cargar({pedidos: [{id: 'a', name: 'ANA', status: 'POR ALISTAR'}]});
    u.P.aplicar('a', 'ALISTADO');
    u.w.S.shipments[0].status = 'ENVIADO';
    u.P.deshacer();
    ok(u.w.S.shipments[0].status === 'ENVIADO', 'si otro ya lo movió, Deshacer no lo pisa');
  }

  bloque('Papelera con Deshacer');
  {
    const t = cargar({pedidos: [{id: 'a', name: 'ANA', status: 'NUEVO PEDIDO'}]});
    ok(await t.P.aPapelera('a') === true && t.w.S.shipments.length === 0 && t.w.S.trash.length === 1, 'un toque: va a la papelera');
    t.P.deshacer();
    ok(t.w.S.shipments.length === 1 && t.w.S.trash.length === 0 && t.guardados.includes('a') && t.guardados.includes('config'), 'Deshacer: vuelve a la lista y sale de la papelera');
    const g = cargar({pedidos: [{id: 'a', name: 'ANA', status: 'NUEVO PEDIDO'}]});
    await g.P.aPapelera('a');
    const otro = {shipment: {id: 'z'}, deletedAt: 1};
    g.w.S.trash = [otro];
    g.P.deshacer();
    ok(g.w.S.trash.length === 1 && g.w.S.trash[0] === otro && g.w.S.shipments.length === 0, 'si la papelera cambió mientras tanto, Deshacer no toca otro pedido');
    ok(g.P.deshacer() === false && (g.P.ofrecerDeshacer('x', null), g.P.deshacer()) === false, 'Deshacer sin nada pendiente: no hace nada');
    const f = cargar({pedidos: [{id: 'a', name: 'ANA', status: 'NUEVO PEDIDO'}], fallaPapelera: true});
    ok(await f.P.aPapelera('a') === false && f.w.S.shipments.length === 1 && /no se borró/.test(f.toasts[0]), '⚠️ si no se pudo guardar en la papelera, el pedido NO se borra');
  }

  bloque('Conectado al panel');
  {
    const lista = E.leerReal('panel/pantalla/lista.js');
    const ep = E.leerReal('panel/pedidos/estados-papelera.js');
    ok(/\$\{_sig\(s\)\}/.test(lista) && /btn-st-chico/.test(lista) && /openStatus\('\$\{s\.id\}'\)/.test(lista), 'tarjeta: botón principal + ⋯ con todos los estados');
    ok(/\(window\.SiguientePaso \? SiguientePaso\.conClave : openPin\)\(\(\)=>\{ _doOpenStatus\(id\); \}\);/.test(ep), 'la lista completa de estados también recuerda la clave');
    ok(/function openDel\(id\)\{\n  if\(window\.SiguientePaso\) SiguientePaso\.aPapelera\(id\);\n\}/.test(ep), 'borrar usa la papelera con Deshacer');
    const fx = {};
    const pa = {id: 'a', status: 'ALISTADO'};
    const pb = {id: 'b', status: 'ALISTADO'};
    const gu = [];
    // eslint-disable-next-line no-new-func
    const SP = {ofrecerDeshacer: (t, f) => { fx.f = f; }};
    const ofrecer = new Function('window', 'SiguientePaso', 'S', 'save', 'render', 'toast', 'stIcon', (/function _ofrecerDeshacerEstado\(texto, antes, st\)\{[\s\S]*?\n\}/.exec(ep) || [''])[0] + ';return _ofrecerDeshacerEstado;')(
        {SiguientePaso: SP}, SP, {shipments: [pa, pb]}, (id) => gu.push(id), () => {}, () => {}, () => '');
    ofrecer('x', [[pa, 'POR ALISTAR'], [pb, 'POR ALISTAR']], 'ALISTADO');
    pb.status = 'ENVIADO';
    fx.f();
    ok(pa.status === 'POR ALISTAR' && pb.status === 'ENVIADO' && gu.join() === 'a', 'deshacer varios: solo revierte los que siguen igual (no pisa lo que otro movió)');
    ok(/_ofrecerDeshacerEstado\(/.test(ep) && /vuelven\.forEach\(\(\[x,prev\]\)=>\{ x\.status=prev; save\(x\.id\); \}\);/.test(ep), 'cambiar estado desde la lista (uno o varios) también se puede deshacer');
    const sp = E.leerReal('panel/pedidos/siguiente-paso.js');
    ok(/Math\.abs\(dx\) > Math\.abs\(dy\) \* 1\.5/.test(sp) && /data-a="wa"/.test(sp) && !/status\s*=/.test(sp.slice(sp.indexOf('var _gesto'))), 'deslizar solo muestra acciones (WhatsApp, imprimir, editar), no cambia estados');
    ok(/@keyframes deshacerCorre\{from\{transform:scaleX\(1\)\}to\{transform:scaleX\(0\)\}\}/.test(E.leerReal('panel.css')), 'la barra de Deshacer muestra el tiempo que queda');
  }
};
