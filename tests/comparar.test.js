'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function cargar(extra) {
  const notas = [];
  const w = Object.assign({document: {getElementById: () => null}, _histAgregar: (s, e, d) => notas.push([s.id, e, d])}, extra || {});
  vm.runInNewContext(E.leerReal('panel/config/comparar.js'), {window: w, Date, URL, setTimeout, clearTimeout});
  return {C: w.Comparar, notas};
}

function datos() {
  return {suppliers: [{id: 'sfr', name: 'SFR', phone: '900000001'}, {id: 'fr', name: 'FRANK DEMO', phone: '900000002'}, {id: 'tienda', name: 'Tienda', tipo: 'tienda'}],
    shipments: [
      {id: 'p1', name: 'ANA DEMO', phone: '911111111', status: 'EN PROCESO', cotizItems: [{codigo: 'TPBXS101', desc: 'MALETIN 16', cant: 2}, {codigo: 'TSDLI0458', desc: 'ATORNILLADOR 4V', cant: 1}]},
      {id: 'p2', name: 'LUIS DEMO', status: 'EN PROCESO', cotizItems: [{codigo: 'TPBXS101', desc: 'MALETIN 16', cant: 1}, {codigo: 'TX1', desc: 'EN TIENDA', cant: 1, enTienda: true}]},
      {id: 'p3', name: 'EVA DEMO', status: 'EN PROCESO', cotizItems: [{codigo: 'THT9999', desc: 'RARO', cant: 1}]},
      {id: 'p4', name: 'OTRO', status: 'ENVIADO', cotizItems: [{codigo: 'TPBXS101', cant: 5}]}]};
}

