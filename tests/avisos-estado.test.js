'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const P = require('../functions/shalomPuerta.js');
const A = require('../functions/avisosEstado.js');
const W = require('../functions/avisosShalom.js');

const URL_PANEL = 'https://us-central1-proyecto-demo.cloudfunctions.net/shalomWebhook';

module.exports = async ({bloque, ok}) => {
  bloque('Avisos: qué webhook tiene Shalom');
  {
    let w = A.traducirWebhook({webhook: {url: URL_PANEL, active: true}}, URL_PANEL);
    ok(w.ok && w.configurado && w.esEste && w.host === 'us-central1-proyecto-demo.cloudfunctions.net', 'reconoce que avisa a este panel');
    w = A.traducirWebhook({data: {url: 'https://otro.ejemplo.pe/hook'}}, URL_PANEL);
    ok(w.configurado && !w.esEste && w.host === 'otro.ejemplo.pe', 'o que avisa a otra dirección (solo se muestra el dominio)');
    w = A.traducirWebhook({webhook: null}, URL_PANEL);
    ok(w.ok && !w.configurado && !w.esEste, 'sin webhook');
    ok(!A.traducirWebhook({url: URL_PANEL, active: false}, URL_PANEL).configurado, 'apagado en Shalom cuenta como no configurado');
    ok(A.traducirWebhook({url: 'no es url'}, URL_PANEL).host === '' && !A.traducirWebhook(null).ok, 'una dirección rara no rompe nada');
    ok(JSON.stringify(A.traducirWebhook({webhook: {url: URL_PANEL, secret: 'whsec_123'}}, URL_PANEL)).indexOf('whsec') < 0, '⚠️ el secreto nunca viaja al panel');
  }

  bloque('Avisos: cómo van las entregas');
  {
    const e = A.traducirEntregas({total: 120, data: [
      {status: 'SUCCESS', createdAt: '2026-12-15T10:00:00Z', responseStatus: 200, payload: {data: {orderNumber: '101035310'}}},
      {status: 'FAILED', createdAt: '2026-12-16T10:00:00Z', responseStatus: 500, data: {orderNumber: '101035311'}},
      {estado: 'pending', fecha: '2026-12-14T10:00:00Z'},
      {status: 'CANCELLED'},
      {status: 'RARO'}, null,
    ]});
    ok(e.ok && e.exitosas === 1 && e.fallidas === 1 && e.pendientes === 1 && e.canceladas === 1 && e.revisadas === 4 && e.total === 120,
       'cuenta bien, en espera y fallidas (lo raro no cuenta)');
    ok(e.ultima.fecha === '2026-12-16T10:00:00.000Z' && e.ultima.estado === 'FAILED', 'la última es la más reciente');
    ok(e.fallos.length === 1 && e.fallos[0].http === 500 && e.fallos[0].guia === '101035311', 'de cada fallo: cuándo, qué guía y qué respondió');
    const r2 = A.traducirEntregas({data: [{status: 'FAILED', createdAt: '2026-12-01T00:00:00Z', responseStatus: 0},
      {status: 'RARO', createdAt: '2026-12-30T00:00:00Z'}]});
    ok(r2.fallos[0].http === null && r2.ultima.estado === 'FAILED', 'sin respuesta HTTP queda vacío, y lo raro nunca es «la última»');
    ok(A.traducirEntregas({data: Array.from({length: 9}, () => ({status: 'FAILED'}))}).fallos.length === 5, 'muestra hasta 5 fallos');
    ok(!A.traducirEntregas({nada: 1}).ok && A.traducirEntregas([]).revisadas === 0, 'sin lista: no se inventa');
  }

  bloque('Detalle de guía');
  {
    const d = A.traducirDetalle({valor: true, msn: 'ok', data: {numero: '101035310', estado: 'EN DESTINO', pagado: true,
      orden: {destino: 'AGENCIA DEMO', remitente: {nombre: 'TIENDA DEMO'}, hondo: {mas: {nada: 1}}}, token: 'abc', api_key: 'x',
      clave_recojo: '1234', lista: [1, 2], vacio: ''}});
    const ks = d.campos.map((c) => c.k);
    ok(d.ok && ks.indexOf('numero') >= 0 && ks.indexOf('orden › destino') >= 0 && ks.indexOf('orden › remitente › nombre') >= 0, 'aplana el detalle hasta dos niveles');
    ok(d.campos.find((c) => c.k === 'pagado').v === 'sí', 'sí/no en palabras');
    ok(!ks.some((k) => /token|api key|clave/.test(k)), '⚠️ nunca muestra tokens, llaves ni claves de recojo');
    ok(!ks.some((k) => /hondo › mas|lista|vacio/.test(k)), 'sin listas, vacíos ni niveles profundos');
    const largo = {data: {}};
    for (let i = 0; i < 60; i++) largo.data['c' + i] = 'v' + '\u0007'.repeat(2) + 'x'.repeat(200);
    const l = A.traducirDetalle(largo);
    ok(l.campos.length === 40 && l.campos[0].v.length <= 120 && l.campos[0].v.indexOf('\u0007') < 0, 'hasta 40 datos, recortados y sin caracteres de control');
    ok(A.traducirDetalle({valor: false, msn: 'Guía no encontrada'}).motivo === 'NO_ENCONTRADO', 'guía que no existe');
    ok(A.traducirDetalle({valor: false, msn: 'x', data: {a: 1}}).motivo === 'NO_ENCONTRADO' && !A.traducirDetalle({success: false, data: {a: 1}}).ok,
       'si Shalom dice que no, no se muestran datos aunque vengan');
    ok(A.traducirDetalle({data: {nota: 'sk_live_ABCDEFGH123'}}).campos[0].v === 'sk_***', 'una clave de API dentro de un texto se tapa');
    ok(A.traducirDetalle({data: {}}).motivo === 'FORMATO_DESCONOCIDO' && !A.traducirDetalle(null).ok, 'nada reconocible');
    ok(P.traducir('detalle', {data: {numero: '1'}}).ok, 'pasa por la puerta con traductor');
    ok(P.PERMITIDAS.detalle && !P.PERMITIDAS.detalle.soloServidor && P.PERMITIDAS.detalle.ruta === '/track/detail', 'el panel la pide como el rastreo');
    ok(P.PERMITIDAS.detalle.cuerpoCampos.join() === 'numero,codigo' && P.PERMITIDAS.detalle.renombrar.orderNumber === 'numero',
       'solo número y código (como en la documentación)');
  }

  bloque('Historial de entregados');
  {
    const h = A.traducirHistorial({last_page: 3, data: [
      {guideNumber: '101035310', deliveredAt: '2026-12-10', destination: {name: 'AGENCIA DEMO'}, receiver: {name: 'PERSONA DEMO'}, status: 'ENTREGADO'},
      {numero: 'x'}, {orderNumber: '93972666', destino: 'LIMA', destinatario: 'OTRA DEMO'}]});
    ok(h.ok && h.filas.length === 2 && h.ultimaPagina === 3, 'lee las filas y cuántas páginas hay');
    ok(h.filas[0].guia === '101035310' && h.filas[0].destino === 'AGENCIA DEMO' && h.filas[0].cliente === 'PERSONA DEMO' && h.filas[1].destino === 'LIMA',
       'guía, fecha, destino y cliente en varias formas');
    ok(A.traducirHistorial({last_page: 99999, data: []}).ultimaPagina === 500, 'hasta 500 páginas');
    ok(A.traducirHistorial({data: []}).ultimaPagina === 1 && !A.traducirHistorial({x: 1}).ok, 'sin páginas: 1; sin lista: no se inventa');
    ok(P.PERMITIDAS.historial.soloServidor && P.PERMITIDAS.historial.cuerpoCampos.join() === 'instanceId,page', 'solo el servidor, con la cuenta y la página');
  }

  bloque('Suscripciones de pedidos cerrados: se cancelan solas');
  {
    const base = {courier: 'SHALOM', shalomGuia: '101035310', shalomCodigo: 'pmc7', shalomAvisos: 'w1:101035310'};
    const l = W.porCancelar([
      Object.assign({id: 'a', status: 'FINALIZADO'}, base),
      Object.assign({id: 'b', status: 'ENVIADO', trackingStatus: 'Entregado'}, base),
      Object.assign({id: 'c', status: 'ENVIADO'}, base),
      Object.assign({id: 'd', status: 'FINALIZADO'}, base, {shalomAvisos: ''}),
      Object.assign({id: 'e', status: 'FINALIZADO'}, base, {shalomAvisos: 'w1:99999999'}),
      Object.assign({id: 'f', status: 'FINALIZADO'}, base, {shalomCodigo: ''}),
      null,
    ]);
    ok(l.map((x) => x.id).join() === 'a,b', 'solo los finalizados o entregados que siguen suscritos con esa guía');
    ok(l[0].guia === '101035310' && l[0].codigo === 'PMC7', 'con guía y código del pedido');
    ok(W.porCancelar(Array.from({length: 50}, (_, i) => Object.assign({id: 'x' + i, status: 'FINALIZADO'}, base))).length === 30, 'hasta 30 por corrida');
    ok(P.PERMITIDAS.desuscribir.metodo === 'DELETE' && P.PERMITIDAS.desuscribir.soloServidor, 'cancelar es solo del servidor');
    const antes = global.fetch; let url = '', op = null;
    global.fetch = async (u, o) => { url = u; op = o; return {ok: true, status: 200, headers: {get: () => null}, text: async () => '{}'}; };
    let malo;
    try {
      await P.llamar('desuscribir', 'K', {orderNumber: '101035310', orderCode: 'PMC7'});
      const u1 = url; url = '';
      malo = await P.llamar('desuscribir', 'K', {orderNumber: '1&x=2', orderCode: 'PMC7'});
      ok(u1 === 'https://shalomapi.webnova.pe/tracking/subscriptions?orderNumber=101035310&orderCode=PMC7' && op.method === 'DELETE' && op.body === '{}',
         'DELETE con guía y código en la dirección');
    } finally { global.fetch = antes; }
    ok(malo.motivo === 'SIN_DATO' && url === '', 'una guía rara no sale');
    const idx = E.leer('functions/index.js');
    const fn = idx.slice(idx.indexOf('async function _cancelarSuscripciones'), idx.indexOf('async function _avisosActivos'));
    ok(/avisosShalom\.porCancelar\(pedidos, 30\)/.test(fn) && /_porLaPuerta\("desuscribir"/.test(fn), 'el barrido usa la regla probada y la puerta');
    ok(/r\.motivo === "NO_ENCONTRADO"/.test(fn) && /_conMts\(\{shalomAvisos: ""\}\)/.test(fn), 'si ya no existía también se limpia la marca, con _conMts');
    ok(/cancelacion = await _cancelarSuscripciones\(docs\)/.test(idx) && /!cortado && Date\.now\(\) - arranque < TOPE_MS - 60000/.test(idx),
       'corre con los pedidos que el barrido ya leyó (sin lecturas extra) y solo si sobra tiempo');
    ok(/canceladas: cancelacion \? cancelacion\.hechas : 0/.test(idx), 'y lo anota en el informe');
    ok(/u\.canceladas \?/.test(E.leerReal('panel/shalom/shalom-ajustes.js')), 'el panel lo muestra en la última corrida');
  }

  bloque('Revisar avisos e historial: el servidor');
  {
    const idx = E.leer('functions/index.js');
    const rv = idx.slice(idx.indexOf('if (paso.orquestar === "revisarAvisos")'), idx.indexOf('if (paso.orquestar === "historialShalom")'));
    ok(/_porLaPuerta\("avisosVer", \{\}\)/.test(rv) && /_porLaPuerta\("avisosEntregas", \{page: "1", per_page: "50"\}\)/.test(rv) &&
       /traducirWebhook\(v10\.json, url10\)/.test(rv), 'revisa el webhook contra la dirección de este proyecto y las últimas 50 entregas');
    const hi0 = idx.indexOf('if (paso.orquestar === "historialShalom")');
    const hi = idx.slice(hi0, idx.indexOf('if (paso.orquestar ===', hi0 + 10));
    ok(/pag11 > 0 && pag11 <= 500 \? pag11 : 1/.test(hi) && /cfg11\.shalomInstancia/.test(hi), 'página limpia y cuenta de la configuración');
    ok(!/\.set\(|\.update\(/.test(hi + rv), '⚠️ no guarda nada: el historial con datos de clientes solo se muestra');
    ok(P.ORQUESTADAS.revisarAvisos && P.ORQUESTADAS.historialShalom, 'son operaciones del servidor, para administradores');
  }

  bloque('Revisar avisos, historial y detalle: el panel');
  {
    const src = E.leerReal('panel/shalom/avisos-estado.js');
    const els = {};
    const mk = (id) => (els[id] = {id, innerHTML: '', textContent: '', disabled: false});
    ['avisosRevision', 'historialShalom', 'btnRevisarAvisos', 'btnHistorialShalom', 'trkDetalleShalom'].forEach(mk);
    const w = {S: {shipments: [{id: 'p', shalomGuia: '101035310'}]}, toast() {},
      document: {getElementById: (id) => els[id] || null},
      Shalom: {textoMotivo: (m) => 'motivo ' + m}};
    vm.runInNewContext(src, {window: w});
    const V = w.AvisosEstado;
    let h = V.revisionHtml({ok: true, activo: true, webhook: {ok: true, configurado: true, esEste: true},
      entregas: {ok: true, revisadas: 3, exitosas: 2, fallidas: 1, pendientes: 0, canceladas: 0, ultima: {fecha: '2026-12-16T10:00:00Z', estado: 'FAILED'},
        fallos: [{fecha: '2026-12-16T10:00:00Z', guia: '101035311', http: 500}]}});
    ok(/Shalom avisa a este panel/.test(h) && /2<\/b> bien/.test(h) && /1 fallidas/.test(h) && /respondió 500/.test(h), 'muestra si avisa aquí y cómo van las entregas');
    h = V.revisionHtml({ok: true, activo: true, webhook: {ok: true, configurado: true, esEste: false, host: '<b>otro</b>'}, entregas: {ok: true, revisadas: 0}});
    ok(/otra dirección \(&lt;b&gt;otro&lt;\/b&gt;\)/.test(h) && /Todavía no hay entregas/.test(h), 'otra dirección (escapada) y sin entregas');
    h = V.revisionHtml({ok: true, activo: false, webhook: {ok: true, configurado: false}, entregas: {ok: false, motivo: 'LIMITE'}});
    ok(/ningún webhook/.test(h) && /motivo LIMITE/.test(h), 'sin webhook y con error en entregas');
    ok(/figuran apagados/.test(V.revisionHtml({ok: true, activo: false, webhook: {ok: true, configurado: true, esEste: true}, entregas: {ok: true, revisadas: 0}})),
       'avisa si Shalom avisa pero el panel los tiene apagados');
    w.Shalom.revisarAvisos = async () => ({ok: false, motivo: 'SIN_RED'});
    await V.revisar();
    ok(/motivo SIN_RED/.test(els.avisosRevision.innerHTML), 'el botón pinta el resultado');
    const pags = [];
    w.Shalom.historial = async (p) => { pags.push(p); return {ok: true, ultimaPagina: 2, filas: [{guia: p === 1 ? '101035310' : '93972666', fecha: '2026-12-10', destino: '<i>X</i>', cliente: 'DEMO'}]}; };
    await V.historial(1);
    ok(/101035310<\/b> <span class="info-bien">· en tu panel/.test(els.historialShalom.innerHTML) && /&lt;i&gt;X&lt;\/i&gt;/.test(els.historialShalom.innerHTML) &&
       /AvisosEstado\.historial\(2\)/.test(els.historialShalom.innerHTML), 'lista escapada, marca las guías que ya tienes y ofrece «Ver más»');
    await V.historial(2);
    ok(pags.join() === '1,2' && /93972666/.test(els.historialShalom.innerHTML) && /101035310/.test(els.historialShalom.innerHTML) &&
       !/Ver más/.test(els.historialShalom.innerHTML), '«Ver más» suma la página siguiente y se va al final');
    w.Shalom.detalle = async (g, c) => ({ok: true, campos: [{k: 'estado', v: '<script>'}], g, c});
    const r = await V.detalle('101035310', 'PMC7');
    ok(r.g === '101035310' && /<dt>estado<\/dt><dd>&lt;script&gt;<\/dd>/.test(els.trkDetalleShalom.innerHTML), 'el detalle se muestra escapado');
    ok(/no encontró/.test(V.detalleHtml({ok: false, motivo: 'NO_ENCONTRADO'})), 'guía sin detalle');
    const tk = E.leerReal('panel/pedidos/historial.js');
    ok(/var det = \/\^\(\?:\[0-9\]\{8\}\|1\[0-9\]\{8\}\)\$\/\.test\(guia\) && \/\^\[A-Z0-9\]\{4,8\}\$\/\.test\(cod\);/.test(tk) &&
       /global\.AvisosEstado\.detalle\(g, c\)/.test(tk) && !/onclick="/.test(tk), 'en el historial de la guía, el botón solo con guía y código válidos (no se mete texto raro en el onclick)');
    const html = E.leerReal('index.html');
    ok(/id="btnRevisarAvisos"/.test(html) && /id="btnHistorialShalom"/.test(html), 'botones en Configuración → Shalom');
    const sh = E.leerReal('panel/shalom/shalom.js');
    ok(/_pedir\(\{op: 'revisarAvisos'/.test(sh) && /_pedir\(\{op: 'historialShalom'/.test(sh) && /_pedir\(\{op: 'detalle'/.test(sh), 'shalom.js pide las tres');
  }
};
