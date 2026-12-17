'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

const LINK = 'https://apisale.institucional.pe/sale/view/logistico/pdf/abc/ticket';

function montar(op) {
  const o = op || {};
  const els = {};
  const caja = {id: 'cotizDoc', innerHTML: '', className: '', clientWidth: 360,
    classList: {s: new Set(), contains(c) { return this.s.has(c); }, toggle(c, on) { if (on) this.s.add(c); else this.s.delete(c); }},
    querySelector(sel) {
      if (sel === '.visor-tg') return (this._tg = this._tg || {setAttribute(k, v) { this[k] = v; }});
      if (sel === '.visor-cuerpo') return (this._cu = {clientWidth: 360, hijos: [], appendChild(c) { this.hijos.push(c); }});
      return null;
    }};
  els.cotizDoc = caja;
  const pedidos = [];
  const ls = {};
  const w = {
    _authToken: async () => 'tok', devicePixelRatio: 2,
    localStorage: {getItem: (k) => (k in ls ? ls[k] : null), setItem: (k, v) => { ls[k] = v; }},
    fetch: async (u, op2) => { pedidos.push([u, op2]); return o.respuesta || {ok: true, headers: {get: () => 'application/pdf'}, arrayBuffer: async () => new ArrayBuffer(8)}; },
    pdfjsLib: {getDocument: () => ({promise: Promise.resolve({numPages: o.paginas || 1, getPage: async (k) => { if (o.alPagina) o.alPagina(k); return {
      getViewport: (x) => ({width: 200 * (typeof x === 'object' ? x.scale : x), height: 300 * (typeof x === 'object' ? x.scale : x)}),
      render: () => ({promise: Promise.resolve()})}; }})})},
    document: {getElementById: (id) => els[id] || null, head: {appendChild(x) { els.visorEstilos = x; }},
      createElement: (t) => (t === 'canvas' ? {getContext: () => ({}), setAttribute(k, v) { this[k] = v; }} : {})},
  };
  vm.runInNewContext(E.leerReal('panel/config/comprobante-visor.js'), {window: w});
  return {V: w.ComprobanteVisor, caja, pedidos, ls, w, els};
}

