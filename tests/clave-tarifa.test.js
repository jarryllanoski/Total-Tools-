'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const P = require('../functions/shalomPuerta.js');
const C = require('../functions/claveRecojo.js');

const INST = '5f0c7a2e-1b3d-4c9e-8a7f-2d6b9e1c4a30';
const CFG = {statusPin: '4821', shalomInstancia: {id: INST}};
const PEDIDO = {courier: 'ENCOMIENDA SHALOM', shalomGuia: '101035310', shalomCodigo: 'pmc7', shalomClave: '1111',
  status: 'ENVIADO', privateNote: 'Llamar antes\n🔑 Clave Shalom: 1111 · guía 101035310'};

function resp(status, cuerpo) {
  return {ok: status >= 200 && status < 300, status, headers: {get: () => null},
    text: async () => JSON.stringify(cuerpo)};
}

function cambiar(datos, op) {
  const o = op || {};
  const v = {llamadas: [], guardado: null, fallos: 0};
  return C.cambiar(Object.assign({pedidoId: 'id_1', clave: '2222', pin: '4821'}, datos), {
    correo: 'dueno@ejemplo.pe',
    ahora: () => 1000,
    pinRegistro: () => o.registro || null,
    pinFallo: () => { v.fallos++; },
    leerConfig: async () => (o.cfg !== undefined ? o.cfg : CFG),
    leerPedido: async () => (o.pedido !== undefined ? o.pedido : Object.assign({}, PEDIDO)),
    llamar: async (c) => { v.llamadas.push(c); return o.shalom || {ok: true, json: {success: true}}; },
    guardar: async (c) => { v.guardado = c; },
  }).then((r) => Object.assign(v, {r}));
}

