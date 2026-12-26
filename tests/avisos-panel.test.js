'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function elemento() {
  const el = {children: [], style: {}, classList: {add() {}, remove() {}, contains: () => false}, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, addEventListener() {},
    appendChild(c) { this.children.push(c); c.parentNode = this; return c; }, removeChild(c) { this.children.splice(this.children.indexOf(c), 1); },
    get firstChild() { return this.children[0]; }, querySelector: () => null};
  return el;
}

function cargar(extra) {
  const cuerpo = elemento();
  const porId = {};
  const doc = {readyState: 'complete', hidden: false, body: cuerpo, head: elemento(), addEventListener() {},
    createElement: () => elemento(), getElementById: (id) => porId[id] || cuerpo.children.find((c) => c.id === id) || null};
  const w = Object.assign({document: doc, localStorage: {getItem: (k) => (k === 'tt_auth_email' ? 'ana.demo@ejemplo.com' : null)}}, extra || {});
  const timers = [];
  vm.runInNewContext(E.leerReal('panel/pantalla/avisos.js'), {window: w, Date, setTimeout: (f, ms) => { timers.push([f, ms]); return timers.length; }, clearTimeout() {}, setInterval() {}});
  return {A: w.Avisos, w, timers, cuerpo, porId};
}

module.exports = async ({bloque, ok}) => {
  bloque('Mis acciones: compartidas, las últimas 40');
  {
    const escritos = [];
    const {A, timers, cuerpo} = cargar({_fbBitacoraAgregar: async (c, v) => escritos.push([c, v])});
    const x = A.anotar({k: 'imprimir', i: '🖨️', t: 'Impreso: <b>ANA</b>', id: 'p1'});
    ok(x.u === 'ana.demo' && x.t === 'Impreso: b ANA /b' && x.ts > 0 && x.r.length > 0, 'guarda quién (solo la parte antes de la @), cuándo y sin < >');
    ok(A.anotar({t: ''}) === null, 'sin texto no guarda nada');
    timers.filter((t) => t[1] === 400).forEach((t) => t[0]());
    await new Promise((r) => setImmediate(r));
    ok(escritos.length === 1 && escritos[0][0] === 'a' && escritos[0][1][0].id === 'p1', 'se escribe en la nube en lote (una sola escritura por ráfaga)');
    timers.filter((t) => t[1] === 250).forEach((t) => t[0]());
    ok(cuerpo.children.length === 1 && cuerpo.children[0].children.length === 1, 'y aparece como aviso arriba');
    const s = {id: 'p2', name: 'LUIS', status: 'ENVIADO'};
    A._gesto(0);
    ok(A.estadoCambiado(s) === null, 'un cambio automático (sin que toques nada) no se anota como tuyo');
    A._gesto(Date.now());
    ok(A.estadoCambiado(s).t === 'LUIS → ENVIADO', 'un cambio que hiciste sí');
  }

  bloque('Agrupa y ordena');
  {
    const {A} = cargar();
    const base = 1e12;
    const l = [{t: 'ANA → ENVIADO', g: 'estado:ENVIADO', gl: '→ ENVIADO', u: 'ana', ts: base, r: 'a', id: '1'}, {t: 'LUIS → ENVIADO', g: 'estado:ENVIADO', gl: '→ ENVIADO', u: 'ana', ts: base + 1000, r: 'b', id: '2'},
      {t: 'EVA → ENVIADO', g: 'estado:ENVIADO', gl: '→ ENVIADO', u: 'luis', ts: base + 2000, r: 'c', id: '3'}, {t: 'Impreso', u: 'ana', ts: base + 3000, r: 'd'},
      {t: 'ANA → ENVIADO', g: 'estado:ENVIADO', gl: '→ ENVIADO', u: 'ana', ts: base, r: 'a', id: '1'}];
    const g = A.agrupar(l);
    ok(g.length === 3 && g[0].t === 'Impreso' && g[1].u === 'luis' && g[2].n === 2 && A.textoDe(g[2]) === '2 pedidos → ENVIADO', 'junta lo mismo seguido de la misma persona; más nuevo primero; sin repetidos');
    ok(A.ultimas(Array.from({length: 60}, (_, i) => ({ts: base + i, r: String(i)}))).length === 40, 'guarda solo las últimas 40');
    const v = A.vistasRecientes([{id: 'a', ts: 1, r: '1'}, {id: 'a', ts: 5, r: '2'}, {id: 'b', ts: 3, r: '3'}, {ts: 9, r: '4'}]);
    ok(v.map((x) => x.id + x.ts).join() === 'a5,b3', 'vistas: cada tarjeta una vez, la más reciente');
  }

  bloque('Vistas recientes');
  {
    const {A} = cargar();
    ok(A.vista('p1', 'ANA').id === 'p1' && A.vista('p1', 'ANA') === null, 'abrir la misma tarjeta seguido no se repite');
    ok(A.vista('', 'x') === null, 'sin pedido no anota');
  }

  bloque('Sincroniza con el equipo');
  {
    const ahora = Date.now();
    let nube = {a: [{t: 'viejo', u: 'luis', ts: ahora - 5000, r: 'x'}], v: [], t: 'T1'};
    const recortes = [];
    const {A, cuerpo} = cargar({_fbBitacoraLeer: async () => nube, _fbBitacoraRecortar: async (a, v, t) => { recortes.push([a.length, v.length, t]); return true; }});
    await A.sincronizar();
    ok(A.datos().a.length === 1 && cuerpo.children.length === 0, 'la primera vez solo carga (no te llena de avisos viejos)');
    nube = {a: nube.a.concat([{t: 'EVA → ENVIADO', u: 'luis', ts: ahora, r: 'y', id: 'e'}, {t: 'mío', u: 'ana.demo', ts: ahora, r: 'z'}]), v: [], t: 'T2'};
    await A.sincronizar();
    const caja = cuerpo.children[0];
    ok(cuerpo.children.length === 1 && caja && caja.children.length === 1 && /EVA → ENVIADO/.test(caja.children[0].innerHTML) && /👤 luis/.test(caja.children[0].innerHTML), 'lo que hace otro del equipo te llega como aviso (lo tuyo no se repite)');
    nube = {a: Array.from({length: 80}, (_, i) => ({t: 'x', u: 'ana.demo', ts: ahora - i, r: 'r' + i})), v: [], t: 'T3'};
    await A.sincronizar();
    ok(recortes.length === 1 && recortes[0][0] === 40 && recortes[0][2] === 'T3', 'si crece demasiado, la recorta a 40 (solo si nadie escribió entretanto)');
  }

  bloque('Como máximo 3 avisos a la vez');
  {
    const {A, cuerpo} = cargar();
    for (let i = 0; i < 5; i++) A.banner({t: 'aviso ' + i});
    ok(cuerpo.children.length === 1 && cuerpo.children[0].children.length === 3 && /aviso 4/.test(cuerpo.children[0].children[2].innerHTML), 'se ven los 3 más nuevos');
    ok(A.banner({t: ''}) === null, 'sin texto no aparece');
  }

  bloque('Mientras no estabas');
  {
    const {A} = cargar();
    const desde = 1000;
    const t = A.resumenVuelta(desde, [{createdAt: new Date(2000).toISOString()}, {createdAt: new Date(10).toISOString()}, {fechas: {'LLEGÓ A DESTINO': 5000}}, {fechas: {'LLEGÓ A DESTINO': 500}}],
      [{ts: 3000, u: 'luis'}, {ts: 3000, u: 'yo'}, {ts: 10, u: 'luis'}], 'yo');
    ok(t === 'Mientras no estabas: 1 pedido nuevo · 1 llegaron a destino · 1 acción del equipo', 'resume pedidos nuevos, llegadas y lo que hizo el equipo');
    ok(A.resumenVuelta(desde, [], [], 'yo') === '', 'si no pasó nada, no molesta');
  }

  bloque('Pendientes');
  {
    const {A} = cargar({Atencion: {calcular: () => [{k: 'registrar', ico: '🚌', texto: 'Por registrar en Shalom', ids: ['a', 'b']}]}, S: {shipments: []}});
    ok(A.pendientes().length === 1 && A.pendientes()[0].k === 'registrar', 'usa las reglas de Requiere atención');
  }

  bloque('Atajos: imprimir lo que falta y copiar links');
  {
    const abiertos = [];
    const ships = [{id: 'a', name: 'ANA', status: 'NUEVO PEDIDO'}, {id: 'b', name: 'LUIS', status: 'POR ALISTAR', printed: true}, {id: 'c', name: 'EVA', status: 'ALISTADO'},
      {id: 'd', name: 'JUAN', status: 'ENVIADO'}, {id: 'e', name: 'ROSA', status: 'EN PROCESO', _printed: true}];
    const {A} = cargar({S: {shipments: ships}, PrintModule: {openList: (ids) => abiertos.push(ids.join())}, toast() {}});
    ok(A.porImprimir().map((s) => s.id).join() === 'a,c', 'lo que falta imprimir: pedidos aún no enviados y sin etiqueta impresa');
    ok(A.imprimirFaltantes() === 2 && abiertos[0] === 'a,c', '🖨️ abre la impresión con todos ellos');
    const vacio = cargar({S: {shipments: [ships[1]]}, PrintModule: {openList: () => abiertos.push('x')}, toast() {}});
    ok(vacio.A.imprimirFaltantes() === 0 && abiertos.length === 1, 'si no falta nada, lo dice y no abre nada');
    const m = cargar({Seleccion: {marcados: () => [ships[0]]}, visibleShipments: () => ships});
    ok(m.A.paraLinks().origen === 'marcados' && m.A.paraLinks().lista.length === 1, 'links: de los marcados si hay');
    const v = cargar({Seleccion: {marcados: () => []}, visibleShipments: () => ships.slice(0, 2)});
    ok(v.A.paraLinks().origen === 'vista' && v.A.paraLinks().lista.length === 2, 'si no, de la lista que estás viendo');
    ok(A.textoLinks(ships.slice(0, 2), (id) => (id === 'a' ? 'https://x/seg?seg=t1_a' : '')) === 'ANA: https://x/seg?seg=t1_a', 'un link por línea con el nombre');
    const copiados = [];
    const c = cargar({Seleccion: {marcados: () => ships.slice(0, 2)}, linkSeguimientoDe: (id) => 'https://x/s?seg=t1_' + id, navigator: {clipboard: {writeText: async (t) => copiados.push(t)}}});
    ok(await c.A.copiarLinks() === 2 && copiados[0].split('\n').length === 2, '🔗 los copia');
  }

  bloque('Panel de avisos');
  {
    const w = {document: {getElementById: () => null}, Avisos: cargar().A, S: {shipments: [{id: 'p1', name: 'ANA DEMO', status: 'ENVIADO'}]}};
    vm.runInNewContext(E.leerReal('panel/pantalla/avisos-panel.js'), {window: w});
    const P = w.AvisosPanel;
    const h = P.pendientesHtml([{k: 'registrar', ico: '🚌', texto: 'Por registrar <b>', ids: ['a', 'b'], urgente: true}]);
    ok(/2 · Por registrar &lt;b&gt;/.test(h) && /data-ver="registrar"/.test(h) && /avp-card urg/.test(h), 'cada pendiente con su cantidad y «Ver →» (escapado)');
    ok(/Todo al día/.test(P.pendientesHtml([])), 'sin pendientes: todo al día');
    const ac = P.accionesHtml([{t: 'ANA → ENVIADO', i: '🔄', u: 'luis', ts: 1000, r: 'a', id: 'p1'}, {t: 'Impreso', i: '🖨️', u: 'yo', ts: 2000, r: 'b'}], 'yo', 1000 + 7200000);
    ok(/data-ir="p1"/.test(ac) && /👤 luis/.test(ac) && /Tú/.test(ac) && /hace 1 h/.test(ac), 'acciones: quién, cuándo y tocar para ir');
    const vi = P.vistasHtml([{id: 'p1', n: 'ANA', ts: 1, r: '1', u: 'yo'}, {id: 'p9', n: 'BORRADO', ts: 2, r: '2'}], 'yo', 1000);
    ok(/ANA DEMO/.test(vi) && /ya no está en la lista/.test(vi) && /🗑️/.test(vi) && (vi.match(/📦/g) || []).length === 1, 'vistas: con su etiqueta actual; avisa si ya no está');
    const r = P.rapidasHtml(3, 0, 'vista');
    ok(/data-rap="imprimir">🖨️ Imprimir lo que falta<b>3<\/b>/.test(r) && /data-rap="links" disabled/.test(r), 'arriba: 🖨️ imprimir lo que falta y 🔗 copiar links, con su cantidad');
    ok(P.hace(0, 30000) === 'ahora' && P.hace(0, 86400000 * 1.5) === 'ayer' && P.hace(0, 86400000 * 3) === 'hace 3 días', 'tiempo en palabras');
  }

  bloque('Encabezado limpio y conectado');
  {
    const html = E.leerReal('index.html');
    const hdr = html.slice(html.indexOf('<div class="hdr">'), html.indexOf('<div class="tabs">'));
    ok(!/hdrName|hdrPhone|Mi Negocio/.test(hdr), 'sin nombre ni número del negocio en el encabezado');
    ok(/id="avisosSlot"/.test(hdr) && /class="hdr-acc"/.test(hdr) && /aria-label="Cerrar sesión" title="Cerrar sesión"/.test(hdr), 'botones juntos a la derecha, con nombre');
    ok(/<div id="garantiasSlot"><\/div>\s*<div id="notifyBellSlot"><\/div>\s*<button type="button" class="hdr-out"/.test(hdr), 'pedidos nuevos va aparte, en su lugar de antes');
    const nt = E.leerReal('panel/pedidos/notify.js');
    ok(/aria-label="Pedidos nuevos" title="Pedidos nuevos">'\+\s*'📥'/.test(nt) && !/'🔔'\+/.test(nt), 'con otro ícono (📥), distinto de la 🔔 de Avisos');
    const css = E.leerReal('panel.css');
    ok(/\.hdr \.hdr-acc button,\.hdr \.hdr-acc #voiceBtn\{position:relative;width:40px!important;height:40px!important/.test(css), 'todos del mismo tamaño (40 px)');
    const ini = E.leerReal('panel/pantalla/inicio.js');
    ok(/if\(now-_t<380\)\{ clearTimeout\(_espera\); _t=0; abrirDashboard\(\); return; \}/.test(ini) && /Shalom\.modulo\('dashboard'\)/.test(ini), 'doble toque en el logo: Dashboard (se carga al abrirlo)');
    const nube = E.leerReal('panel/datos/nube.js');
    ok(/appendMissingElements/.test(nube) && /\$\{RAIZ\}\/bitacora/.test(nube) && /w\.currentDocument = \{updateTime: t\}/.test(nube), 'un documento compartido en panel/bitacora (solo administradores), sin pisar escrituras');
    const at = E.leerReal('panel/pantalla/atajos.js');
    ok(/A\.vistasRecientes\(d\.v\)\.slice\(0, 8\)/.test(at) && /'Mis acciones recientes'/.test(at), 'Ctrl+K busca también tus acciones y tarjetas recientes');
  }
};
