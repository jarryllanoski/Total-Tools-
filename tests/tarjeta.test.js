'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function cargar() {
  const lista = E.leerReal('panel/pantalla/lista.js');
  const ctx = vm.createContext({});
  const trozo = lista.slice(lista.indexOf('const CARD_PASOS='), lista.indexOf('function cardHTML(s){'));
  vm.runInContext([/function escH\(s\)\{.*\}/, /function escJs\(s\)\{.*\}/].map((r) => (r.exec(lista) || [''])[0]).join('\n') + '\n' + trozo +
    ';this.api={pasoDe,_pasosCard,_detalleItems,detalleAbierto,detalleToggle,_detalleAbre,_detalleCierra,CARD_PASOS};', ctx);
  return ctx.api;
}

module.exports = async ({bloque, ok}) => {
  bloque('Tarjeta: mini línea de pasos');
  {
    const A = cargar();
    const esperado = {'NUEVO PEDIDO': 0, 'EN PROCESO': 0, 'POR ALISTAR': 1, 'ALISTADO': 1, 'ENVIADO': 2, 'LLEGÓ A DESTINO': 3, 'PENDIENTE DE PAGO': 3, 'FINALIZADO': 4, 'ENTREGADO': 4};
    ok(Object.keys(esperado).every((st) => A.pasoDe(st) === esperado[st]), 'las 8 etiquetas fijas caen en su paso (5 pasos)');
    ok(A.pasoDe(' enviado ') === 2 && A.pasoDe(null) === -1 && A.pasoDe('ETIQUETA PROPIA') === -1, 'tolera espacios y minúsculas; etiquetas propias: sin línea');
    const h = A._pasosCard({status: 'ENVIADO'});
    ok((h.match(/<span class="hecho">/g) || []).length === 2 && /<span class="ahora">/.test(h) && (h.match(/<span class="">/g) || []).length === 2 && /<small>Enviado<\/small>/.test(h),
       'pasos hechos, el actual y los que faltan');
    ok(/aria-label="Paso 3 de 5: Enviado"/.test(h), 'se lee también sin mirar el color (lector de pantalla)');
    ok(A._pasosCard({status: 'OTRA'}) === '', 'etiqueta propia: no inventa pasos');
  }

  bloque('Tarjeta: detalles plegables');
  {
    const A = cargar();
    const s = {id: 'id_1', status: 'POR ALISTAR', address: 'Av. 1', notes: 'n', docTicket: {}, docGuia: {}, links: [{u: 'https://x'}]};
    ok(A._detalleItems(s, 'a', '').join(' · ') === '🏠 Dirección · 📝 Nota · 🖼️ 2 fotos · 🔗 1 link · 💬 1 mensaje', 'el resumen dice qué hay adentro, con singular y plural');
    ok(A._detalleItems({courier: 'ENCOMIENDA SHALOM', ciudadDestino: 'Arequipa'}, '', '').join() === '📦 Destino', 'encomienda: «Destino»');
    ok(A._detalleItems({docGuia: {}}, '', '').join() === '🖼️ 1 foto' && A._detalleItems({links: [{}, {}]}, 'a', 'b').join(' · ') === '🔗 2 links · 💬 2 mensajes', 'singular con 1, plural con varios');
    ok(A._detalleItems({id: 'x'}, '', '').length === 0 && A._detalleAbre({id: 'x'}, '', '') === '' && A._detalleCierra({id: 'x'}, '', '') === '', 'sin nada que mostrar: no aparece «Detalles»');
    ok(/<details class="card-det" open/.test(A._detalleAbre(s, '', '')) && A._detalleCierra(s, '', '') === '</details>', 'pedido activo: abierto por defecto');
    ok(['FINALIZADO', 'ENTREGADO', 'CANCELADO'].every((st) => !/ open/.test(A._detalleAbre(Object.assign({}, s, {id: 'f' + st, status: st}), '', ''))), 'finalizado, entregado o cancelado: cerrado (la lista ocupa menos)');
    A.detalleToggle('id_1', false);
    ok(!/ open/.test(A._detalleAbre(s, '', '')) && A.detalleAbierto(s) === false, 'si lo cierras, sigue cerrado al repintar');
    A.detalleToggle('id_2', true);
    ok(A.detalleAbierto({id: 'id_2', status: 'FINALIZADO'}) === true, 'y si abres uno finalizado, sigue abierto');
    ok(/ontoggle="detalleToggle\('id_1',this\.open\)"/.test(A._detalleAbre(s, '', '')), 'recuerda cada cambio');
    ok(/ontoggle="detalleToggle\('\\u0027\)alert\(1\)/.test(A._detalleAbre({id: "')alert(1)", status: 'POR ALISTAR', notes: 'x'}, '', '')), 'id raro: escapado');
  }

  bloque('Tarjeta: jerarquía en 3 niveles, sin perder nada');
  {
    const lista = E.leerReal('panel/pantalla/lista.js');
    const c = lista.slice(lista.indexOf('function cardHTML(s){'), lista.indexOf('function dlvDriverBlock'));
    const pos = (t) => c.indexOf(t);
    ok(pos('class="card-top"') < pos('class="card-meta"') && pos('class="card-meta"') < pos('${_pasosCard(s)}'), 'nivel 1 nombre y botones; nivel 2 datos y pasos');
    ok(pos('${_pasosCard(s)}') < pos('${_resenaCard(s)}') && pos('${_reclamoCard(s)}') < pos('${_detalleAbre(s,m1,m2)}') &&
       pos('Tracking.renderCardBlock(s)') < pos('${_detalleAbre(s,m1,m2)}') && pos('${dlvDriverBlock(s)}') < pos('${_detalleAbre(s,m1,m2)}'),
       'reseña, garantía, Shalom y motorizado siempre a la vista (piden atención)');
    const a = pos('${_detalleAbre(s,m1,m2)}');
    const z = pos('${_detalleCierra(s,m1,m2)}');
    ok(a < pos('class="card-addr"') && pos('${cardDocs(s,gChk,tChk,eChk)}') < z && pos('class="card-note"') < z && pos('class="card-msgs"') < z,
       'nivel 3 plegable: dirección, nota, fotos y links, mensajes rápidos');
    ok(z < pos('class="card-actions"') && /openStatus\('\$\{s\.id\}'\)/.test(c) && /openForm\('\$\{s\.id\}'\)/.test(c) && /openDel\('\$\{s\.id\}'\)/.test(c),
       'los botones de estado, editar y borrar siguen fuera, siempre a mano');
    const css = E.leerReal('panel.css');
    ok(/\.card-pasos span\.hecho\{background:var\(--accion\)\}/.test(css) && /\.card-det\[open\]>summary:before\{transform:rotate\(45deg\)\}/.test(css), 'estilos con la paleta');
  }
};
