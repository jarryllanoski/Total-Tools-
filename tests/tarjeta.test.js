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

  function pintar(estilo, s) {
    const lista = E.leerReal('panel/pantalla/lista.js');
    const trozo = lista.slice(lista.indexOf('function _esClasico(){'), lista.indexOf('function dlvDriverBlock(s){'));
    const ctx = vm.createContext({
      document: {documentElement: {getAttribute: (k) => (k === 'data-estilo' ? estilo : null)}},
      S: {msgTemplates: {}}, Seleccion: {tiene: () => false}, _filt: 'ALISTADO', _qrMove: {}, _pedidoMarcado: '',
      escH: (x) => String(x == null ? '' : x), escJs: (x) => String(x), esUsuarioWA: () => false, fillVars: (x) => x,
      stClass: () => 'st-env', stIcon: () => '', _btnImprimir: () => '', _montoCard: () => '', NroComprobante: null,
      _pasosCard: () => '[PASOS]', _resenaCard: () => '[RESENA]', _reclamoCard: () => '[RECLAMO]', cardDocs: () => '[DOCS]',
      dlvDriverBlock: () => '[MOTORIZADO]', Tracking: {renderCardBlock: () => '[TRACKING]'}, _detalleAbre: () => '[DETALLES<]',
      _detalleCierra: () => '[DETALLES>]', _sig: () => '[SIGUIENTE]', window: {},
    });
    vm.runInContext(trozo + ';this.c=cardHTML;', ctx);
    return ctx.c(Object.assign({id: 'p1', name: 'ANA', phone: '999', status: 'ALISTADO', address: 'Av. Inventada 1', notes: 'nota', shalomGuia: '105789361'}, s || {}));
  }

  bloque('Tarjeta clásica (por defecto): como antes');
  {
    const h = pintar(null);
    const pos = (t) => h.indexOf(t);
    ok(pos('[PASOS]') < 0 && pos('[DETALLES<]') < 0 && pos('[DETALLES>]') < 0, 'sin línea de pasos ni el desplegable «Detalles»');
    ok(pos('class="card-addr"') > pos('class="card-meta"') && pos('class="card-note"') > pos('class="card-addr"') && pos('[DOCS]') > pos('class="card-note"'),
       'dirección, nota y fotos/links a la vista, debajo de los datos');
    ok(pos('[TRACKING]') > pos('[DOCS]') && pos('[MOTORIZADO]') > pos('[TRACKING]') && pos('class="card-actions"') > pos('[MOTORIZADO]'), '⚠️ el bloque de Tracking (la guía) abajo, como antes');
    ok(pos('[RESENA]') > pos('class="card-note"') && pos('[RECLAMO]') < pos('[DOCS]'), 'reseña y garantía donde estaban');
    ok(pos('[SIGUIENTE]') < 0 && (h.match(/class="btn-st /g) || []).length === 1 && !/btn-st-chico/.test(h) && /ALISTADO<\/button>/.test(h),
       'un solo botón de estado, con el nombre de la etiqueta, que abre la lista');
    ok(pintar('clasico') === h, 'data-estilo="clasico" es igual al de por defecto');
  }

  bloque('Tarjeta Total (opción): la de la última versión');
  {
    const h = pintar('total');
    const pos = (t) => h.indexOf(t);
    ok(pos('[PASOS]') > pos('class="card-meta"') && pos('[TRACKING]') < pos('[DETALLES<]') && pos('class="card-addr"') > pos('[DETALLES<]') &&
       pos('[DOCS]') < pos('[DETALLES>]') && pos('[DETALLES>]') < pos('class="card-actions"'), 'pasos, Tracking arriba y lo demás en «Detalles»');
    ok(pos('[SIGUIENTE]') > pos('class="card-actions"') && /btn-st-chico/.test(h), 'botón «siguiente paso» + ⋯');
  }

  bloque('Los dos estilos tienen lo mismo (nada se pierde)');
  {
    const piezas = ['class="card-top"', 'class="card-meta"', 'class="card-addr"', 'class="card-note"', '[RESENA]', '[RECLAMO]', '[DOCS]', '[TRACKING]', '[MOTORIZADO]',
      'openStatus(', 'openForm(', 'openDel('];
    ok(['clasico', 'total'].every((e) => piezas.every((x) => pintar(e).indexOf(x) >= 0)), 'clásico y Total muestran las mismas piezas');
    const lista = E.leerReal('panel/pantalla/lista.js');
    ok(/window\.addEventListener\('tt:estilo',\(\)=>\{ if\(typeof renderYa==='function'\) renderYa\(\); \}\);/.test(lista) &&
       /global\.dispatchEvent\(new global\.Event\('tt:estilo'\)\)/.test(E.leerReal('panel/pantalla/tema.js')), 'al cambiar de estilo, la lista se vuelve a pintar');
    const ep = E.leerReal('panel/pedidos/estados-papelera.js');
    ok(/const av = _avisosDeCambio\(lista, st\);/.test(ep) && /textoSi: 'Cambiar igual'/.test(ep) && /applyStatus\(st, true\)/.test(ep),
       '⚠️ la lista de etiquetas también avisa (falta la guía, saldo pendiente) antes de cambiar');
  }
};
