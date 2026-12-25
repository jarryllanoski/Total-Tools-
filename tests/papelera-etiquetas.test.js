'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

const DIA = 864e5;

function montar(op) {
  const o = op || {};
  const hecho = {escritos: [], borrados: [], ship: [], guardados: [], toasts: [], confirmaciones: [], deshacer: null, render: 0};
  const S = {shipments: (o.pedidos || []).map((x) => Object.assign({}, x)), trash: o.viejos || []};
  const w = {S, Seleccion: {quitar() {}},
    toast: (t) => hecho.toasts.push(t), save: (id) => hecho.guardados.push(id), render: () => { hecho.render++; },
    confirmar: (op2) => hecho.confirmaciones.push(op2), openOverlay() {},
    _fbWriteTrashItem: async (id, item) => { if (o.falla && o.falla === id) throw new Error('x'); hecho.escritos.push([id, item]); },
    _fbDeleteShipment: (id) => hecho.ship.push(id),
    _fbDeleteTrashItem: async (id) => { hecho.borrados.push(id); },
    _fbLeerPapelera: async () => { if (o.nubeFalla) throw new Error('x'); return o.nube || []; },
    SiguientePaso: {ofrecerDeshacer: (t, f) => { hecho.deshacer = [t, f]; }},
    document: {getElementById: () => null}};
  vm.runInNewContext(E.leerReal('panel/pedidos/papelera.js'), {window: w, Date});
  return {P: w.Papelera, S, hecho, w};
}