module.exports = async ({bloque, ok}) => {
  bloque('Comparar: qué hay que cotizar');
  {
    const {C} = cargar();
    const n = C.necesarios(datos());
    const caja = n.find((x) => x.codigo === 'TPBXS101');
    ok(n.length === 3 && caja.cant === 3 && caja.refs.length === 2, 'junta el mismo código de varios pedidos EN PROCESO (3 maletines)');
    ok(!n.some((x) => x.codigo === 'TX1'), 'lo que está en tienda o ya se compró no se cotiza');
  }

  bloque('Comparar: leer lo que respondió el proveedor');
  {
    const {C} = cargar();
    const cods = ['TPBXS101', 'TSDLI0458', 'THT9999'];
    const wa = 'Buenas tardes\nTPBXS101 si hay 22.70\nTSDLI0458 agotado\nTHT9999 no tengo\nSaludos';
    const r = C.leerRespuesta(wa, cods);
    ok(r.TPBXS101.hay === true && r.TPBXS101.precio === 22.7, 'WhatsApp: «si hay 22.70»');
    ok(r.TSDLI0458.hay === false && r.THT9999.hay === false, 'WhatsApp: «agotado», «no tengo»');
    const pdf = 'PROFORMA PR02-9558\nCOD DESCRIPCION CANT P.UNIT TOTAL\nTPBX5101 MALETIN PLASTICO 16 3 UND S/ 23.60 70.80\nTSDLI-0458 ATORNILLADOR 4V\n1 UND 34.90';
    const r2 = C.leerRespuesta(pdf, cods);
    ok(r2.TPBXS101.hay === true && r2.TPBXS101.precio === 23.6 && r2.TPBXS101.cant === 3, 'PDF de proforma: encuentra el código aunque venga con 5 por S, y toma el precio unitario (no el total)');
    ok(r2.TSDLI0458.hay === true && r2.TSDLI0458.precio === 34.9, 'el precio puede venir en la línea siguiente; código con guion');
    ok(C.leerRespuesta('TPBXS101 ✅ S/ 1,250.00', cods).TPBXS101.precio === 1250, 'precio con miles');
    ok(C.leerRespuesta('TPBXS101', cods).TPBXS101.hay === null, 'si solo menciona el código, no inventa (queda sin dato)');
    ok(Object.keys(C.leerRespuesta('Hola, mañana te confirmo', cods)).length === 0, 'texto sin códigos: nada');
  }

  bloque('Comparar: guardar, comparar y elegir');
  {
    const {C} = cargar();
    const S = datos();
    const ids = C.guardarRespuesta(S, 'sfr', {TPBXS101: {hay: true, precio: 24.5}, TSDLI0458: {hay: false, precio: ''}, THT9999: {hay: false}}, 'texto', 100);
    C.guardarRespuesta(S, 'fr', {TPBXS101: {hay: true, precio: 22.7}, TSDLI0458: {hay: true, precio: 33.5}}, 'pdf', 200);
    ok(ids.join() === 'p1,p2,p3' && S.suppliers[0].respuesta.n === 3 && S.shipments[0].cotizItems[0].ofertas.sfr.precio === 24.5, 'la respuesta queda en cada producto de cada pedido y en el proveedor');
    ok(!S.shipments[3].cotizItems[0].ofertas, 'no toca pedidos que no están EN PROCESO');
    const c = C.comparar(S);
    const caja = c.items.find((x) => x.codigo === 'TPBXS101');
    ok(caja.mejor.proveedorId === 'fr' && caja.opciones[0].precio === 22.7 && caja.opciones[1].precio === 24.5, 'ordena por precio y marca el más barato con stock');
    const S9 = datos(); C.guardarRespuesta(S9, 'sfr', {TPBXS101: {hay: false}}, 'texto'); C.guardarRespuesta(S9, 'fr', {TPBXS101: {hay: true, precio: ''}}, 'texto');
    ok(C.comparar(S9).items.find((x) => x.codigo === 'TPBXS101').opciones[0].proveedorId === 'fr', 'quien tiene stock va primero aunque el otro no tenga precio');
    ok(c.hay === 2 && c.nadie === 1 && c.sin === 0, 'cuenta: 2 con stock, 1 que nadie tiene');
    ok(c.ahorro === Math.round((24.5 - 22.7) * 3 * 100) / 100, 'calcula cuánto ahorras eligiendo lo más barato');
    const camb = C.elegirMejores(S);
    ok(camb.indexOf('p1') >= 0 && S.shipments[0].cotizItems[0].proveedor === 'fr' && S.shipments[0].cotizItems[0].costo === 22.7 && S.shipments[1].cotizItems[0].proveedor === 'fr', 'elegir: asigna proveedor y costo en todos los pedidos (así entra al Pedido del día)');
    C.elegir(S, C.comparar(S).items.find((x) => x.codigo === 'TPBXS101'), 'sfr');
    ok(S.shipments[0].cotizItems[0].proveedor === 'sfr' && S.shipments[0].cotizItems[0].costo === 24.5, 'puedes cambiar la elección con un toque');
    const w = {document: {getElementById: () => null}};
    vm.runInNewContext(E.leerReal('panel/config/compras.js'), {window: w, Date, setTimeout, clearTimeout});
    const dia = w.Compras.armarDia(S, null);
    ok(dia.grupos.find((g) => g.proveedorId === 'sfr').items.some((i) => i.codigo === 'TPBXS101'), 'lo elegido aparece en el Pedido del día de ese proveedor');
  }

  bloque('Comparar: listos para alistar y lo que nadie tiene');
  {
    const {C, notas} = cargar();
    const S = datos();
    C.guardarRespuesta(S, 'fr', {TPBXS101: {hay: true, precio: 22.7}, TSDLI0458: {hay: true, precio: 33.5}, THT9999: {hay: false}}, 'pdf');
    ok(C.listos(S).map((s) => s.id).join() === 'p1,p2', 'pedidos con todo confirmado (en tienda o con stock)');
    const f = C.faltantes(S);
    ok(f.length === 1 && f[0].pid === 'p3' && f[0].codigo === 'THT9999', 'lo que ningún proveedor tiene');
    C.pasarAPorAlistar(S.shipments[0]);
    ok(S.shipments[0].status === 'POR ALISTAR' && notas.some((n) => n[0] === 'p1' && n[1] === 'estado'), 'pasa a POR ALISTAR y queda en el historial');
    const S2 = datos(); const deshacer = C.pasarAPorAlistar(S2.shipments[1]); deshacer();
    ok(S2.shipments[1].status === 'EN PROCESO', 'con Deshacer vuelve como estaba');
    ok(!C.decidir(S, f[0], 'otro', '') && !C.decidir(S, f[0], 'esperar', 'mañana') && !C.decidir(S, f[0], 'xx'), '⚠️ decisiones incompletas no hacen nada');
    C.decidir(S, f[0], 'esperar', '2026-12-30');
    ok(S.shipments[2].cotizItems[0].espera === '2026-12-30' && notas.some((n) => /esperar hasta 2026-12-30/.test(n[2])), 'esperar: guarda la fecha');
    C.decidir(S, f[0], 'otro', 'sfr');
    ok(S.shipments[2].cotizItems[0].proveedor === 'sfr' && !S.shipments[2].cotizItems[0].espera, 'otro proveedor: se asigna para el Pedido del día');
    C.decidir(S, f[0], 'reemplazo', {codigo: 'tht8888', desc: 'PARECIDO', costo: 10, proveedor: 'fr'});
    const r = S.shipments[2].cotizItems[0];
    ok(r.codigo === 'THT8888' && r.costo === 10 && !r.ofertas && r.decision.de === 'THT9999', 'reemplazo: cambia el producto y limpia las respuestas viejas');
    const S3 = datos(); C.guardarRespuesta(S3, 'fr', {THT9999: {hay: false}}, 'texto');
    const f3 = C.faltantes(S3)[0];
    C.decidir(S3, f3, 'quitar');
    ok(S3.shipments[2].cotizItems[0].quitado && C.necesarios(S3).every((x) => x.codigo !== 'THT9999'), 'quitar: sale de lo que hay que cotizar');
    ok(/no tiene stock/.test(C.mensajeCliente(S3.shipments[2], 'THT9999', 'RARO')) && /producto similar/.test(C.mensajeCliente(S3.shipments[2], 'THT9999', 'RARO')), 'mensaje al cliente: ofrece similar o devolución');
    const al = {document: {getElementById: () => null}};
    vm.runInNewContext(E.leerReal('panel/pedidos/alistar.js'), {window: al, Date, setTimeout, clearTimeout});
    ok(al.Alistar.items(S3.shipments[2]).length === 0, 'lo quitado no aparece al alistar');
  }

  bloque('Comparar: mensajes y pantalla');
  {
    const {C} = cargar();
    const S = datos();
    const m = C.mensajeConsulta(S.suppliers[0], C.necesarios(S), 'TIENDA DEMO');
    ok(/¿tienes stock y precio/.test(m) && /TPBXS101 MALETIN 16 x3/.test(m) && /TIENDA DEMO/.test(m), 'pedir cotización: lista de códigos con cantidades');
    const h = C.respHtml(S);
    ok(/data-pdf="sfr"/.test(h) && /data-foto="sfr"/.test(h) && /data-consulta="fr"/.test(h) && !/data-pdf="tienda"/.test(h), 'cada proveedor: pedir cotización, PDF, foto, link o texto (la tienda no)');
    const S2 = datos(); S2.shipments[0].name = '<img src=x onerror=alert(1)>';
    C.guardarRespuesta(S2, 'fr', {TPBXS101: {hay: true, precio: 1}}, 'texto');
    ok(!/<img/.test(C.compHtml(S2)) && !/<img/.test(C.decHtml(S2)), '⚠️ escapa los textos de los clientes');
    const lista = E.leerReal('panel/pantalla/lista.js');
    ok(/function suppResumen\(S\)/.test(lista) && /_abrirComparar\('resp','\$\{escH\(sup\.id\)\}'\)/.test(lista) && !/Aún hay pendientes/.test(lista) && !/moveAllToPorAlistar/.test(lista), 'tarjetas con datos reales; se fue la lista vieja');
    const sh = E.leerReal('panel/shalom/shalom.js');
    ok(/if \(modo === 'documento'\) d\.modo = 'documento';/.test(sh) && /DOCUMENT_TEXT_DETECTION/.test(E.leer('functions/visionEtiqueta.js')) && /texto: rv\.texto\.slice\(0, docV \? 4000 : 300\)/.test(E.leer('functions/index.js')), 'foto: Vision en modo documento (mismo tope diario)');
  }

  bloque('Proveedores: resumen de la sección');
  {
    const w = {};
    const src = E.trozo('panel/pantalla/lista.js', 'function suppResumen(S){', 'function _abrirComparar(');
    // eslint-disable-next-line no-new-func
    const f = new Function(src + ';return suppResumen;')();
    const {C} = cargar();
    const S = datos();
    C.guardarRespuesta(S, 'fr', {TPBXS101: {hay: true, precio: 22.7}, THT9999: {hay: false}}, 'pdf');
    S.shipments[0].cotizItems[0].proveedor = 'fr'; S.shipments[0].cotizItems[0].costo = 22.7;
    S.shipments.push({id: 'p5', status: 'POR ALISTAR', cotizItems: [{codigo: 'Z1', compra: {prov: 'sfr', fecha: '2026-12-26'}}]});
    const R = f(S);
    ok(R.por.fr.pedir === 1 && R.por.fr.total === 45.4 && R.por.sfr.llegar === 1, 'por proveedor: por pedir (con total) y por llegar');
    ok(R.listos === 1 && R.nadie === 1 && R.sinResp === 1 && R.listos === C.listos(S).length, 'aviso: listos, nadie lo tiene, sin respuesta (igual que el comparador)');
    void w;
  }
};
