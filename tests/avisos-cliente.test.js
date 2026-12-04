'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const A = require('../functions/avisosCliente.js');
const L = require('../functions/enlaceSeguimiento.js');

const TOK = 't1_' + 'A'.repeat(22);
const PUSH = 'fcmToken_' + 'x'.repeat(140);
const ahora = Date.now();

function servidor(opciones) {
  const o = opciones || {};
  const src = E.leer('functions/index.js');
  const T = src.slice(src.indexOf('function _texto(v) {'), src.indexOf('function setCORS(req, res) {')) +
    src.slice(src.indexOf('const AVISOS_COL'), src.indexOf('const RECLAMOS_COL'));
  const docs = Object.assign({}, o.docs || {});
  const escritos = [];
  const enviados = [];
  const consultas = [];
  const pedidos = o.pedidos || {};
  const db = {
    doc: (p) => ({path: p, get: async () => ({exists: p in docs, data: () => docs[p]}),
      set: async (d, op) => { escritos.push({path: p, d, op}); docs[p] = op && op.merge ? Object.assign({}, docs[p], d) : d; }}),
    collection: (c) => ({where: (k, op, v) => {
      if (k === 'trackToken') {
        return {limit: () => ({get: async () => {
          const d = Object.keys(pedidos).filter((id) => pedidos[id].trackToken === v);
          return {empty: !d.length, docs: d.map((id) => ({id, data: () => pedidos[id], ref: {path: c + '/' + id, id}}))};
        }})};
      }
      consultas.push({k, op, v});
      return {orderBy: () => ({limit: () => ({get: async () => ({docs: Object.keys(pedidos).filter((id) => pedidos[id]._cambio)
        .map((id) => ({id, data: () => pedidos[id]}))})})})};
    }}),
    runTransaction: async (fn) => fn({
      get: async (ref) => {
        if (ref.path in docs) return {exists: true, data: () => docs[ref.path]};
        const id = String(ref.path).split('/').pop();
        return pedidos[id] && /shipments/.test(ref.path) ? {exists: true, data: () => pedidos[id]} : {exists: false};
      },
      set: (ref, d, op) => { escritos.push({path: ref.path, d, op}); docs[ref.path] = op && op.merge ? Object.assign({}, docs[ref.path], d) : d; },
    }),
  };
  const mensajeria = {sendEachForMulticast: async (m) => {
    enviados.push(m);
    return {responses: m.tokens.map((t) => (o.muertos && o.muertos.includes(t) ? {success: false, error: {code: 'messaging/registration-token-not-registered'}} : {success: true}))};
  }};
  const vitrina = {doc: o.vitrina || null};
  // eslint-disable-next-line no-new-func
  const fns = new Function('db', 'enlace', 'checkRateLimit', 'SHIP_COL', 'avisosCliente', 'FieldValue', 'Timestamp', 'getMessaging', '_vitrina', '_vitrinaPublica', 'this_pedidos',
      'async function _snapDelEnlace(t) { const id = Object.keys(this_pedidos).find((k) => this_pedidos[k].trackToken === t);' +
      ' return id ? {id, data: () => this_pedidos[id], ref: {path: "panel/shipments/items/" + id, id}} : null; }\n' + T + ';return {handleAvisos, revisarAvisos};')(
      db, L, async () => o.freno !== true, 'panel/shipments/items', A, {delete: () => '__BORRAR__'}, {fromMillis: (ms) => ({ms})},
      () => mensajeria, vitrina, async () => null, pedidos);
  const pedir = async (body, metodo) => {
    const r = {code: 200, body: null};
    r.status = (c) => { r.code = c; return r; };
    r.json = (b) => { r.body = b; return r; };
    r.set = () => {};
    await fns.handleAvisos({method: metodo || 'POST', body}, r);
    return r;
  };
  return {pedir, revisar: fns.revisarAvisos, docs, escritos, enviados, consultas, pedidos};
}