module.exports = async ({bloque, ok}) => {
  bloque('Borrado antitontos: siempre pregunta, con la lista y los avisos');
  {
    const m = montar({pedidos: [{id: 'a', name: 'ANA <b>', status: 'ENVIADO', shalomGuia: '108241107', cost: '50'}, {id: 'b', name: 'LUIS', status: 'NUEVO PEDIDO'}]});
    ok(m.P.preguntar(['a', 'b', 'zz']) === true && m.S.shipments.length === 2, 'preguntar no borra nada todavía');
    const c = m.hecho.confirmaciones[0];
    ok(/Mover 2 pedidos a la papelera/.test(c.html) && /ANA &lt;b&gt;/.test(c.html) && c.textoSi === 'Mover 2 a la papelera', 'muestra cuántos y quiénes (escapado)');
    ok(/tiene guía de Shalom 108241107/.test(c.html) && /debe S\/ 50\.00/.test(c.html) && /está en ENVIADO/.test(c.html), 'avisa si tiene guía, deuda o va avanzado');
    ok(montar().P.avisosDe({status: 'FINALIZADO', cost: '50'}).length === 0, 'un finalizado no avisa deuda');
    ok(m.P.preguntar([]) === false && /Selecciona/.test(m.hecho.toasts.pop()), 'sin pedidos: lo dice');
    await c.alConfirmar();
    ok(m.S.shipments.length === 0 && m.hecho.escritos.map((x) => x[0]).join() === 'a,b' && m.hecho.ship.join() === 'a,b', 'al confirmar: primero la papelera, luego se borra');
    ok(/2 pedidos se movieron a la papelera/.test(m.hecho.deshacer[0]), 'y ofrece Deshacer');
    m.hecho.deshacer[1]();
    ok(m.S.shipments.length === 2 && m.hecho.borrados.join() === 'a,b' && m.hecho.guardados.join() === 'a,b', 'Deshacer: vuelven y salen de la papelera');
    const dd = montar({pedidos: [{id: 'a', name: 'ANA'}]});
    const hh = await dd.P.mover(['a']);
    dd.S.shipments.push({id: 'a', name: 'ANA OTRA'});
    dd.hecho.deshacer[1]();
    ok(dd.S.shipments.length === 1 && dd.S.shipments[0].name === 'ANA OTRA' && hh.length === 1, 'Deshacer no duplica si el pedido ya volvió');
    const f = montar({pedidos: [{id: 'a', name: 'ANA'}, {id: 'b', name: 'LUIS'}], falla: 'b'});
    await f.P.mover(['a', 'b']);
    ok(f.S.shipments.map((x) => x.id).join() === 'b' && /el pedido no se borró/.test(f.hecho.toasts[0]) && f.hecho.ship.join() === 'a',
       '⚠️ si no se pudo guardar en la papelera, ese pedido NO se borra');
  }

  bloque('Papelera: un registro por pedido, sin duplicados');
  {
    const ahora = Date.now();
    const ana = (d) => ({shipment: {id: 'a', name: 'ANA'}, deletedAt: ahora - d * DIA});
    const v = montar().P.vigentes([ana(6), ana(5), ana(4), {shipment: {id: 'b'}, deletedAt: ahora - 31 * DIA}, null, {shipment: {}, deletedAt: ahora}], ahora);
    ok(v.length === 1 && v[0].deletedAt === ahora - 4 * DIA, 'el mismo pedido repetido queda una vez (el más reciente); lo vencido no sale');
    ok(montar().P.vigentes([ana(2), ana(9)], ahora)[0].deletedAt === ahora - 2 * DIA, 'gana el más reciente aunque venga primero');
    ok(montar().P.vencidos([ana(31), ana(2)], ahora).join() === 'a', 'sabe cuáles pasaron los 30 días');
    const m = montar({pedidos: [{id: 'vivo', name: 'VIVO'}], viejos: [ana(6), ana(5), {shipment: {id: 'c', name: 'C'}, deletedAt: ahora - DIA}],
      nube: [{shipment: {id: 'a', name: 'ANA'}, deletedAt: ahora - 5 * DIA, _id: 'a'}, {shipment: {id: 'x'}, deletedAt: ahora - 40 * DIA, _id: 'x'},
        {shipment: {id: 'vivo'}, deletedAt: ahora - DIA, _id: 'vivo'}]});
    const r = await m.P.cargar();
    ok(r.ok && r.lista.map((x) => x.shipment.id).sort().join() === 'a,c', 'mezcla la nube con la lista vieja, sin repetir');
    ok(m.hecho.escritos.map((x) => x[0]).join() === 'c', 'lo que solo estaba en la lista vieja se sube a la nube (migración)');
    ok(m.S.trash.length === 0 && m.hecho.guardados.includes('config'), 'y la lista vieja de la configuración se vacía');
    ok(m.hecho.borrados.includes('x') && m.hecho.borrados.includes('vivo'), 'borra los vencidos y los que ya volvieron a la lista');
    const n = montar({nubeFalla: true, viejos: [ana(1)]});
    const rn = await n.P.cargar();
    ok(!rn.ok && rn.lista.length === 1 && n.S.trash.length === 1, 'si la nube no responde, muestra lo local sin borrar nada');
  }

  bloque('Recuperar');
  {
    const ahora = Date.now();
    const m = montar({pedidos: [], nube: [{shipment: {id: 'a', name: 'ANA', sel: true}, deletedAt: ahora - DIA, _id: 'a'}]});
    await m.P.cargar();
    ok(await m.P.recuperar('a') === true && m.S.shipments[0].id === 'a' && !('sel' in m.S.shipments[0]), 'vuelve a la lista (sin marcas de selección)');
    ok(m.hecho.borrados.includes('a') && m.hecho.guardados.includes('a') && m.P._cache().length === 0, 'y se borra su registro de la papelera (no reaparece)');
    const d = montar({pedidos: [{id: 'a', name: 'ANA'}]});
    d.P._cache().push({shipment: {id: 'a'}, deletedAt: ahora});
    await d.P.cargar();
    ok(await d.P.recuperar('a') === false, 'si ya está en la lista, no lo duplica');
  }

  bloque('Papelera: conectado al panel');
  {
    const pin = E.leerReal('panel/pedidos/pin-papelera.js');
    ok(/if\(sel\.length && window\.Papelera\)\{ Papelera\.preguntar\(sel\.map\(s=>s\.id\)\); return; \}\s*openTrash\(\);/.test(pin), '🗑️ de la barra: con marcados pregunta, sin marcados abre la papelera (nunca borra directo)');
    ok(/function openTrash\(\)\{ if\(window\.Papelera\) Papelera\.abrir\(\); \}/.test(pin), 'la papelera se lee de la nube al abrirla');
    ok(/window\._fbLeerPapelera = async \(\) => fsList\(`\$\{RAIZ\}\/trash\/items`\);/.test(E.leerReal('panel/datos/nube.js')), 'un registro por pedido en trash/items');
  }

  bloque('Todas las etiquetas: monto al centro y total arriba');
  {
    const li = E.leerReal('panel/pantalla/lista.js');
    const ctx = {};
    vm.runInNewContext(li.slice(li.indexOf('function entregadoShalom'), li.indexOf('function openAllLabels')) + ';this.m=montoPorCobrar;this.e=entregadoShalom;', ctx);
    const lista = [{status: 'ENVIADO', cost: '100'}, {status: 'FINALIZADO', cost: '50'}, {status: 'LLEGÓ A DESTINO', cost: '30', trackingStatus: 'Entregado'},
      {status: 'PENDIENTE DE PAGO', cost: 'x'}, {status: 'NUEVO PEDIDO', cost: '20.5'}];
    ok(ctx.m(lista) === 120.5, 'el total no cuenta finalizados ni lo que Shalom ya entregó');
    ok(ctx.e({trackingStatus: 'ENTREGADO'}) && !ctx.e({trackingStatus: 'En tránsito'}) && !ctx.e({}), 'reconoce «entregado» de Shalom');
    ok(/fila\('sopt-todos',"setFilt\(''\);closeOverlay\('allLabelsOverlay'\)",'📋 TODOS',total,S\.shipments\.length/.test(li), 'TODOS con el total y la cantidad');
    ok(/<span class="sf-nom">\$\{nombre\}<\/span><span class="sf-monto\$\{monto>0\?' debe':''\}">\$\{_fmtSoles\(monto\)\}<\/span><span class="sf-cnt">\$\{cnt\}<\/span>/.test(li) &&
       !/position:absolute;left:50%/.test(li.slice(li.indexOf('function openAllLabels'), li.indexOf('function pintarSync'))), 'nombre, monto y cantidad en columnas: ya no se montan');
    ok(/\.sopt-fila\{display:grid!important;grid-template-columns:minmax\(0,1fr\) auto minmax\(0,1fr\)/.test(E.leerReal('panel.css')), 'el monto queda al centro');
  }

  bloque('LLEGÓ A DESTINO → FINALIZADO, con aviso');
  {
    const ep = E.leerReal('panel/pedidos/estados-papelera.js');
    ok(/\(all\[curIdx\]==='LLEGÓ A DESTINO' && st==='FINALIZADO'\)/.test(ep), 'se puede finalizar directo desde Llegó a destino');
    const sp = E.leerReal('panel/pedidos/siguiente-paso.js');
    const ctx = {MontoPedido: {de: (p) => (p.cost > 0 ? {tipo: 'debe', texto: 'S/ ' + p.cost} : null)}};
    vm.runInNewContext(sp.slice(sp.indexOf('  function avisos(s, destino){'), sp.indexOf('  function boton(s){')).replace(/global\./g, 'this.') + ';this.f=avisos;', ctx);
    ok(ctx.f({courier: 'SHALOM', trackingStatus: 'En destino', cost: 20}, 'FINALIZADO').join() === 'Tiene saldo pendiente de S/ 20,Shalom todavía no dice entregado', 'avisa si falta pagar o Shalom no dice entregado');
    ok(ctx.f({courier: 'SHALOM', trackingStatus: 'Entregado', cost: 0}, 'FINALIZADO').length === 0 && ctx.f({courier: 'DELIVERY'}, 'FINALIZADO').length === 0, 'pagado y entregado (o sin Shalom): sin aviso');
  }

  bloque('El PIN se puede escribir con el teclado (PC)');
  {
    const pin = E.leerReal('panel/pedidos/pin-papelera.js');
    const tocados = []; let borrado = 0; let cerrado = 0;
    const o = {classList: {contains: () => true}};
    const ctx = {$: () => o, pinTap: (d) => tocados.push(d), pinDel: () => { borrado++; }, closeOverlay: () => { cerrado++; }, _pinCallback: 1, document: {addEventListener() {}}};
    vm.runInNewContext(pin.slice(pin.indexOf('function _pinTecla'), pin.indexOf('function pinTap')) + ';this.f=_pinTecla;', ctx);
    const ev = (k) => ({key: k, preventDefault() {}});
    ctx.f(ev('4')); ctx.f(ev('8')); ctx.f(ev('a')); ctx.f(ev('Backspace')); ctx.f(ev('Escape'));
    ok(tocados.join('') === '48' && borrado === 1 && cerrado === 1, 'números escriben, Retroceso borra, Escape cierra');
    o.classList.contains = () => false; ctx.f(ev('9'));
    ok(tocados.length === 2, 'solo con el PIN abierto');
  }
};
