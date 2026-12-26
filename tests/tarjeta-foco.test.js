'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const T = require('../functions/ticketShalom.js');

function dom() {
  const els = {};
  const mk = (id) => (els[id] = {id, classList: {s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, has(c) { return this.s.has(c); }}, textContent: '', scrollTop: 5});
  ['docsSeccion', 'shalomGuiaBlock', 'docsBody', 'docsArrow', 'pkgBody', 'pkgArrow', 'formTitle'].forEach(mk);
  const hoja = mk('hoja');
  els.formOverlay = {querySelector: () => hoja};
  return {els, hoja};
}

module.exports = async ({bloque, ok}) => {
  bloque('Modo enfocado: el mismo formulario, solo una sección');
  {
    const d = dom();
    const abiertos = [];
    const timers = [];
    const w = {S: {shipments: [{id: 'a', name: 'ANA DEMO', courier: 'SHALOM'}, {id: 'b', name: 'LUIS', courier: 'DELIVERY'}]},
      document: {getElementById: (id) => d.els[id] || null},
      openForm: (id) => { abiertos.push(id); w.PedidoFoco.quitar(); }, toast() {}, setTimeout: (f) => timers.push(f)};
    vm.runInNewContext(E.leerReal('panel/pedidos/pedido-foco.js'), {window: w});
    const F = w.PedidoFoco;
    ok(F.abrir('a', 'docs') === true && abiertos[0] === 'a', 'abre el formulario de siempre (misma forma de guardar)');
    ok(d.hoja.classList.has('foco') && d.els.docsSeccion.classList.has('foco-ok') && !d.els.shalomGuiaBlock.classList.has('foco-ok'), 'deja visible solo Documentos');
    ok(d.els.docsBody.classList.has('open') && d.els.docsArrow.classList.has('open') && d.els.formTitle.textContent === '📎 Documentos del envío · ANA DEMO',
       'con la sección abierta y el título del pedido');
    ok(d.hoja.scrollTop === 0, 'arranca arriba');
    ok(F.abrir('a', 'shalom') && d.els.shalomGuiaBlock.classList.has('foco-ok') && !d.els.docsSeccion.classList.has('foco-ok') && d.els.pkgBody.classList.has('open') &&
       /🚌 Shalom · ANA DEMO/.test(d.els.formTitle.textContent), 'el 🚌 deja visible solo lo de Shalom, con paquete y clave abiertos');
    ok(F.abrir('b', 'shalom') === false && abiertos.length === 2, 'en un pedido que no es de Shalom, no');
    ok(F.abrir('x', 'docs') === false && F.abrir('a', 'otro') === false, 'pedido o modo desconocido: no');
    F.quitar();
    ok(!d.hoja.classList.has('foco') && !d.els.shalomGuiaBlock.classList.has('foco-ok') && F.modo() === '', 'quitar deja el formulario completo');
    const pf = E.leerReal('panel/pedidos/pedido-form.js');
    ok(/^function openForm\(id\)\{\s*if\(window\.PedidoFoco\) PedidoFoco\.quitar\(\);/.test(pf), '⚠️ abrir con ✏️ siempre muestra el formulario completo');
    const css = E.leerReal('panel.css');
    ok(/#formOverlay \.sheet\.foco>\*:not\(\.sheet-handle\):not\(\.sheet-title\):not\(\.foco-ok\):not\(#btnGuardarEnvio\):not\(\.btn-sec\)\{display:none!important\}/.test(css),
       'oculta lo demás sin borrarlo (Guardar y Cancelar quedan)');
    const html = E.leerReal('index.html');
    ok(/<div class="docs-accordion" id="docsSeccion">/.test(html), 'la sección de documentos tiene su id');
  }

  bloque('Tarjeta: botones nuevos');
  {
    const li = E.leerReal('panel/pantalla/lista.js');
    const acc = li.slice(li.indexOf('<div class="card-actions">'), li.indexOf('btn-del'));
    ok(/\$\{\/SHALOM\/i\.test\(s\.courier\|\|''\)\?`<button class="btn-edit btn-foco" onclick="if\(window\.PedidoFoco\)PedidoFoco\.abrir\('\$\{s\.id\}','shalom'\)" aria-label="Shalom de este pedido"/.test(acc),
       '🚌 al inicio, solo en pedidos de Shalom, con nombre accesible');
    ok(acc.indexOf("'shalom')") < acc.indexOf('_estadoClasico(s)') && acc.indexOf("'docs')") > acc.indexOf('_estadoTotal(s)') &&
       acc.indexOf("'docs')") < acc.indexOf("openForm('${s.id}')"), 'orden: 🚌 · estado · 📎 · ✏️ · 🗑️');
    ok(/aria-label="Documentos del envío" title="Documentos del envío">📎<\/button>/.test(acc), '📎 con nombre accesible');
    const tk = E.leerReal('panel/shalom/tracking.js');
    ok(/\(guia&&\(!window\.TicketModule\|\|!TicketModule\.puedeJalar\|\|TicketModule\.puedeJalar\(s\)\.ok\)\?'<button class="trk-btn trk-btn-ticket" onclick="if\(window\.TicketModule\)TicketModule\.desdeTarjeta\(/.test(tk) &&
       tk.indexOf('trk-btn-ticket') > tk.indexOf('📋 Historial</button>'), '🧾 Ticket al lado de Historial, solo con guía');
  }

  bloque('Ticket desde la tarjeta: jala y guarda, sin abrir otra página');
  {
    const src = E.leerReal('panel/shalom/ticket.js');
    const hecho = {toasts: [], abiertos: [], pedidas: [], confirmar: true};
    const S = {shipments: [{id: 'a', shalomGuia: '108241107', shalomCodigo: 'MKDP', trackingStatus: 'EN TRÁNSITO'}]};
    const w = {S, toast: (t) => hecho.toasts.push(t), confirm: () => hecho.confirmar, render() { hecho.render = true; },
      open: (u) => { hecho.abiertos.push(u); return {}; },
      Shalom: {ticket: async (id, g, t, c) => { hecho.pedidas.push([id, g, t, c]); return w._r; }}};
    const doc = {readyState: 'complete', getElementById: () => null, addEventListener() {}};
    vm.runInNewContext(src, {window: w, document: doc, setTimeout: () => 0});
    const K = w.TicketModule;
    w._r = {ok: true, doc: {d: 'https://firebasestorage.googleapis.com/t.pdf?alt=media&token=x', origen: 'shalom', guia: '108241107'}};
    await K.desdeTarjeta('a');
    ok(hecho.pedidas[0].join() === 'a,108241107,ticket,MKDP' && S.shipments[0].docGuia.guia === '108241107' && hecho.render,
       'jala el ticket con guía y código del pedido y lo guarda en Guía / Ticket');
    ok(hecho.abiertos.length === 0, '⚠️ no abre ninguna pestaña ni página');
    ok(/Ticket de Shalom guardado ✓ — míralo en 📎 Documentos/.test(hecho.toasts.pop()), 'avisa dónde verlo');
    hecho.pedidas.length = 0;
    const r = await K.desdeTarjeta('a');
    ok(r.yaEstaba && !hecho.pedidas.length && /ya está guardado/.test(hecho.toasts.pop()) && !hecho.abiertos.length,
       'si ya está guardado de esa guía, solo avisa (no gasta otra consulta)');
    S.shipments[0].docGuia = {d: 'https://x/otro.pdf', origen: 'shalom', guia: '99999999'};
    await K.desdeTarjeta('a');
    ok(hecho.pedidas.length === 1, 'si es de otra guía, lo vuelve a pedir');
    S.shipments[0].docGuia = {d: 'https://x/mano.jpg'};
    hecho.confirmar = false; hecho.pedidas.length = 0;
    ok(await K.desdeTarjeta('a') === null && !hecho.pedidas.length, 'si hay una guía subida a mano, pregunta antes de reemplazarla');
    hecho.confirmar = true;
    S.shipments[0].docGuia = null;
    w._r = {ok: false, motivo: 'NO_ENCONTRADO', detalle: 'x'};
    await K.desdeTarjeta('a');
    ok(/no encontró el ticket/.test(hecho.toasts.pop()) && !S.shipments[0].docGuia, 'si falla, lo dice y no toca el pedido');
    S.shipments.push({id: 'b'});
    ok(await K.desdeTarjeta('b') === null && /no tiene guía/.test(hecho.toasts.pop()), 'sin guía: lo dice');
    hecho.pedidas.length = 0;
    const ahora = Date.parse('2026-12-26T12:00:00Z');
    const reg = (horas) => ({id: 'c', shalomGuia: '109600409', shalomEstado: 'REGISTRADO', shalomRegistradoEn: new Date(ahora - horas * 3600000).toISOString()});
    ok(K.puedeJalar(reg(61), ahora).motivo === 'vencida' && K.puedeJalar(reg(2), ahora).motivo === 'no_en_shalom', 'solo registrado: «no está en Shalom»; pasadas 24 h: «venció»');
    ok(K.puedeJalar({shalomGuia: '1', trackingStatus: 'En tránsito'}).ok && K.puedeJalar({shalomGuia: '1', trackingStatus: 'EN ORIGEN'}).ok && K.puedeJalar({shalomGuia: '1', trackingStatus: 'Entregado'}).ok,
       'en origen, en tránsito, en destino o entregado: sí hay ticket');
    S.shipments.push(Object.assign(reg(61), {shalomRegistradoEn: new Date(Date.now() - 61 * 3600000).toISOString()}));
    const rv = await K.desdeTarjeta('c');
    ok(rv.motivo === 'vencida' && !hecho.pedidas.length && /Venció el plazo de 24 h/.test(hecho.toasts.pop()), '⚠️ venció el plazo: no deja jalar ni gasta una consulta a Shalom');
    S.shipments.find((x) => x.id === 'c').shalomRegistradoEn = new Date().toISOString();
    ok((await K.desdeTarjeta('c')).motivo === 'no_en_shalom' && !hecho.pedidas.length && /Todavía no está en Shalom/.test(hecho.toasts.pop()), '⚠️ todavía no lo dejaste en la agencia: tampoco');
  }

  bloque('El ticket guarda de qué guía es');
  {
    const PDF = Buffer.from('%PDF-1.4 x');
    let g = null;
    const r = await T.jalar({pedidoId: 'id_1', orderNumber: '108241107'}, {
      leerPedido: async () => ({courier: 'SHALOM', shalomGuia: '108241107', status: 'ENVIADO', trackingStatus: 'En tránsito'}),
      instancia: async () => 'inst-12345678', descargar: async () => ({ok: true, bytes: PDF, tipo: 'application/pdf'}),
      subir: async () => 'https://firebasestorage.googleapis.com/x', guardar: async (c) => { g = c; }});
    ok(r.ok && g.docGuia.guia === '108241107', 'docGuia.guia queda guardada');
  }

  bloque('Guía Shalom: el estado al lado del título');
  {
    const html = E.leerReal('index.html');
    ok(/<span class="guia-cab">\s*<span[^>]*>🚌 Guía Shalom \(opcional\)<\/span>\s*<span id="fShalomEstado"/.test(html), 'el estado queda pegado a «Guía Shalom (opcional)»');
    ok(/\.guia-cab\{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0\}/.test(E.leerReal('panel.css')), 'y baja de línea si no entra');
  }

  bloque('Ayuda al día');
  {
    const a = E.leerReal('panel/pantalla/ayuda.js');
    ok(/El botón 📎 abre <b>solo los Documentos del envío<\/b>/.test(a) && /el 🚌 abre <b>solo lo de Shalom<\/b>/.test(a), 'explica 📎 y 🚌');
    ok(/Con <b>🧾 Ticket<\/b> de la tarjeta jalas el ticket de Shalom sin abrir el pedido ni otra página/.test(a) && /Dice que Shalom no encontró el ticket/.test(a), 'explica el ticket desde la tarjeta y qué hacer si no aparece');
  }
};