module.exports = async ({bloque, ok}) => {
  bloque('Cotizar: se entiende la tarifa de Shalom');
  {
    const a = P.traducirTarifas({success: true, tarifas: [{tipo: 'SOBRE', precio: 8}, {tipo: 'PAQUETE XS', precio: '12.50'}, {tipo: 'x'}]});
    ok(a.ok && a.tarifas.length === 2 && a.tarifas[1].precio === 12.5, 'lista con tipo y precio (texto o número)');
    const b = P.traducirTarifas({data: {items: [{nombre: 'PAQUETE S', price: 'S/ 15,00'}]}});
    ok(b.ok && b.tarifas[0].tipo === 'PAQUETE S' && b.tarifas[0].precio === 15, 'otros nombres y «S/ 15,00»');
    const c = P.traducirTarifas({success: true, total: 3, tarifas: {SOBRE: 8, 'PAQUETE M': 20, activo: true}});
    ok(c.ok && c.tarifas.map((t) => t.tipo).join() === 'SOBRE,PAQUETE M', 'un mapa tipo → precio, sin success, total ni sí/no');
    ok(!P.traducirTarifas({success: true, total: 3}).ok && !P.traducirTarifas(null).ok && !P.traducirTarifas({tarifas: [{tipo: 'A', precio: -1}]}).ok,
       'sin tarifas reconocibles: FORMATO_DESCONOCIDO, nunca un precio inventado');
    ok(!P.traducirTarifas({tarifas: [{precio: 5}]}).ok, 'un precio sin tipo no sirve');
    const d = P.traducirTarifas({tarifas: [{tipo: '<b>' + 'x'.repeat(100), precio: 5}]});
    ok(d.tarifas[0].tipo.length <= 60, 'el nombre se recorta');
    ok(P.traducir('quote', {tarifas: [{tipo: 'A', precio: 1}]}).ok, 'medir la API también lo entiende');
  }

  bloque('Cotizar y clave: la puerta');
  {
    ok(P.PERMITIDAS.quote.soloServidor && P.PERMITIDAS.pickupCode.soloServidor, 'las dos solo las pide el servidor, nunca el navegador directo');
    ok(P.ORQUESTADAS.cotizar === true && P.ORQUESTADAS.cambiarRecojo === true, 'el panel las pide como operaciones del servidor');
    ok(P.PERMITIDAS.pickupCode.ruta === '/shipments/pickup-code' && P.PERMITIDAS.quote.ruta === '/account/quote', 'rutas de la documentación');
    ok(P.esperaDe('pickupCode') === 60000, 'cambiar la clave espera hasta 60 s');
    const antes = global.fetch; const vistos = [];
    global.fetch = async (u, o) => { vistos.push({u, o}); return resp(200, {success: true}); };
    let malo;
    try {
      await P.llamar('pickupCode', 'K', {instanceId: INST, guia: '101035310', codigo: 'PMC7', clave: '2222', pin: '4821', extra: 1});
      malo = await P.llamar('pickupCode', 'K', {instanceId: INST, guia: '101035310', clave: '22a2'});
      await P.llamar('quote', 'K', {instanceId: INST, origen: 576, destino: 312});
    } finally { global.fetch = antes; }
    const cuerpo = JSON.parse(vistos[0].o.body);
    ok(Object.keys(cuerpo).sort().join() === 'clave,codigo,guia,instanceId', '⚠️ a Shalom solo va instanceId, guía, código y clave: el PIN nunca sale');
    ok(malo.motivo === 'SIN_DATO' && vistos.length === 2, 'una clave mal escrita no llega a Shalom');
    ok(vistos[1].u === 'https://shalomapi.webnova.pe/account/quote' && JSON.parse(vistos[1].o.body).destino === 312, 'cotizar manda origen y destino');
    const s = P.sondas({shalomInstancia: {id: INST}, agenciaOrigen: {agenciaId: '576'}}, {destino: '312'});
    const q = s.find((x) => x.de === 'quote');
    ok(q && q.datos.origen === 576 && q.datos.destino === 312, 'medir la API incluye la cotización');
    ok(!P.sondas({shalomInstancia: {id: INST}}, {}).some((x) => x.de === 'quote'), 'sin agencia de origen no se mide');
    ok(P.sondas({shalomInstancia: {id: INST}, agenciaOrigen: {agenciaId: '576'}}, {}).find((x) => x.de === 'quote').datos.destino === 576,
       'sin destino, mide con el origen');
  }

  bloque('Cambiar la clave de recojo: el servidor decide');
  {
    let v = await cambiar({});
    ok(v.r.ok && v.llamadas.length === 1, 'con todo en regla se cambia');
    ok(v.llamadas[0].guia === '101035310' && v.llamadas[0].codigo === 'PMC7' && v.llamadas[0].instanceId === INST && v.llamadas[0].clave === '2222',
       'la guía, el código y la cuenta salen del pedido y la configuración, no del navegador');
    ok(v.guardado.shalomClave === '2222', 'guarda la clave nueva');
    ok(v.guardado.privateNote === 'Llamar antes\n🔑 Clave Shalom: 2222 · guía 101035310', 'y reemplaza la línea de la clave en la nota (no deja la vieja)');
    const h = v.guardado.shalomClaveCambios;
    ok(h.length === 1 && h[0].ts === 1000 && h[0].guia === '101035310' && h[0].por === 'dueno@ejemplo.pe', 'queda en el historial: cuándo, qué guía y quién');
    ok(JSON.stringify(h).indexOf('2222') < 0 && JSON.stringify(h).indexOf('1111') < 0, '⚠️ el historial no guarda claves');
    v = await cambiar({pin: '0000'});
    ok(!v.r.ok && v.r.motivo === 'PIN_MAL' && v.fallos === 1 && !v.llamadas.length && !v.guardado, '⚠️ PIN incorrecto: no se llama a Shalom y se cuenta el fallo');
    v = await cambiar({pin: '1234'}, {cfg: {shalomInstancia: {id: INST}}});
    ok(v.r.ok, 'sin PIN configurado vale el de fábrica (1234), igual que en el panel');
    v = await cambiar({}, {registro: {fallos: 5, desde: 500}});
    ok(v.r.motivo === 'PIN_FRENADO' && !v.llamadas.length, 'tras 5 PIN incorrectos se frena, aunque el PIN sea bueno');
    ok(!C.pinFrenado({fallos: 5, desde: 0}, C.PIN_VENTANA_MS + 1) && C.pinFrenado({fallos: 5, desde: 0}, C.PIN_VENTANA_MS) &&
       !C.pinFrenado({fallos: 4, desde: 0}, 1) && !C.pinFrenado(null, 1), 'el freno dura 10 minutos');
    ok(C.anotarFallo(null, 7).fallos === 1 && C.anotarFallo({fallos: 2, desde: 5}, 9).fallos === 3 &&
       C.anotarFallo({fallos: 2, desde: 5}, 9).desde === 5 && C.anotarFallo({fallos: 4, desde: 0}, C.PIN_VENTANA_MS + 1).fallos === 1,
       'los fallos se cuentan dentro de la ventana y luego se reinician');
    v = await cambiar({clave: '12a4'});
    ok(v.r.motivo === 'SIN_DATO' && !v.llamadas.length, 'la clave son 4 dígitos');
    v = await cambiar({clave: '1111'});
    ok(v.r.motivo === 'SIN_CAMBIO' && !v.llamadas.length, 'la misma clave: no se gasta una operación');
    v = await cambiar({}, {pedido: null});
    ok(v.r.motivo === 'NO_ENCONTRADO', 'pedido que no existe');
    v = await cambiar({}, {pedido: Object.assign({}, PEDIDO, {courier: 'DELIVERY'})});
    ok(!v.r.ok && !v.llamadas.length, 'solo Shalom');
    v = await cambiar({}, {pedido: Object.assign({}, PEDIDO, {shalomGuia: ''})});
    ok(v.r.motivo === 'SIN_GUIA', 'sin guía no hay qué cambiar');
    v = await cambiar({}, {pedido: Object.assign({}, PEDIDO, {shalomGuia: '1234'})});
    ok(v.r.motivo === 'SIN_GUIA' && !v.llamadas.length, 'una guía mal escrita tampoco');
    v = await cambiar({}, {pedido: Object.assign({}, PEDIDO, {status: 'FINALIZADO'})});
    ok(v.r.motivo === 'ENTREGADO' && !v.llamadas.length, 'pedido finalizado: no');
    v = await cambiar({}, {pedido: Object.assign({}, PEDIDO, {trackingStatus: 'ENTREGADO'})});
    ok(v.r.motivo === 'ENTREGADO', 'entregado según Shalom: no');
    v = await cambiar({}, {cfg: {statusPin: '4821'}});
    ok(v.r.motivo === 'SIN_INSTANCIA' && !v.llamadas.length, 'sin cuenta conectada: no');
    v = await cambiar({}, {pedido: Object.assign({}, PEDIDO, {shalomCodigo: '¿?'})});
    ok(v.r.ok && !('codigo' in v.llamadas[0]), 'un código raro no se manda');
    v = await cambiar({pedidoId: '../x'});
    ok(v.r.motivo === 'SIN_DATO', 'id de pedido limpio');
    v = await cambiar({}, {shalom: {ok: true, json: {success: false, message: 'Guía no encontrada'}}});
    ok(!v.r.ok && v.r.motivo === 'NO_ENCONTRADO' && !v.guardado, '⚠️ si Shalom dice que no, no se toca el pedido');
    v = await cambiar({}, {shalom: {ok: false, motivo: 'LIMITE'}});
    ok(v.r.motivo === 'LIMITE' && !v.guardado, 'los cortes de la API pasan tal cual');
    const largo = Object.assign({}, PEDIDO, {shalomClaveCambios: Array.from({length: 12}, (_, i) => ({ts: i})).concat(['basura'])});
    v = await cambiar({}, {pedido: largo});
    ok(v.guardado.shalomClaveCambios.length === C.HISTORIAL_MAX && v.guardado.shalomClaveCambios[0].ts === 3 && v.guardado.shalomClaveCambios[9].ts === 1000, 'el historial guarda los últimos 10 (y descarta basura)');
    ok(C.resultadoShalom({ok: true, json: {data: {ok: false, error: 'x'}}}).motivo === 'ERROR_SHALOM' &&
       C.resultadoShalom({ok: true, json: {cambiado: false}}).ok === false && C.resultadoShalom({ok: true, json: {error: 'falló'}}).ok === false &&
       C.resultadoShalom({ok: true, json: {message: 'Clave actualizada'}}).ok === true && C.resultadoShalom(null).motivo === 'ERROR_SHALOM',
       'se lee el sí o el no de Shalom en sus formas');
    ok(C.notaConNuevaClave('', '3333', '101035310') === '🔑 Clave Shalom: 3333 · guía 101035310' &&
       C.notaConNuevaClave('a\n\n', '3333', '') === 'a\n🔑 Clave Shalom: 3333', 'la nota queda limpia');
  }

  bloque('Cotizar y clave: el servidor real');
  {
    const idx = E.leer('functions/index.js');
    const cot = idx.slice(idx.indexOf('if (paso.orquestar === "cotizar")'), idx.indexOf('if (paso.orquestar === "cambiarRecojo")'));
    ok(/_tarifas\.get\(llave8\)/.test(cot) && /Date\.now\(\) - memo8\.ts < TARIFAS_MS/.test(cot) && /const TARIFAS_MS = 6 \* 3600 \* 1000;/.test(idx),
       'la tarifa se guarda 6 horas en memoria: no se gasta una consulta por cada clic');
    ok(/cfg8\.agenciaOrigen/.test(cot) && /_porLaPuerta\("quote"/.test(cot), 'el origen sale de la configuración y pasa por la puerta (con su interruptor)');
    const cam = idx.slice(idx.indexOf('if (paso.orquestar === "cambiarRecojo")'), idx.indexOf('if (paso.orquestar === "medirApi")'));
    ok(/claveRecojo\.cambiar\(paso\.datos/.test(cam) && /_porLaPuerta\("pickupCode", cuerpo\)/.test(cam) && /_conMts\(campos\)/.test(cam),
       'usa la regla probada, la puerta y _conMts para que el panel sincronice');
    ok(/_pinFallos\.get\(correo9\)/.test(cam) && /_pinFallos\.delete\(correo9\)/.test(cam), 'los fallos de PIN se cuentan por persona y se limpian al acertar');
    ok(!/console\.(log|error|warn)\([^)]*(clave|pin)\b/i.test(cam.replace(/"cambiarRecojo[^"]*"/g, '')), '⚠️ ni la clave ni el PIN van a los registros');
  }

  bloque('Cotizar y clave: el panel');
  {
    const src = E.leerReal('panel/shalom/clave-tarifa.js');
    const els = {};
    const mk = (id) => (els[id] = els[id] || {id, value: '', style: {}, readOnly: true, disabled: false, textContent: '', innerHTML: '', placeholder: '',
      attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, focus() {}, parentNode: {appendChild(e) { els[e.id] = e; }, insertBefore(e) { els[e.id] = e; }}});
    ['fShalomClave', 'btnRegenClave', 'pkgCajas', 'fPkgCaja'].forEach(mk);
    const hecho = {toasts: [], pedidas: [], pin: null, confirmar: true};
    const S = {shipments: [Object.assign({id: 'id_1'}, PEDIDO)]};
    const ctx = {
      window: null, S, _editId: 'id_1', _pinEntry: '4821', _agElegida: {agenciaId: '312', agenciaNombre: 'AGENCIA <PRUEBA>'},
      setTimeout: () => 0,
    };
    const w = {S, toast: (t) => hecho.toasts.push(t), confirm: () => hecho.confirmar, render() {},
      openPin: (cb) => { hecho.pin = true; cb(); },
      document: {readyState: 'complete', getElementById: (id) => els[id] || null, createElement: () => mk('nuevo' + Object.keys(els).length)},
      Shalom: {textoMotivo: (m) => 'motivo ' + m,
        cambiarClave: async (id, c, pin) => { hecho.pedidas.push([id, c, pin]); return w._r; },
        cotizar: async (d) => { hecho.pedidas.push(['cot', d]); return w._r; }}};
    w.document.createElement = () => { const e = mk('tmp' + Math.random()); return e; };
    ctx.window = w;
    vm.runInNewContext(src, ctx);
    const K = w.ClaveTarifa;
    ok(K.puedeCambiar(PEDIDO) && !K.puedeCambiar(Object.assign({}, PEDIDO, {shalomGuia: ''})) &&
       !K.puedeCambiar(Object.assign({}, PEDIDO, {status: 'FINALIZADO'})) && !K.puedeCambiar(Object.assign({}, PEDIDO, {trackingStatus: 'Entregado'})) &&
       !K.puedeCambiar(Object.assign({}, PEDIDO, {courier: 'DELIVERY'})), 'el botón solo aparece con guía de Shalom y sin entregar');
    K.alAbrir();
    const b = els.btnCambiarClave;
    ok(b && b.style.display === '' && /Cambiar/.test(b.textContent) && b.attrs['aria-label'], 'aparece «🔄 Cambiar» con nombre accesible');
    K.alPulsar();
    ok(K.estado().editando && els.fShalomClave.readOnly === false && els.fShalomClave.value === '', 'primer toque: deja escribir la clave nueva');
    els.fShalomClave.value = '12';
    await K.alPulsar();
    ok(!hecho.pin && /4 dígitos/.test(hecho.toasts.pop()), 'clave incompleta: no pide PIN');
    els.fShalomClave.value = '2222';
    hecho.confirmar = false;
    K.alPulsar();
    ok(!hecho.pin && !hecho.pedidas.length, 'si no confirma, nada');
    hecho.confirmar = true;
    w._r = {ok: true, campos: {shalomClave: '2222', privateNote: 'n', shalomClaveCambios: [{ts: 1}]}};
    K.alPulsar();
    await new Promise((r) => setImmediate(r));
    ok(hecho.pin && hecho.pedidas[0].join() === 'id_1,2222,4821', 'confirma, pide PIN y lo manda al servidor para que lo verifique');
    ok(S.shipments[0].shalomClave === '2222' && els.fShalomClave.readOnly === true && !K.estado().editando, 'al salir bien, el pedido y el campo quedan con la nueva');
    ok(/Avísale al cliente/.test(hecho.toasts.pop()), 'y recuerda avisar al cliente');
    K.alPulsar(); els.fShalomClave.value = '3333';
    w._r = {ok: false, motivo: 'PIN_MAL'};
    K.alPulsar();
    await new Promise((r) => setImmediate(r));
    ok(S.shipments[0].shalomClave === '2222' && /PIN_MAL/.test(hecho.toasts.pop()), 'si falla, no cambia nada y lo dice');
    K.cancelar();
    ok(els.fShalomClave.value === '2222' && els.fShalomClave.readOnly && !K.estado().editando, 'cancelar devuelve la clave guardada');
    const html = K.tarifasHtml([{tipo: 'SOBRE', precio: 8}, {tipo: 'PAQUETE XS', precio: 12.5}, {tipo: '<img src=x>', precio: 3}, {tipo: 'MALO', precio: 0}], 'XXS');
    ok(/<li class="tarifa-tuya"><span>PAQUETE XS<\/span><b>S\/ 12\.50<\/b>/.test(html) && !/MALO/.test(html), 'marca la tarifa de la caja elegida (XXS cuenta como XS)');
    ok(/&lt;img src=x&gt;/.test(html) && !/<img/.test(html), 'los nombres se escapan');
    ok(!/tarifa-tuya/.test(K.tarifasHtml([{tipo: 'PAQUETE XS', precio: 1}], 'S')), 'la S no marca la XS');
    els.fPkgCaja.value = 'SOBRE';
    w._r = {ok: true, tarifas: [{tipo: 'SOBRE', precio: 8}]};
    await K.cotizar();
    ok(hecho.pedidas.pop().join() === 'cot,312' && /AGENCIA &lt;PRUEBA&gt;/.test(els.cotizaShalom.innerHTML) && /tarifa-tuya/.test(els.cotizaShalom.innerHTML),
       'cotiza a la agencia de destino del pedido y lo muestra');
    w._r = {ok: false, motivo: 'SIN_INSTANCIA'};
    await K.cotizar();
    ok(/motivo SIN_INSTANCIA/.test(els.cotizaShalom.innerHTML), 'si no se puede, dice por qué');
    ctx._agElegida = null;
    ok(await K.cotizar() === null && /agencia de destino/.test(hecho.toasts.pop()), 'sin agencia elegida: lo pide');
    const g = E.leerReal('panel/pedidos/pedido-guardar.js');
    ok(/const _enCambio = !!\(window\.ClaveTarifa && ClaveTarifa\.estado\(\)\.editando\);\s*if\(_enCambio\) data\.shalomClave = _prevClv \|\| '';/.test(g),
       '⚠️ guardar el pedido a medio cambio no guarda una clave que Shalom no tiene');
    const sh = E.leerReal('panel/shalom/shalom.js');
    ok(/_pedir\(\{op: 'cambiarRecojo', datos: \{pedidoId: id, clave: c, pin: String\(pin \|\| ''\)\}\}\)/.test(sh) && /_pedir\(\{op: 'cotizar', datos: \{destino: d\}\}\)/.test(sh),
       'shalom.js pide las dos operaciones');
    ok(/PIN_MAL:/.test(sh) && /PIN_FRENADO:/.test(sh) && /ENTREGADO:/.test(sh) && /SIN_CAMBIO:/.test(sh), 'y explica cada motivo');
    ok(/if\(window\.ClaveTarifa\) ClaveTarifa\.pintar\(\);/.test(E.leerReal('panel/shalom/shalom-registro.js')), 'el botón se repinta junto con el candado de la clave');
  }
};
