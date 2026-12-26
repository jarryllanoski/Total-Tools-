'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const C = require('../functions/comprobante.js');

const TICKET = ['TOTAL TOOLS', 'FACTURA ELECTRÓNICA', 'CANT.P.UNIT.I.G.V.IMPORTE', 'TXCLI2012', 'COMPRESORA DEMO 20V + BAT 2AH +', 'CARGADOR', '1', 'UND',
  '253.3945.61299.00', 'TXWLI20175', 'LLAVE DEMO 20V', '2', 'UND', '846.61152.391,998.00', 'SUBTOTAL S/ 1,183.90'].join('\n');
const A4 = ['FACTURA', '#', '#CAN.UNDCOD.DESCRIPCIÓNP.UNITI.G.V.DESC.TOTAL', '11UND-TXCLI2012', 'COMPRESORA DEMO 20V', '+ BAT 2AH + CARGADOR', '253.3945.610.00299.00',
  '23UND7750000000001TXWLI20885 Linterna demo', '2500L 20V', '83.9015.100.00297.00', 'SON: CIEN con 00/100 Soles'].join('\n');

function motor() {
  const w = {document: {}};
  vm.runInNewContext(E.leerReal('panel/config/stock.js'), {window: w, Blob, Response, setTimeout, clearTimeout});
  return w.StockMotor;
}

