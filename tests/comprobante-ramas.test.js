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
    ok(C.PARSER_VERSION === 4, 'versión nueva del lector: los comprobantes ya leídos se vuelven a leer');
    const idx = E.leer('functions/index.js');
    ok(/if \(p\.precio > 0\) it\.venta = p\.precio;/.test(idx), 'el precio de venta llega a la cotización');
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
