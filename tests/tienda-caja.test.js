'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const TP = require('../functions/tiendaPagos.js');

function cargar(ruta, nombre) {
  const w = {document: {getElementById: () => null}, localStorage: {getItem: () => ''}};
  vm.runInNewContext(E.leerReal(ruta), {window: w, Date, setTimeout, clearTimeout, URL, encodeURIComponent});
  return w[nombre];
}

module.exports = async ({bloque, ok}) => {
  const T = cargar('cliente/tienda.js', 'Tienda');
  const C = cargar('panel/config/catalogo.js', 'Catalogo');
  const bueno = {y: '987 654 321', pl: '912-345-678', ti: 'Tienda Demo SAC', ce: true, b: [{n: 'BCP', c: '191-0000000-0-00', i: '00219100000000000000'}]};
  const malos = [
    {y: '12345', pl: '812345678', b: [{n: '', c: '1234567'}, {n: 'X', c: '12'}], ti: ''},
    {y: '<script>', ti: '"><img src=x onerror=alert(1)>', b: [{n: 'BCP<b>', c: '191-0000000-0-00', i: '123'}]},
    {y: '9876543210', b: 'BCP', ce: 0},
    null, 'texto', [], {b: [{n: 'A', c: '1234567'}, {n: 'B', c: '1234567'}, {n: 'C', c: '1234567'}, {n: 'D', c: '1234567'}]},
    {ti: 'a'.repeat(200) + '\u0007', y: '987654321'},
    {ti: '\u0007Demo', b: [{n: 'BBVA', c: '0011-0000-0000000000', i: '001100000000'}]},
    {ce: true},
  ];

  bloque('Caja: medios de pago limpios en el servidor, el panel y la tienda');
  {
    const s = TP.limpiar(bueno);
    ok(s.y === '987654321' && s.pl === '912345678' && s.ti === 'Tienda Demo SAC' && s.ce === 1 && s.b.length === 1 && s.b[0].i.length === 20, 'datos buenos: celulares solo con dígitos, banco con cuenta y CCI, titular y contra entrega');
    ok(TP.limpiar(malos[0]) === null, 'celular que no empieza en 9 o no tiene 9 dígitos, banco sin nombre o con cuenta corta: no se publica');
    const x = TP.limpiar(malos[1]);
    ok(x && !x.y && !/[<>"']/.test(x.ti) && x.b[0].n === 'BCPb' && x.b[0].i === '', '⚠️ textos sin < > comillas; CCI que no tiene 20 dígitos se descarta');
    ok(TP.limpiar(malos[2]) === null && TP.limpiar(null) === null && TP.limpiar('texto') === null && TP.limpiar([]) === null, 'formas raras: nada');
    ok(TP.limpiar(malos[6]).b.length === 3, 'máximo 3 bancos');
    ok(TP.limpiar(malos[7]).ti.length === 60 && TP.limpiar(malos[8]).ti === 'Demo', 'titular de máximo 60 letras y sin caracteres de control');
    ok(TP.limpiar(malos[8]).b[0].i === '' && TP.limpiar(malos[8]).b[0].c === '0011-0000-0000000000', 'un CCI de 12 dígitos no se publica (debe tener 20)');
    ok(T.pagaAntes(TP.limpiar(bueno)) && !T.pagaAntes(TP.limpiar(malos[9])) && !T.pagaAntes(null), 'solo contra entrega: no se ofrece «Ya pagué»');
    const iguales = [bueno].concat(malos).every((m) => JSON.stringify(TP.limpiar(m)) === JSON.stringify(T.pagosLimpios(m)));
    ok(iguales, 'la tienda limpia igual que el servidor (por si lee el archivo directo)');
    const conPanel = [bueno, malos[0], malos[2], malos[6], malos[9]]
        .every((m) => { const j = C.publicable([{c: 'DEMO1', n: 'Demo', cat: 'otros', st: 1}], {}, {slug: 'total', pagos: m}); return JSON.stringify(j.pg || null) === JSON.stringify(TP.limpiar(m)); });
    ok(conPanel, 'el panel publica lo mismo que el servidor acepta');
    ok(!('pg' in C.publicable([{c: 'DEMO1', n: 'Demo', cat: 'otros', st: 1}], {}, {slug: 'total'})), 'sin medios de pago, el catálogo no lleva nada');
  }

  bloque('Caja: mensaje de «Ya pagué» y botones');
  {
    const car = [{c: 'DEMO1', n: 2}];
    const prods = [{c: 'DEMO1', n: 'Taladro demo', p: 100}];
    const m = T.mensajePague(car, prods, 'Demo');
    ok(/Ya hice el pago\. Te envío la captura del comprobante en este chat\.$/.test(m) && /\*DEMO1\*/.test(m) && /S\/ 200\.00/.test(m) && !/¿Me confirman/.test(m), '«Ya pagué» manda el pedido con total y avisa que sigue la captura');
    const t = E.leerReal('cliente/tienda.js');
    ok(/pagaAntes\(pg\) \? '<button type="button" class="td-pildora" data-pague>Ya pagué: enviar comprobante<\/button><button type="button" class="td-pildora td-sec" data-pedir>Concretar por WhatsApp<\/button>' : '<button type="button" class="td-pildora" data-pedir>Pedir por WhatsApp<\/button>'/.test(t), 'con Yape, Plin o banco: «Ya pagué» y «Concretar por WhatsApp»; sin ellos, «Pedir por WhatsApp» como antes');
    ok(/data-copiar-pago="' \+ esc\(v\) \+ '" aria-label="Copiar ' \+ esc\(etq\) \+ '" title="Copiar"/.test(t) && /global\.navigator\.clipboard\.writeText\(cv\)/.test(t), 'cada dato con botón Copiar accesible');
    ok(/Revisa que el nombre coincida antes de pagar/.test(t), 'el titular aparece para que el cliente compare antes de pagar');
  }

  bloque('Caja 3D: cajero, escáner y total');
  {
    const mu = E.leerReal('cliente/tienda-3d-mundo.js');
    const t3 = E.leerReal('cliente/tienda-3d.js');
    ok(/function cajero\(grupo, c, h\)/.test(mu) && /h\.personaje\(h\.P\(\)\.lookDe\('electricista'\)\)/.test(mu) && /luz\.visible = false; grupo\.add\(luz\);/.test(mu), 'detrás del mostrador hay un cajero, una computadora y un escáner con luz');
    ok(/global\.navigator\.vibrate\(25\)/.test(mu) && /setTimeout\(paso, h\.reducido \? 0 : 420\);/.test(mu) && /h\.luz\(\);/.test(mu) && !/AudioContext|new Audio/.test(mu), 'escanea producto por producto con luz y vibración corta, sin sonido; con movimiento reducido, al instante');
    ok(/Tu carrito está vacío\. Agrega productos desde los estantes y vuelve aquí\./.test(mu) && /data-caja-pagar hidden>Ver cómo pagar<\/button>/.test(mu), 'carrito vacío lo dice; al final muestra el total y «Ver cómo pagar»');
    ok(/h\.esc\(x\.n\)/.test(mu) && /h\.esc\(x\.c\)/.test(mu) && /h\.esc\(h\.total\)/.test(mu), '⚠️ nombres y códigos escapados');
    ok(/irA\(c\.x \+ 1, c\.y \+ 1, function\(\)\{ mirarHacia\(\{x: c\.x \+ 1, y: c\.y - 1\}\); cobrar\(\); \}\);/.test(t3), 'tocar la caja te lleva al mostrador y empieza a cobrar');
    ok(!/mat\('g12'\)\); tapa/.test(t3) && /etiqueta\('CAJA', \{fondo: token\('t9'\)/.test(t3), 'mostrador claro con letrero teal');
  }

  bloque('Caja: el panel guarda los medios de pago');
  {
    const p = E.leerReal('panel/config/catalogo.js');
    ok(/if\(_el\('ctPgY'\)\) m\.pagos = leerPagos\(\);/.test(p) && /pagos: m\.pagos \|\| \{\}, publicado: m\.ts/.test(p), 'se guardan al publicar');
    ok(/mal\(k\.i, String\(k\.i \|\| ''\)\.replace\(\/\\D\/g, ''\)\.length === 20\)/.test(p), 'avisa si el CCI no tiene 20 dígitos');
    ok(/<summary>💳 Medios de pago en la caja<\/summary>/.test(p) && /Revisa este dato: no se publicará así\./.test(p), 'sección propia; avisa si un dato no pasa la revisión');
    const ix = E.leerReal('functions/index.js');
    ok(/const pg = tiendaPagos\.limpiar\(j\.pg\);\n      if \(pg\) j\.pg = pg;\n      else delete j\.pg;/.test(ix), 'el servidor vuelve a limpiar antes de servir el catálogo');
  }
};