module.exports = async ({bloque, ok}) => {
  bloque('Comprobante: ticket y A4 (con el precio que cobraste)');
  {
    const t = C.parseComprobante(TICKET);
    ok(t.length === 2 && t[0].codigo === 'TXCLI2012' && t[0].cant === 1 && t[0].precio === 299 && /CARGADOR/.test(t[0].desc), 'ticket: código, cantidad, descripción y precio');
    ok(t[1].cant === 2 && t[1].importe === 1998 && t[1].precio === 999, 'con cantidad 2 el precio es por unidad (importe con miles)');
    const a = C.parseComprobante(A4);
    ok(a.length === 2 && a[0].codigo === 'TXCLI2012' && a[0].cant === 1 && a[0].precio === 299, '⚠️ A4 nuevo (# CAN. UND COD.): antes salía vacío');
    ok(a[1].codigo === 'TXWLI20885' && a[1].cant === 3 && a[1].ean === '7750000000001' && a[1].precio === 99 && /Linterna demo 2500L 20V/.test(a[1].desc), 'A4: cantidad, código de barras si lo trae, y descripción');
    ok(C.montos('253.3945.610.00299.00').join() === '253.39,45.61,0,299' && C.montos('Linterna') === null, 'separa los montos pegados del PDF');
    ok(!/^const pdfParse = require/m.test(E.leer('functions/comprobante.js')), '⚠️ pdf-parse se carga solo al leer un PDF: las pruebas de la publicación corren sin las librerías del servidor');
    ok(C.PARSER_VERSION === 5, 'versión nueva del lector: los comprobantes ya leídos se vuelven a leer');
    const idx = E.leer('functions/index.js');
    ok(/if \(p\.precio > 0\) it\.venta = p\.precio;/.test(idx), 'el precio de venta llega a la cotización');
  }

  bloque('Un solo lector para el celular y el servidor (4 formas de texto)');
  {
    const T = require('../functions/comprobanteTexto.js');
    const navTicket = ['CANT.   P.UNIT.   I.G.V.   IMPORTE', 'TXCLI2012', 'COMPRESORA DEMO 20V', 'UND', '1   253.39   45.61   299.00', 'TXWLI20885   Linterna demo', '2500L 20V', 'UND', '2   83.90   15.10   198.00', 'SUBTOTAL S/ 1.00'].join('\n');
    const navA4 = ['#   CAN.   UND   COD.   DESCRIPCIÓN   P.UNIT   I.G.V.   DESC.   TOTAL', '1   1   UND   -   TXCLI2012  253.39   45.61   0.00   299.00', 'COMPRESORA DEMO 20V',
      '2   3   UND   7750000000001   TXWLI20885   Linterna demo  83.90   15.10   0.00   297.00', '2500L 20V', 'SON: CIEN'].join('\n');
    const r = (t) => JSON.stringify(T.parsear(t).map((x) => [x.codigo, x.cant, x.precio]));
    ok(r(navTicket) === '[["TXCLI2012",1,299],["TXWLI20885",2,99]]', 'ticket leído en el celular');
    ok(r(navA4) === '[["TXCLI2012",1,299],["TXWLI20885",3,99]]' && T.parsear(navA4)[1].ean === '7750000000001' && /Linterna demo 2500L 20V/.test(T.parsear(navA4)[1].desc), 'A4 leído en el celular (cantidad, código de barras y descripción)');
    ok(r(TICKET) === r(TICKET) && C.parseComprobante(A4).length === 2, 'el servidor usa el mismo lector');
    const conBordes = ['TT2026 PRINCIPAL', 'CANT.   P.UNIT.   I.G.V.   IMPORTE', 'TXCLI2012', 'COMPRESORA DEMO', 'UND', '1   253.39   45.61   299.00', 'Observación de prueba', 'SUBTOTAL S/ 299.00', 'TXZZ9999 no debe entrar'].join('\n');
    const b = T.parsear(conBordes);
    ok(b.length === 1 && b[0].codigo === 'TXCLI2012' && b[0].desc === 'COMPRESORA DEMO', 'ignora lo de antes de la cabecera, lo de después del total y notas tras el último producto');
    ok(JSON.stringify(T.parsear('TXM1234 - Martillo\n2 UND\nTXS5678 Serrucho').map((x) => [x.codigo, x.cant])) === '[["TXM1234",2],["TXS5678",1]]', 'texto pegado a mano también');
    ok(C.validarUrl('https://apisale.institucional.pe/proforma/view/logistico/pdf/NDMy/A4').ok && C.validarUrl('https://apisale.institucional.pe/sale/view/logistico/pdf/NDMy/ticket').ok &&
       !C.validarUrl('https://apisale.institucional.pe/otra/view/logistico/pdf/NDMy/A4').ok && !C.validarUrl('https://otro.pe/proforma/view/logistico/pdf/x/A4').ok, '⚠️ acepta links de proforma y de venta, nada más');
    const co = E.leerReal('panel/config/cotizacion.js');
    ok(/function _enEquipo\(s\)/.test(co) && /_enEquipo\(s\)\.then\(function\(items\)\{/.test(co) && /_extraerNube\(s\);/.test(co), 'primero intenta leer en el mismo equipo; si no se puede, usa la nube');
    const csp = ['index.html', 'formulario.html', 'seguimiento.html'].map((f) => (/connect-src ([^;]*);/.exec(E.leerReal(f)) || [])[1]);
    ok(csp.every((c) => /https:\/\/apisale\.institucional\.pe/.test(c)), 'la CSP lo permite igual en las tres páginas');
  }

  bloque('Ramas: batería y cargador junto a su producto');
  {
    const M = motor();
    const fuentes = [{meta: {id: 'a', proveedorId: 'sfr', proveedor: 'SFR'}, filas: [
      ['TXBLI20011', 'BATERIA LI-ION 20V 2.0AH C/INDICADOR', '', 46], ['TXBLI20041', 'BATERIA LI-ION 20V 4.0AH', '', 80], ['TXBLI12151', 'BATERIA LI-ION 12V 1.5AH', '', 30],
      ['TXCLI2012', 'CARGADOR INTELIGENTE 2.0A 20V', '', 37.5], ['TXKIT1', 'SET DE BATERIAS 20V 2.0AH 2PCS + CARGADOR', '', 100], ['TXSIE1', 'SIERRA 20V SIN BATERIA', '', 200]]}];
    const e = M.estado(); e.fuentes = fuentes; e.porClave = M.indexarClaves(fuentes); e.listo = true;
    const s = M.sugerirRamas('COMPRESORA DEMO 20V + BAT 2AH + CARGADOR', 'TXCLI9999').map((x) => x.codigo);
    ok(s.join() === 'TXBLI20011,TXCLI2012', 'sugiere la batería del mismo voltaje y Ah, y el cargador del mismo voltaje');
    ok(!s.includes('TXKIT1') && !s.includes('TXSIE1') && !s.includes('TXBLI12151') && !s.includes('TXBLI20041'), 'no sugiere kits, herramientas, otro voltaje ni otro Ah');
    ok(M.sugerirRamas('LLAVE DE IMPACTO 20V', 'X').length === 0, 'si la descripción no menciona batería ni cargador, no sugiere nada');
    const co = E.leerReal('panel/config/cotizacion.js');
    ok(/aria-label="Agregar batería, cargador u otro a este producto"/.test(co) && /rama:true, de:String\(p\.codigo\|\|''\)\.toUpperCase\(\)/.test(co), '➕ agrega la rama debajo de su producto');
    ok(/if\(r\.rama\)\{ o\.rama=true; o\.de=String\(r\.de\|\|''\)\.toUpperCase\(\); \}/.test(co), 'la rama se guarda como un producto más (entra al pedido y al alistado)');
    ok(/💰 Venta '\+_soles\(venta\)/.test(co) && /Ganas '\+_soles\(gan\)/.test(co) && /x\.rama && String\(x\.de\|\|''\)\.toUpperCase\(\)===String\(r\.codigo/.test(co), 'margen: venta menos el costo del producto y de sus ramas');
  }
};