module.exports = async ({bloque, ok}) => {
  bloque('El comprobante se ve dentro del panel');
  {
    const m = montar({paginas: 6});
    const s = {id: 'id_1', links: [{u: LINK}]};
    await m.V.mostrar(s, 'cotizDoc');
    ok(m.pedidos.length === 1 && /extraerComprobante\?modo=pdf&pedidoId=id_1$/.test(m.pedidos[0][0]) && m.pedidos[0][1].headers.Authorization === 'Bearer tok',
       'lo pide al servidor con la sesión (el link de afuera no se toca)');
    ok(m.caja._cu.hijos.length === m.V.MAX_PAGINAS && m.caja._cu.hijos[0].width === 720 && m.caja._cu.hijos[0]['aria-label'] === 'Página 1 del comprobante',
       'dibuja hasta 4 páginas, al ancho del panel y nítidas en celular');
    ok(/href="https:\/\/apisale\.institucional\.pe\/sale\/view\/logistico\/pdf\/abc\/ticket" target="_blank" rel="noopener"/.test(m.caja.innerHTML), '🔗 para abrirlo aparte, como antes');
    ok(m.els.visorEstilos && /\.visor-doc\{flex-shrink:0;/.test(m.els.visorEstilos.textContent), 'sus estilos viajan con el módulo (no pesan al abrir el panel)');
    await m.V.mostrar(s, 'cotizDoc');
    ok(m.pedidos.length === 1, 'si lo vuelves a abrir, no lo descarga de nuevo');
    m.caja._tg.onclick.call(m.caja._tg);
    ok(m.caja.classList.contains('cerrado') && m.ls.tt_visor_oculto === '1' && m.caja._tg['aria-expanded'] === 'false', '«Ocultar» lo pliega y se recuerda');
    await m.V.mostrar({id: 'id_2', links: [{u: LINK}]}, 'cotizDoc');
    ok(/class="visor-tg" aria-expanded="false">Mostrar/.test(m.caja.innerHTML) && m.caja.className === 'visor-doc cerrado', 'la próxima vez sale plegado');
  }

  bloque('Casos raros');
  {
    let m = montar();
    await m.V.mostrar({id: 'id_1', links: [{u: 'https://drive.google.com/x'}]}, 'cotizDoc');
    ok(m.caja.innerHTML === '' && !m.pedidos.length, 'sin link de comprobante no aparece nada');
    m = montar({respuesta: {ok: false, headers: {get: () => 'application/json'}, json: async () => ({motivo: 'No se pudo traer el comprobante: HTTP 404'})}});
    await m.V.mostrar({id: 'id_1', links: [{u: LINK}]}, 'cotizDoc');
    ok(/visor-msg mal/.test(m.caja.innerHTML) && /HTTP 404/.test(m.caja.innerHTML) && /🔗 para abrirlo aparte/.test(m.caja.innerHTML), 'si falla, lo dice y deja abrirlo aparte');
    m = montar({respuesta: {ok: true, headers: {get: () => 'text/html'}, json: async () => { throw new Error('x'); }}});
    await m.V.mostrar({id: 'id_1', links: [{u: LINK}]}, 'cotizDoc');
    ok(/No se pudo traer/.test(m.caja.innerHTML), 'si no vuelve un PDF, no se intenta dibujar');
    m = montar();
    await m.V.mostrar({id: 'id_1', links: [{u: 'https://apisale.institucional.pe/x" onmouseover="alert(1)'}]}, 'cotizDoc');
    ok(!/onmouseover/.test(m.caja.innerHTML) && !/<a /.test(m.caja.innerHTML), '⚠️ un link raro no se pinta');
    m = montar();
    const lento = m.V.mostrar({id: 'id_1', links: [{u: LINK}]}, 'cotizDoc');
    const rapido = m.V.mostrar({id: 'id_9', links: [{u: LINK}]}, 'cotizDoc');
    await Promise.all([lento, rapido]);
    ok(m.caja._cu.hijos.length === 1, 'si cambias de pedido mientras carga, solo se dibuja el último');
    let mm = null; let viejo = null; let otro = null;
    mm = montar({paginas: 3, alPagina: (k) => { if (k === 1 && !viejo) { viejo = mm.caja._cu; otro = mm.V.mostrar({id: 'id_8', links: [{u: 'https://drive.google.com/x'}]}, 'cotizDoc'); } }});
    await mm.V.mostrar({id: 'id_7', links: [{u: LINK}]}, 'cotizDoc');
    await otro;
    ok(viejo && viejo.hijos.length === 1, 'si se abre otro mientras dibuja, deja de dibujar el anterior');
    m = montar(); m.w._authToken = undefined;
    await m.V.mostrar({id: 'id_3', links: [{u: LINK}]}, 'cotizDoc');
    ok(/Recarga la página/.test(m.caja.innerHTML), 'sin sesión: pide recargar');
  }

  bloque('El servidor');
  {
    const idx = E.leer('functions/index.js');
    const ex = idx.slice(idx.indexOf('exports.extraerComprobante'), idx.indexOf('const WEB_DOC'));
    ok(ex.indexOf('shalomPuerta.esAdminDe(quien, ADMINS)') > 0 && ex.indexOf('esAdminDe(quien, ADMINS)') < ex.indexOf('_verComprobante(pedidoId, res)'),
       '⚠️ solo administradores (antes bastaba cualquier sesión de Google)');
    const vc = idx.slice(idx.indexOf('async function _verComprobante'), idx.indexOf('exports.extraerComprobante'));
    ok(/comprobante\.buscarLink\(snap\.data\(\)\.links\)/.test(vc) && /comprobante\.validarUrl\(link\)/.test(vc), 'solo el link del propio pedido y validado (apisale, ruta de PDF)');
    ok(/ticketShalom\.ID_PEDIDO\.test\(pedidoId\)/.test(vc), 'id de pedido limpio');
    ok(/Date\.now\(\) - memo\.ts < PDF_MEMO_MS/.test(vc) && /const PDF_MEMO_MS = 10 \* 60 \* 1000;/.test(idx), 'guarda el PDF 10 minutos en memoria (rápido y sin bajarlo de nuevo)');
    ok(/res\.set\("Content-Type", "application\/pdf"\)/.test(vc) && /res\.set\("Cache-Control", "private, no-store"\)/.test(vc) && /X-Content-Type-Options", "nosniff"/.test(vc),
       'responde como PDF privado, sin caché del navegador');
  }

  bloque('El cuaderno lo carga arriba');
  {
    const c = E.leerReal('panel/config/cotizacion.js');
    ok(c.indexOf("'<div id=\"cotizDoc\"></div>'") > 0 && c.indexOf("'<div id=\"cotizDoc\"></div>'") < c.indexOf('<div id="cotizDesc"'), 'el comprobante va arriba, antes de todo lo demás');
    ok(/if\(_apisaleLink\(s\) && window\.Shalom && Shalom\.modulo\) Shalom\.modulo\('comprobante-visor'\)\.then\(function\(\)\{ if\(_curId===id\) ComprobanteVisor\.mostrar\(s, 'cotizDoc'\); \}/.test(c),
       'al abrir el cuaderno se carga solo, y solo si sigue abierto ese pedido');
    ok(/if\(window\.ComprobanteVisor && !_apisaleLink\(s\)\) ComprobanteVisor\.mostrar\(s, 'cotizDoc'\);/.test(c), 'un pedido sin comprobante corta la carga del anterior');
    ok(/la boleta se ve <b>arriba, dentro del panel<\/b>/.test(c), 'la Ayuda lo explica');
  }
};
