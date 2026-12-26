'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const V = require('../functions/visionEtiqueta.js');

function cargar(extra) {
  const w = Object.assign({document: {getElementById: () => null}, localStorage: {getItem: () => 'ana.demo@x.com'}}, extra || {});
  vm.runInNewContext(E.leerReal('panel/pedidos/alistar.js'), {window: w, Date, setTimeout, clearTimeout});
  return {A: w.Alistar, w};
}

function datos() {
  return {shipments: [
    {id: 'p1', name: 'ANA DEMO', status: 'POR ALISTAR', cotizItems: [{codigo: 'TPBXS101', desc: 'CAJA 16', cant: 2}, {codigo: 'TFBLI20011', desc: 'BATERIA', cant: 1, rama: true, de: 'TPBXS101'}]},
    {id: 'p2', name: 'LUIS DEMO', status: 'POR ALISTAR', cotizItems: [{codigo: 'TPBXS101', desc: 'CAJA 16', cant: 1}, {codigo: 'TX9', desc: 'OTRO', cant: 1, compra: {fecha: '2026-12-20', prov: 'sfr'}}]},
    {id: 'p3', name: 'EVA DEMO', status: 'ENVIADO', cotizItems: [{codigo: 'TPBXS101', cant: 1}]}]};
}

module.exports = async ({bloque, ok}) => {
  bloque('Alistar: progreso y marcas');
  {
    const {A} = cargar();
    const S = datos();
    ok(A.pedidosPorAlistar(S).map((s) => s.id).join() === 'p1,p2', 'solo los pedidos en POR ALISTAR');
    ok(A.progreso(S.shipments[0]).total === 3 && A.progreso(S.shipments[0]).hechos === 0, 'cuenta unidades, ramas incluidas');
    let r = A.marcar(S.shipments[0], 0, 1, 'barras', 100);
    ok(r.n === 1 && !r.completo && S.shipments[0].cotizItems[0].alistado.u === 'ana.demo' && S.shipments[0].cotizItems[0].alistado.vias.barras === 1, 'anota quién y cómo (escaneado)');
    r = A.marcar(S.shipments[0], 0, 5, 'toque', 200);
    ok(r.n === 2 && r.completo && r.extra, '⚠️ no deja marcar de más (2 de 2)');
    A.marcar(S.shipments[0], 1, 1, 'etiqueta');
    ok(A.progreso(S.shipments[0]).completo && /3 unidades/.test(A.resumen(S.shipments[0])) && /1 escaneadas/.test(A.resumen(S.shipments[0])) && /1 por etiqueta/.test(A.resumen(S.shipments[0])), 'pedido completo, con resumen de cómo se alistó');
    A.falta(S.shipments[1], 1, 'danado');
    ok(S.shipments[1].cotizItems[1].alistado.falta === 'danado' && !S.shipments[1].cotizItems[1].compra && A.progreso(S.shipments[1]).faltas === 1 && !A.progreso(S.shipments[1]).completo,
       'dañado o falta: se marca, deja de estar comprado y el pedido no se completa');
  }

  bloque('Alistar: lo que falta vuelve al pedido a proveedores');
  {
    const w = {document: {getElementById: () => null}};
    vm.runInNewContext(E.leerReal('panel/config/compras.js'), {window: w, Date, setTimeout, clearTimeout});
    const S = datos();
    S.suppliers = [{id: 'sfr', name: 'SFR', items: []}];
    S.shipments[1].cotizItems[1] = {codigo: 'TX9', desc: 'OTRO', cant: 1, proveedor: 'sfr', alistado: {falta: 'falta'}};
    const d = w.Compras.armarDia(S, null);
    const it = d.grupos[0] && d.grupos[0].items.find((x) => x.codigo === 'TX9');
    ok(it && it.falta === 'falta', 'un producto que faltó al alistar aparece en el Pedido del día');
    ok(!d.grupos.some((g) => g.items.some((x) => x.codigo === 'TPBXS101')), 'lo que no faltó no se vuelve a pedir');
  }

  bloque('Alistar: por producto (varios pedidos a la vez)');
  {
    const {A} = cargar();
    const S = datos();
    const g = A.porProducto(S);
    const caja = g.find((x) => x.codigo === 'TPBXS101');
    ok(caja.total === 3 && caja.pedidos.length === 2 && !g.some((x) => x.pedidos.some((p) => p.id === 'p3')), 'junta el mismo código de varios clientes (3 cajas: 2 para Ana, 1 para Luis)');
    A.sumarProducto(S, caja.clave, 'toque'); A.sumarProducto(S, caja.clave, 'toque'); const r3 = A.sumarProducto(S, caja.clave, 'toque');
    ok(S.shipments[0].cotizItems[0].alistado.n === 2 && r3.pedido.id === 'p2' && S.shipments[1].cotizItems[0].alistado.n === 1, 'reparte en orden: primero completa a Ana, luego a Luis');
    ok(A.sumarProducto(S, caja.clave, 'toque').lleno === true, 'cuando ya está todo, no marca de más');
  }

  bloque('Alistar: código de barras que se va aprendiendo');
  {
    const {A} = cargar();
    const S = datos();
    const l = S.shipments[0].cotizItems;
    ok(A.resolverEscaneo('6932584806669', {}, l).tipo === 'desconocido', 'un código de barras nuevo: pregunta qué producto es');
    const m = {e6932584806669: 'TPBXS101', e7750000000001: 'TZZ1'};
    ok(A.resolverEscaneo('6932584806669', m, l).tipo === 'ok' && A.resolverEscaneo('6932584806669', m, l).idx === 0, 'ya aprendido: marca el producto correcto');
    ok(A.resolverEscaneo('7750000000001', m, l).tipo === 'otro', '⚠️ un producto que no va en este pedido: avisa');
    A.marcar(S.shipments[0], 0, 2, 'barras');
    ok(A.resolverEscaneo('6932584806669', m, l).tipo === 'completo', 'si ya está completo, lo dice');
    const guardados = [];
    const {A: A2} = cargar({_fbEanLeer: async () => ({}), _fbEanGuardar: async (e, c) => guardados.push([e, c])});
    const mm = await A2.aprender('6932584806669', 'tpbxs101');
    ok(mm.e6932584806669 === 'TPBXS101' && guardados[0].join() === '6932584806669,TPBXS101', 'lo guarda en la nube para todo tu equipo');
    const nube = E.leerReal('panel/datos/nube.js');
    ok(/fsPatch\(`\$\{RAIZ\}\/ean`, \{\['e' \+ ean\]: String\(codigo\)\}\)/.test(nube) && /\^\\d\{8,14\}\$/.test(nube), 'un campo por código de barras (no se pisan entre equipos), validado');
  }

  bloque('Etiqueta con Google Cloud Vision (servidor)');
  {
    ok(V.validarImagen(Buffer.from([0xff, 0xd8, 1, 2]).toString('base64')).ok && !V.validarImagen('hola!').ok && !V.validarImagen(Buffer.from('GIF89a').toString('base64')).ok, 'solo fotos JPG/PNG/WEBP');
    ok(V.validarImagen(Buffer.alloc(V.MAX_BYTES + 10, 0xff).toString('base64')).motivo === 'IMAGEN_GRANDE', 'con tope de peso');
    const txt = '16" STACKABLE TOOL BOX\nTPBXS101\n6 932584 806669\nMADE IN CHINA';
    ok(V.coincidir(txt, ['TPBXS101', 'TFBLI20011']).codigo === 'TPBXS101', 'encuentra el código de la etiqueta entre los del pedido');
    ok(V.coincidir('TPBX5I01', ['TPBXS101', 'TFBLI20011']).codigo === 'TPBXS101', 'aunque lea mal letras parecidas (5/S, I/1)');
    ok(V.coincidir('TP8X5I0I', ['TPBXS101']).codigo === 'TPBXS101', 'varias letras confundidas a la vez (8/B, 5/S, I/1)');
    ok(V.coincidir('TPAXR201', ['TPBXS101']) === null, 'pero con 3 letras distintas de verdad, no lo da por bueno');
    ok(V.coincidir('TFBLI20011', ['TPBXS101']) === null && V.coincidir('', ['X']) === null, 'si no es de este pedido, no inventa');
    ok(V.eans(txt).join() === '6932584806669', 'saca el código de barras del texto para aprenderlo');
    ok(V.cuota({dia: '2026-12-26', n: 1000}, '2026-12-26').permitido === false && V.cuota({dia: '2026-12-25', n: 1000}, '2026-12-26').permitido === true, 'tope de lecturas por día (1000 por defecto, controla el costo)');
    ok(V.textoDe({responses: [{fullTextAnnotation: {text: 'ABC'}}]}) === 'ABC' && V.textoDe({}) === '', 'lee la respuesta de Vision');
    let pedido = null;
    const r = await V.leer('QUJD', {fetch: async (u, op) => { if (/metadata/.test(u)) return {ok: true, json: async () => ({access_token: 'tok'})}; pedido = op; return {ok: true, status: 200, json: async () => ({responses: [{fullTextAnnotation: {text: 'TPBXS101'}}]})}; }});
    ok(r.ok && r.texto === 'TPBXS101' && pedido.headers.Authorization === 'Bearer tok' && JSON.parse(pedido.body).requests[0].features[0].type === 'TEXT_DETECTION', 'usa la cuenta del servidor (sin claves en el código) y pide solo texto');
    const r2 = await V.leer('QUJD', {fetch: async (u) => (/metadata/.test(u) ? {ok: true, json: async () => ({access_token: 't'})} : {ok: false, status: 403})});
    ok(r2.motivo === 'VISION_APAGADA', 'si Vision no está activado, lo dice claro');
    const idx = E.leer('functions/index.js');
    ok(/if \(paso\.orquestar === "leerEtiqueta"\)/.test(idx) && /visionEtiqueta\.cuota\(sv\.exists \? sv\.data\(\) : null, hoyV,/.test(idx) && /leerEtiqueta: true/.test(E.leer('functions/shalomPuerta.js')),
       'pasa por la puerta de administradores y cuenta la cuota en una transacción');
  }

  bloque('Alistar: conectado al panel');
  {
    const html = E.leerReal('index.html');
    ok(/Shalom\.modulo\('alistar'\)\.then\(function\(\)\{Alistar\.abrir\(\)\}/.test(html) && /aria-label="Alistar pedidos"/.test(html), '📋 Alistar en la barra de Envíos');
    const {A} = cargar({S: datos()});
    const h = A.detalleHtml(datos().shipments[0]);
    ok(/data-cam="barras">📷 Escanear/.test(h) && /data-cam="etiqueta">🔤 Leer etiqueta/.test(h) && /data-mas="0"/.test(h) && /data-falta="0"/.test(h) && /va con TPBXS101/.test(h), 'en el pedido: escanear, leer etiqueta, marcar, falta, y las ramas');
    ok(/sin productos/.test(A.listaHtml({shipments: [{id: 'x', name: 'X', status: 'POR ALISTAR'}]})) && /No hay pedidos/.test(A.listaHtml({shipments: []})), 'pedido sin productos o sin pedidos: lo dice');
  }
};