module.exports = async ({bloque, ok}) => {
  bloque('Avisos: qué cambio merece un aviso');
  {
    const base = {id: 'id_1790000000001', name: 'ANA PEREZ', phone: '900000001', nroComprobante: 'B002-1', courier: 'SHALOM', status: 'ALISTADO'};
    ok(A.mensaje(null, base) === null, 'recién suscrito (sin foto previa): no avisa');
    const m = A.mensaje(A.foto(base), Object.assign({}, base, {status: 'ENVIADO'}));
    ok(m.titulo === '¡Tu pedido va en camino!' && /Pedido #B002-1\.$/.test(m.cuerpo) && m.tag === 'pedido', 'pedido enviado: «¡Tu pedido va en camino!»');
    ok(!/ANA|900000001/.test(JSON.stringify(m)), '⚠️ el aviso no lleva nombre ni teléfono (se ve en la pantalla bloqueada)');
    ok(A.mensaje(A.foto(base), base) === null, 'sin cambio: nada');
    ok(A.mensaje(A.foto(base), Object.assign({}, base, {status: 'EN PROCESO'})) === null, 'estados internos: nada');
    ok(A.mensaje(A.foto(Object.assign({}, base, {courier: 'DELIVERY'})), Object.assign({}, base, {courier: 'DELIVERY', status: 'LLEGÓ A DESTINO'})).titulo === '¡El motorizado está llegando!' &&
       A.mensaje(A.foto(base), Object.assign({}, base, {status: 'LLEGÓ A DESTINO'})).titulo === '¡Tu pedido llegó a destino!', 'llegada según el courier');
    ok(/Cuéntanos/.test(A.mensaje(A.foto(base), Object.assign({}, base, {status: 'FINALIZADO'})).cuerpo), 'entregado: invita a calificar');
    const conRec = Object.assign({}, base, {status: 'FINALIZADO', reclamo: {estado: 'RECIBIDO'}});
    ok(A.mensaje(A.foto(Object.assign({}, base, {status: 'FINALIZADO'})), conRec) === null, 'el reclamo que el mismo cliente acaba de enviar: no le avisa');
    const ap = A.mensaje(A.foto(conRec), Object.assign({}, conRec, {reclamo: {estado: 'APROBADO'}}));
    ok(ap.titulo === '¡Tu solicitud de garantía fue aprobada!' && ap.tag === 'garantia', 'garantía aprobada');
    ok(A.mensaje(A.foto(conRec), Object.assign({}, conRec, {reclamo: {estado: 'RECIBIDO', respuesta: 'Trae tu boleta'}})).titulo === 'Total Tools respondió tu solicitud de garantía',
       'nueva respuesta: aviso');
    ok(A.mensaje(A.foto(conRec), Object.assign({}, conRec, {status: 'CANCELADO', reclamo: {estado: 'APROBADO'}})).tag === 'garantia', 'si cambian los dos, primero la garantía');
  }

  bloque('Avisos: tokens, links e interruptor');
  {
    ok(A.tokenValido(PUSH) === PUSH && !A.tokenValido('corto') && !A.tokenValido('x'.repeat(30) + '<script>') && !A.tokenValido(null), 'token del celular válido');
    let l = [];
    for (let i = 0; i < 7; i++) l = A.agregar(l, 'tok_' + i + 'x'.repeat(30), i);
    ok(l.length === A.MAX_TOKENS && l[0].t.startsWith('tok_2'), 'máximo 5 celulares por pedido (quedan los más nuevos)');
    ok(A.agregar(l, l[0].t, 99).length === 5 && A.agregar(l, l[0].t, 99)[4].ts === 99, 'el mismo celular no se repite');
    ok(A.agregar([{t: PUSH, ts: 1}], PUSH, 2).length === 1, 'activar dos veces en el mismo celular no lo duplica');
    ok(A.quitar(l, l[0].t).length === 4, 'desactivar lo quita');
    ok(A.url(TOK) === 'https://total-tools-24ce8.web.app/seguimiento.html?seg=' + TOK && A.url('id_1790000000001') === '' && A.url('t1_"><x') === '', 'link solo con token seguro');
    ok(A.activos(null) && A.activos({}) && !A.activos({avisos: {activos: false}}), 'encendido por defecto; se apaga desde el panel');
    ok(A.tokenMuerto({code: 'messaging/registration-token-not-registered'}) && !A.tokenMuerto({code: 'messaging/internal-error'}), 'solo se borran los celulares que ya no existen');
    ok(A.vigentes({id_1: ahora, id_2: ahora - 121 * 86400000, '../x': ahora}, ahora).join() === 'id_1', 'suscripciones de más de 120 días expiran');
  }

  bloque('Avisos: activar y desactivar (servidor real)');
  {
    const pedidos = {id_1790000000001: {id: 'id_1790000000001', status: 'ENVIADO', trackToken: TOK}, id_1754000000002: {id: 'id_1754000000002', status: 'ENVIADO'}};
    const s = servidor({pedidos});
    ok((await s.pedir({token: TOK, push: PUSH, on: true}, 'GET')).code === 405, 'solo POST');
    ok((await s.pedir({token: 'id_1754000000002', push: PUSH, on: true})).code === 400, '⚠️ links antiguos sin token: no pueden suscribirse');
    ok((await s.pedir({token: TOK, push: 'x', on: true})).code === 400, 'token del celular inválido: 400');
    ok((await s.pedir({token: 't1_' + 'Z'.repeat(22), push: PUSH, on: true})).code === 404, 'pedido inexistente: 404');
    const r = await s.pedir({token: TOK, push: PUSH, on: true});
    const item = s.docs['panel/avisos/items/id_1790000000001'];
    ok(r.body.status === 'ok' && item.tokens.length === 1 && item.tokens[0].t === PUSH && item.ultimo.s === 'ENVIADO', 'activar: guarda el celular y el estado actual (no avisa lo que ya pasó)');
    ok(typeof s.docs['panel/avisosEstado'].suscritos.id_1790000000001 === 'number', 'y lo anota en la lista de suscritos');
    await s.pedir({token: TOK, push: PUSH, on: false});
    ok(s.docs['panel/avisos/items/id_1790000000001'].tokens.length === 0 && s.docs['panel/avisosEstado'].suscritos.id_1790000000001 === '__BORRAR__',
       'desactivar: borra el celular y lo saca de la lista');
    const f = servidor({pedidos, freno: true});
    ok((await f.pedir({token: TOK, push: PUSH, on: true})).code === 429, 'con freno: 429');
  }

  bloque('Avisos: revisión cada 2 minutos (servidor real)');
  {
    const vacio = servidor({});
    const r0 = await vacio.revisar(ahora);
    ok(r0.suscritos === 0 && vacio.consultas.length === 0 && vacio.docs['panel/avisosEstado'].hasta === ahora, 'sin suscritos: ni siquiera consulta pedidos (casi sin costo)');

    const pedido = {id: 'id_1790000000001', status: 'LLEGÓ A DESTINO', courier: 'SHALOM', trackToken: TOK, nroComprobante: 'B002-1', _cambio: true};
    const otro = {id: 'id_1790000000002', status: 'ENVIADO', _cambio: true};
    const docs = {'panel/avisosEstado': {hasta: ahora - 120000, suscritos: {id_1790000000001: ahora - 1000, id_viejo: ahora - 200 * 86400000}},
      'panel/avisos/items/id_1790000000001': {tokens: [{t: PUSH, ts: 1}, {t: 'muerto_' + 'y'.repeat(30), ts: 2}], ultimo: {s: 'ENVIADO', r: '', p: ''}}};
    const s = servidor({docs, pedidos: {id_1790000000001: pedido, id_1790000000002: otro}, muertos: ['muerto_' + 'y'.repeat(30)]});
    const r = await s.revisar(ahora);
    ok(s.consultas[0].k === '_mts' && s.consultas[0].op === '>' && s.consultas[0].v.ms === ahora - 180000, 'solo lee los pedidos que cambiaron desde la última vez (con 1 minuto de margen)');
    ok(r.revisados === 1 && s.enviados.length === 1, 'solo revisa los pedidos con avisos activos');
    const e = s.enviados[0];
    ok(e.data.titulo === '¡Tu pedido llegó a destino!' && e.data.url === A.url(TOK) && e.webpush.headers.Urgency === 'high' && e.tokens.length === 2, 'envía el aviso con el link de su seguimiento');
    ok(s.docs['panel/avisos/items/id_1790000000001'].tokens.length === 1 && s.docs['panel/avisos/items/id_1790000000001'].ultimo.s === 'LLEGÓ A DESTINO',
       'borra el celular que ya no existe y recuerda el estado avisado');
    ok(s.docs['panel/avisosEstado'].suscritos.id_viejo === '__BORRAR__', 'limpia suscripciones vencidas');
    await s.revisar(ahora + 120000);
    ok(s.enviados.length === 1, '⚠️ en la siguiente revisión no repite el mismo aviso');
    const apagado = servidor({docs: JSON.parse(JSON.stringify(docs)), pedidos: {id_1790000000001: pedido}, vitrina: {avisos: {activos: false}}});
    await apagado.revisar(ahora);
    ok(apagado.enviados.length === 0 && apagado.consultas.length === 0, 'con el interruptor apagado en el panel: no envía nada');
  }

  bloque('Avisos: el botón en el seguimiento según el celular');
  {
    const seg = E.leerReal('cliente/seguimiento.js');
    const comun = E.leerReal('cliente/comun.js');
    const trozo = seg.slice(seg.indexOf("var FB_SDK = "), seg.indexOf('function _instalarHtml(){'));
    const armar = (o) => {
      const mem = Object.assign({}, o.mem || {});
      const envios = [];
      const nav = {userAgent: o.ua || 'Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/130 Mobile', platform: 'Linux', maxTouchPoints: 5,
        serviceWorker: {register: async (u) => { envios.push(['sw', u]); return {scope: 'x'}; }}};
      const w = {_segTok: o.tok || TOK, PushManager: function() {}, FBConfig: {KEY: 'k', PRJ: 'p', APP_ID: '1:256086864182:web:abc'},
        firebase: {apps: [], initializeApp(c) { envios.push(['init', c.messagingSenderId]); this.apps.push(1); },
          messaging: () => ({getToken: async (op) => { envios.push(['token', !!op.serviceWorkerRegistration]); return PUSH; }, deleteToken: async () => {}})}};
      const Notif = {permission: o.permiso || 'default', requestPermission: async () => { Notif.permission = o.respuesta || 'granted'; return Notif.permission; }};
      const ctx = vm.createContext({window: w, navigator: nav, Notification: Notif, FORM_API: 'https://api.example/formApi',
        localStorage: {getItem: (k) => mem[k] || null, setItem: (k, v) => { mem[k] = v; }, removeItem: (k) => { delete mem[k]; }},
        document: {querySelector: () => ({}), createElement: () => ({}), head: {appendChild() {}}},
        $: () => null, matchMedia: () => ({matches: !!o.standalone}),
        fetch: async (u, op) => { envios.push(['api', JSON.parse(op.body)]); return {json: async () => ({status: 'ok'})}; }});
      ctx.window.navigator = nav; ctx.window.matchMedia = ctx.matchMedia;
      ctx.window.Notification = Notif; ctx.window.serviceWorker = nav.serviceWorker;
      vm.runInContext((/function esc\(s\)\{.*\}/.exec(comun) || [''])[0] + '\n' + trozo +
        '\nfunction _esApp(){ return !!matchMedia().matches; }\nthis.api={avisosEstado,_avisosHtml,activarAvisos,desactivarAvisos};', ctx);
      ctx.api.mem = mem; ctx.api.envios = envios;
      return ctx.api;
    };
    ok(armar({tok: 'id_1790000000001'}).avisosEstado() === 'no', 'link antiguo sin token: no se ofrece');
    ok(armar({ua: 'Mozilla/5.0 (iPhone) Instagram 300'}).avisosEstado() === 'interna' && armar({ua: 'Mozilla/5.0 (Linux; Android 14; wv) Chrome FBAV/400'}).avisosEstado() === 'interna',
       'navegador interno de Instagram o Facebook: pide abrirlo en el navegador');
    ok(armar({ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4) Safari'}).avisosEstado() === 'ios' && /pantalla de inicio/.test(armar({ua: 'Mozilla/5.0 (iPhone) Safari'})._avisosHtml()),
       'iPhone desde Safari: primero guardarlo en la pantalla de inicio');
    ok(armar({ua: 'Mozilla/5.0 (iPhone) Safari', standalone: true}).avisosEstado() === 'apagado', 'iPhone abierto desde la pantalla de inicio: puede activarlos');
    ok(armar({permiso: 'denied'}).avisosEstado() === 'bloqueado', 'bloqueados en el navegador: explica cómo permitirlos');
    ok(armar({permiso: 'granted', mem: {['tt_avisos_' + TOK]: PUSH}}).avisosEstado() === 'activo', 'ya activados: muestra «Desactivar»');
    const a = armar({});
    ok(a.avisosEstado() === 'apagado' && /Activar/.test(a._avisosHtml()), 'Android o computadora: botón «Activar»');
    await a.activarAvisos();
    const api = a.envios.find((x) => x[0] === 'api');
    ok(a.envios.some((x) => x[0] === 'sw' && x[1] === 'cliente/seg-sw.js') && a.envios.some((x) => x[0] === 'init' && x[1] === '256086864182') &&
       a.envios.some((x) => x[0] === 'token' && x[1] === true), 'pide permiso, registra el service worker y obtiene el token del celular');
    ok(api && api[1].token === TOK && api[1].push === PUSH && api[1].on === true && Object.keys(api[1]).length === 3 && a.mem['tt_avisos_' + TOK] === PUSH,
       'lo envía al servidor (solo token del pedido, token del celular y on) y lo recuerda');
    const no = armar({respuesta: 'denied'});
    await no.activarAvisos();
    ok(!no.envios.some((x) => x[0] === 'api'), 'si el cliente no da permiso: no envía nada');
    const d = armar({permiso: 'granted', mem: {['tt_avisos_' + TOK]: PUSH}});
    await d.desactivarAvisos();
    ok(d.envios.find((x) => x[0] === 'api')[1].on === false && !d.mem['tt_avisos_' + TOK], 'desactivar: avisa al servidor y lo olvida');
  }

  bloque('Avisos: el service worker muestra y abre solo lo seguro');
  {
    const ev = {};
    const notifs = [];
    const abiertos = [];
    const self = {location: {href: 'https://total-tools-24ce8.web.app/cliente/seg-sw.js', origin: 'https://total-tools-24ce8.web.app'},
      registration: {scope: 'https://total-tools-24ce8.web.app/cliente/', showNotification: async (t, o) => notifs.push([t, o])},
      clients: {claim: async () => {}, matchAll: async () => [], openWindow: async (u) => abiertos.push(u)},
      skipWaiting() {}, addEventListener: (n, f) => { ev[n] = f; }};
    vm.runInNewContext(E.leerReal('cliente/seg-sw.js'), {self, URL});
    const empujar = async (data) => { let p; ev.push({data: {json: () => data}, waitUntil: (x) => { p = x; }}); await p; };
    await empujar({data: {titulo: '¡Tu pedido va en camino!', cuerpo: 'Pedido #B002-1.', url: 'https://total-tools-24ce8.web.app/seguimiento.html?seg=' + TOK, tag: 'pedido'}});
    ok(notifs[0][0] === '¡Tu pedido va en camino!' && notifs[0][1].data.url === 'https://total-tools-24ce8.web.app/seguimiento.html?seg=' + TOK, 'muestra el aviso con su link');
    await empujar({data: {titulo: 'x', url: 'https://evil.example/robar'}});
    ok(notifs[1][1].data.url === 'https://total-tools-24ce8.web.app/seguimiento.html', '⚠️ un link a otro sitio se cambia por tu seguimiento');
    await empujar({data: {url: 'javascript:alert(1)'}});
    ok(notifs[2][0] === 'Total Tools' && notifs[2][1].data.url === 'https://total-tools-24ce8.web.app/seguimiento.html', 'sin datos o con link peligroso: aviso genérico y seguro');
    let pc;
    ev.notificationclick({notification: {close() {}, data: {url: notifs[0][1].data.url}}, waitUntil: (x) => { pc = x; }});
    await pc;
    ok(abiertos[0] === notifs[0][1].data.url, 'al tocarlo abre su seguimiento');
    ok(/"source": "cliente\/seg-sw\.js"[\s\S]{0,120}no-cache/.test(E.leerReal('firebase.json')), 'el service worker no se queda en caché');
  }

  bloque('Avisos: permisos de la página y del panel');
  {
    ['index.html', 'formulario.html', 'seguimiento.html'].forEach((f) => {
      const h = E.leerReal(f);
      ok(/connect-src[^;]*https:\/\/fcmregistrations\.googleapis\.com[^;]*https:\/\/firebaseinstallations\.googleapis\.com/.test(h), f + ': permite registrar el celular en Firebase');
    });
    const v = E.leerReal('panel/config/vitrina.js');
    ok(/Avisos al celular de tus clientes/.test(v) && /avisos: \{activos: !\(_v\.avisos && _v\.avisos\.activos === false\)\}/.test(v), 'interruptor en Configuración');
    ok(/exports\.avisosClientes = onSchedule\(\{\s*schedule: "\*\/2 \* \* \* \*"/.test(E.leer('functions/index.js')), 'revisa cada 2 minutos');
  }
};
