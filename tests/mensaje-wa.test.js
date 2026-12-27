'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const MP = require('../functions/montoPedido.js');

function cargar(extra) {
  const w = Object.assign({MontoPedido: MP, S: {msgTemplates: {}, shipments: []}}, extra || {});
  vm.runInNewContext(E.leerReal('panel/pedidos/mensaje-wa.js'), {window: w});
  return {W: w.MensajeWA, w};
}

const link = (id) => 'https://total-tools-24ce8.web.app/seguimiento.html?seg=t1_' + id;
const base = (extra) => Object.assign({id: 'p1', name: 'JIMMY ANTONIO SIMON', phone: '956119735', courier: 'SHALOM', monto: '144', cost: '0',
  trackingOrderNumber: '109754322', trackingOrderCode: 'hdjh', shalomClave: '4821', agenciaNombre: 'Shalom Marcona',
  docGuia: {d: 'https://firebasestorage.googleapis.com/v0/b/x/o/ticket.pdf?alt=media&token=t'}}, extra || {});

module.exports = async ({bloque, ok}) => {
  bloque('WhatsApp: mensaje según la etiqueta');
  {
    const {W} = cargar();
    const env = W.predeterminado(base({status: 'ENVIADO'}), link);
    ok(/^Hola Jimmy, tu pedido ya va en camino por SHALOM\./.test(env) && /Orden: 109754322/.test(env) && /Código: HDJH/.test(env) && /seg=t1_p1/.test(env) && /Tu ticket: https:\/\/firebasestorage/.test(env),
       'enviado: primer nombre, orden, código, link de seguimiento y link del ticket');
    ok(!/4821|Clave/.test(env), 'enviado: sin la clave (todavía no hace falta)');
    const lleg = W.predeterminado(base({status: 'LLEGÓ A DESTINO'}), link);
    ok(/llegó a Shalom Marcona/.test(lleg) && /Clave de recojo: 4821/.test(lleg), '⚠️ llegó y ya pagó: va la clave');
    const debe = W.predeterminado(base({status: 'LLEGÓ A DESTINO', cost: '100'}), link);
    ok(W.variables(base({cost: '100'}), link).clave === '' && W.variables(base(), link).clave === '4821', '{clave} vacía si debe');
    ok(!/4821/.test(debe) && /Saldo pendiente: S\/ 100\.00/.test(debe) && /te enviamos la clave apenas confirmemos tu pago/i.test(debe), '⚠️ si falta pagar: sin clave, con el saldo');
    const sinGuia = W.predeterminado(base({status: 'ENVIADO', trackingOrderNumber: '', trackingOrderCode: '', shalomGuia: '', docGuia: null}), link);
    ok(!/Orden:|Código:|ticket/.test(sinGuia) && /seg=t1_p1/.test(sinGuia), 'sin guía: el mensaje no menciona orden, código ni ticket');
    const olva = W.predeterminado(base({status: 'LLEGÓ A DESTINO', courier: 'OLVA', agenciaNombre: ''}), link);
    ok(!/Código:|Clave/.test(olva) && /llegó a su destino/.test(olva), 'otro courier: sin datos de Shalom');
    ok(/Hola Jimmy, recibimos tu pedido por S\/ 144/.test(W.predeterminado(base({status: 'NUEVO PEDIDO'}), link)), 'nuevo pedido con el monto');
    ok(/saldo pendiente de S\/ 100/.test(W.predeterminado(base({status: 'PENDIENTE DE PAGO', cost: '100'}), link)), 'pendiente de pago con el saldo');
    ok(/gracias por tu compra/.test(W.predeterminado(base({status: 'FINALIZADO'}), link)) && /te escribimos por tu pedido/.test(W.predeterminado(base({status: 'OTRA'}), link)), 'finalizado y etiquetas propias');
    ok(Object.keys(W.PLANTILLAS).length === 8, 'un mensaje sugerido para cada etiqueta fija');
    const {W: W2} = cargar({S: {msgTemplates: {ENVIADO: ['Hola {nombre}, va tu orden {orden}', '']}}, fillVars: (t, s) => t.replace('{nombre}', s.name).replace('{orden}', '1')});
    ok(W2.mensaje(base({status: 'ENVIADO'}), link) === 'Hola JIMMY ANTONIO SIMON, va tu orden 1', 'si escribiste tu Mensaje A, se usa el tuyo');
  }

  bloque('WhatsApp: enviar y marcar');
  {
    const abiertos = []; const guardados = []; const notas = [];
    const s = base({status: 'ENVIADO'});
    const {W} = cargar({S: {msgTemplates: {}, shipments: [s]}, waOpen: (t, m) => abiertos.push([t, m]), save: (id) => guardados.push(id), render() {},
      linkSeguimientoDe: link, _histAgregar: (p, e, d) => notas.push([e, d]), toast() {}});
    ok(!W.enviado(s), 'al inicio no está enviado');
    const txt = W.enviar('p1');
    ok(abiertos[0][0] === '956119735' && abiertos[0][1] === txt && /109754322/.test(txt), 'abre el WhatsApp del cliente con el mensaje listo');
    ok(W.enviado(s) && s.waEnviado.st === 'ENVIADO' && guardados[0] === 'p1' && notas[0].join() === 'whatsapp,ENVIADO', 'queda «Enviado», se guarda y va al historial');
    s.status = 'LLEGÓ A DESTINO';
    ok(!W.enviado(s), 'si cambia la etiqueta, se puede enviar el de la etapa nueva');
    const sinTel = cargar({S: {msgTemplates: {}, shipments: [base({phone: ''})]}, toast() {}});
    ok(sinTel.W.enviar('p1') === null, 'sin teléfono: avisa y no abre nada');
  }

  bloque('WhatsApp: la clave nunca va en el link de seguimiento');
  {
    const pub = E.leerReal('functions/pedidoPublico.js');
    ok(/const SECRETOS = \[\s*"shalomClave",/.test(pub), '⚠️ el seguimiento del cliente nunca recibe la clave');
    const nav = E.leerReal('panel/pantalla/navegacion.js');
    ok(/clave:pago&&\/\^\[0-9\]\{4\}\$\/\.test\(txt\(p\.shalomClave,''\)\)\?txt\(p\.shalomClave,''\):'\(te la enviamos al confirmar tu pago\)'/.test(nav), 'en tus mensajes A/B, {clave} solo si ya pagó');
    const tk = E.leerReal('panel/shalom/tracking.js');
    ok(/var lbl = env \? '✅ Enviado · ' \+ _haceCuanto\(s\.waEnviado\.t\) : '💬 WhatsApp';/.test(tk) && /_btnWA\(s\)\+/.test(tk), 'botón 💬 WhatsApp en el bloque de Shalom, que pasa a «✅ Enviado»');
    const pd = E.leerReal('panel/pedidos/pedido-docs.js');
    ok(!/MENSAJE SUGERIDO/.test(pd) && /if\(!gChk&&!tChk&&!eChk&&!hasMsg\)\{\n    window\.waOpen\(s\.phone\);\n    return;\n  \}/.test(pd), 'el 💬 de la tarjeta abre WhatsApp directo como antes (sin mensaje guardado en Configuración)');
    ok(/if\(msg\)\{ s\.waEnviado=\{st:s\.status,t:Date\.now\(\)\};/.test(pd), 'con mensaje A/B de Configuración: sale la ventana de antes y marca enviado');
    const li = E.leerReal('panel/pantalla/lista.js');
    ok(/\(!tracking&&window\.Tracking&&Tracking\.btnWA\)\?`<div class="card-wa">\$\{Tracking\.btnWA\(s\)\}<\/div>`:''\}\n    <div class="card-actions">/.test(li) && /\.card-wa\{display:flex;justify-content:flex-end/.test(tk) && /Tracking\.btnWA = _btnWA;/.test(tk), 'los otros couriers tienen el botón «💬 WhatsApp» con texto, igual al de Shalom');
  }

  bloque('WhatsApp en la PC: copiar o abrir');
  {
    const abiertos = []; const copiados = []; const avisos = [];
    const nodos = [];
    const doc = {getElementById: () => null, addEventListener: () => {}, removeEventListener: () => {},
      createElement: () => { const n = {style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(t, f) { this.click = f; }, remove() { this.quitado = true; }, querySelector: () => null}; nodos.push(n); return n; },
      body: {appendChild: () => {}}};
    const mk = (pc) => cargar({S: {msgTemplates: {}, shipments: [base({status: 'ENVIADO'})]}, matchMedia: () => ({matches: pc}), document: doc,
      waOpen: (t, m) => abiertos.push([t, m]), toast: (m) => avisos.push(m), save: () => {}, navigator: {clipboard: {writeText: async (t) => { copiados.push(t); }}}});
    const pc = mk(true);
    const txt = pc.W.enviar('p1');
    ok(pc.W.esPC() && abiertos.length === 0 && nodos.length === 1 && /📋 Copiar mensaje/.test(nodos[0].innerHTML) && /💬 Abrir WhatsApp/.test(nodos[0].innerHTML), 'en la PC: muestra el mensaje con 📋 Copiar o 💬 Abrir WhatsApp (no abre solo)');
    ok(!/<script/i.test(nodos[0].innerHTML.replace(/&lt;script/g, '')), 'el mensaje va escapado');
    nodos[0].click({target: {closest: () => ({getAttribute: () => 'copiar'})}});
    await new Promise((r) => setTimeout(r, 0));
    ok(copiados[0] === txt && abiertos.length === 0 && avisos.some((a) => /Mensaje copiado/.test(a)) && pc.w.S.shipments[0].waEnviado.st === 'ENVIADO', 'Copiar: copia el mensaje, avisa y lo marca como enviado');
    const cel = mk(false);
    cel.W.enviar('p1');
    ok(abiertos.length === 1, 'en el celular abre WhatsApp directo, como antes');
    pc.W.enviar('p1', {directo: true});
    ok(abiertos.length === 2, 'con «directo» abre WhatsApp aunque sea PC');
    const pd = E.leerReal('panel/pedidos/pedido-docs.js');
    ok(/function copyWAMsg\(\)/.test(pd) && /onclick="event\.stopPropagation\(\);copyWAMsg\(\)">📋 Copiar mensaje/.test(E.leerReal('index.html')), 'la ventana de WhatsApp de la tarjeta también tiene 📋 Copiar mensaje');
  }
};
