'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function motor(extra) {
  const w = Object.assign({document: {createElement: () => ({}), head: {appendChild() {}}, getElementById: () => null}}, extra || {});
  vm.runInNewContext(E.leerReal('panel/config/stock.js'), {window: w, Blob, Response, setTimeout, clearTimeout});
  return {M: w.StockMotor, U: w.StockUI, w};
}

module.exports = async ({bloque, ok}) => {
  const {M} = motor();

  bloque('Stock: qué archivos se aceptan');
  {
    ok(M.tipoArchivo('lista.xlsx') === 'tabla' && M.tipoArchivo('A.CSV') === 'tabla' && M.tipoArchivo('cat.pdf') === 'pdf' && M.tipoArchivo('x.docx') === '', 'Excel, CSV y PDF');
    ok(M.validarArchivo({name: 'a.xlsx', size: 10}) === '' && /200 MB/.test(M.validarArchivo({name: 'a.pdf', size: 201 * 1024 * 1024})) &&
       /vacío/.test(M.validarArchivo({name: 'a.csv', size: 0})) && /Solo Excel/.test(M.validarArchivo({name: 'a.exe', size: 5})) && /Elige/.test(M.validarArchivo(null)),
       'hasta 200 MB; ni vacíos ni otros tipos');
  }

  bloque('Stock: entiende tablas de distintos proveedores');
  {
    const aoa = [['LISTA DE PRECIOS DICIEMBRE'], [], ['Código', 'Descripción del producto', 'Stock', 'P. Venta'],
      ['TGLI2003', 'Guadaña li-ion 20V', '12', 'S/ 189,90'], ['', '', '', ''], ['TAP-55', 'Taladro percutor 550W', 0, 99.5], [null, 'Sin código', '', '']];
    const d = M.detectarColumnas(aoa);
    ok(d.fila === 2 && d.cols.c === 0 && d.cols.d === 1 && d.cols.s === 2 && d.cols.p === 3, 'encuentra la fila de títulos aunque no sea la primera');
    const f = M.filasDeTabla(aoa);
    ok(f.length === 3 && f[0].join('|') === 'TGLI2003|Guadaña li-ion 20V|12|189.9' && f[1][3] === 99.5 && f[2][0] === '' && f[2][1] === 'Sin código', 'código, descripción, stock y precio; salta filas vacías');
    const banner = [['Lista con descripción de todos los productos de la tienda', 'Stock y precio actualizados al 31 de diciembre'], ['Código', 'Producto'], ['Z9', 'Zapato']];
    ok(M.detectarColumnas(banner).fila === 1, 'un título largo arriba no se confunde con la fila de columnas');
    const otro = [['ITEM', 'NOMBRE', 'PRECIO'], ['A1', 'Alicate', '1.250,50']];
    ok(M.filasDeTabla(otro)[0].join('|') === 'A1|Alicate||1250.5', 'otros nombres de columnas y precio con miles');
    ok(M.filasDeTabla([['X1', 'Martillo'], ['X2', 'Serrucho']]).length === 2, 'sin títulos: primera columna código, segunda descripción');
    const {M: M3} = motor({TextDecoder});
    ok(M3.textoCsv(Buffer.from('\uFEFFCódigo,Descripción', 'utf8')) === 'Código,Descripción', 'CSV en UTF-8 (con o sin BOM) conserva tildes');
    ok(M3.textoCsv(Buffer.from([0x43, 0xF3, 0x64])) === 'Cód', 'CSV de Excel en Windows (Latin-1) también');
    ok(M.num('S/ 1,234.50') === 1234.5 && M.num('12,5') === 12.5 && M.num('1,000') === 1000 && M.num('abc') === '' && M.num(7) === 7, 'números en formatos de Perú y otros');
    const largo = M.filasDeTabla([['Código', 'Descripción'], ['C'.repeat(90), 'D'.repeat(400) + '\u0007']]);
    ok(largo[0][0].length === 60 && largo[0][1].length === 200 && largo[0][1].indexOf('\u0007') < 0, 'textos recortados y sin caracteres de control');
  }

  bloque('Stock: entiende listas en PDF');
  {
    ok(M.filaDeLinea('TGLI2003 Guadaña li-ion 20V 12 189.90').join('|') === 'TGLI2003|Guadaña li-ion 20V|12|189.9', 'código, descripción, stock y precio de una línea');
    ok(M.filaDeLinea('Amoladora angular 4 1/2 S/129.00').join('|') === '|Amoladora angular 4 1/2||129', 'sin código: la descripción y el precio');
    ok(M.filaDeLinea('ab') === null && M.filaDeLinea('') === null, 'líneas vacías no cuentan');
    ok(M.filaDeLinea('2026 Catálogo')[0] === '', 'un número solo no es código');
    const lineas = M.lineasDePagina([{str: 'Guadaña', transform: [1, 0, 0, 1, 50, 700]}, {str: 'TGLI2003', transform: [1, 0, 0, 1, 10, 701]},
      {str: 'Taladro', transform: [1, 0, 0, 1, 10, 600]}, {str: ' ', transform: [1, 0, 0, 1, 10, 500]}]);
    ok(lineas.join('/') === 'TGLI2003 Guadaña/Taladro', 'arma las líneas por altura y de izquierda a derecha');
    ok(M.filasDeLineas(['TGLI2003 Guadaña', 'x', 'TAP-55 Taladro']).length === 2, 'convierte las líneas en productos');
  }

  bloque('Stock: búsqueda rápida y tolerante');
  {
    const fuentes = [{meta: {proveedor: 'TOTAL'}, filas: [['TGLI2003', 'Guadaña li-ion 20V', 12, 189.9], ['TAP-55', 'Taladro percutor 550W', 0, 99.5]]},
      {meta: {proveedor: 'REDBO'}, filas: [['RB-1', 'Taladro inalámbrico 20V', 5, 150]]}];
    let r = M.buscarSimple(fuentes, 'taladro 20v');
    ok(r.length === 1 && r[0].f[0] === 'RB-1' && r[0].fuente.meta.proveedor === 'REDBO', 'varias palabras: todas deben estar, en todos los proveedores');
    ok(M.buscarSimple(fuentes, 'GUADANA')[0].f[0] === 'TGLI2003', 'sin importar tildes ni mayúsculas');
    ok(M.buscarSimple(fuentes, 'tgli')[0].f[0] === 'TGLI2003', 'por parte del código');
    ok(M.buscarSimple(fuentes, '').length === 0 && M.buscarSimple(fuentes, 'zzz').length === 0, 'vacío o sin coincidencias: nada');
    ok(M.norm('  Guadaña  LI-ION ') === 'guadana li-ion', 'normaliza (la ñ cuenta como n, como se escribe rápido)');
    ok(/https:\/\/cdn\.jsdelivr\.net\/npm\/minisearch@7\.1\.2\/dist\/umd\/index\.js/.test(M.MS_URL), 'MiniSearch con versión fija (búsqueda con errores de tipeo)');
  }

  bloque('Stock: subir, guardar y leer');
  {
    const subidas = [];
    const metas = [];
    const xhr = function () {
      this.upload = {};
      this.open = (m, u) => { this.u = u; };
      this.setRequestHeader = (k, v) => { this['h_' + k] = v; };
      this.send = (b) => { subidas.push({u: this.u, auth: this.h_Authorization, tipo: this['h_Content-Type'], b}); this.status = 200; this.upload.onprogress && this.upload.onprogress({lengthComputable: true, loaded: 1, total: 1}); this.onload(); };
    };
    const XLSX = {read: () => ({SheetNames: ['Hoja1'], Sheets: {Hoja1: 1}}), utils: {sheet_to_json: () => [['Código', 'Descripción', 'Stock'], ['A1', 'Alicate', 3]]}};
    const {M: M2} = motor({XMLHttpRequest: xhr, _authToken: async () => 'tok', cargarXLSX: async () => XLSX,
      _fbStockGuardar: async (id, m) => metas.push([id, m]), indexedDB: undefined});
    const pasos = [];
    const archivo = {name: 'lista total.xlsx', size: 1234, type: 'application/vnd.openxmlformats', arrayBuffer: async () => new ArrayBuffer(4)};
    const r = await M2.agregar(archivo, {id: 'sup_1', name: 'TOTAL'}, (t) => pasos.push(t));
    ok(r.filas.length === 1 && r.meta.filas === 1 && r.meta.proveedorId === 'sup_1' && r.meta.proveedor === 'TOTAL', 'lee el Excel y arma el resumen');
    ok(subidas.length === 2 && /stock%2Fst_[a-z0-9]+%2Foriginal\.xlsx\?uploadType=media/.test(subidas[0].u) && subidas[0].auth === 'Bearer tok', 'sube el original a stock/ con tu sesión');
    ok(/indice\.json/.test(subidas[1].u), 'y el índice de búsqueda');
    ok(metas.length === 1 && metas[0][1].subido > 0 && metas[0][1].original === 'stock/' + metas[0][0] + '/original.xlsx', 'guarda la ficha del archivo');
    ok(pasos.some((t) => /Subiendo archivo… 100%/.test(t)), 'muestra el avance');
    await M2.agregar({name: 'x.exe', size: 1}, null).then(() => ok(false, 'no debía'), (e) => ok(/Solo Excel/.test(e.message), 'un archivo raro no se sube'));
    const vacio = motor({XMLHttpRequest: xhr, _authToken: async () => 'tok', cargarXLSX: async () => ({read: () => ({SheetNames: ['H'], Sheets: {H: 1}}), utils: {sheet_to_json: () => [['Código', 'Descripción']]}})});
    await vacio.M.agregar(archivo, null).then(() => ok(false, 'no debía'), (e) => ok(/No se encontraron productos/.test(e.message), 'sin productos no sube nada'));
    const c = await M.comprimir(JSON.stringify({v: 1, filas: [['A', 'B', '', '']]}));
    const txt = await M.descomprimir(new Response(c.blob), c.gz);
    ok(JSON.parse(txt).filas[0][0] === 'A', 'el índice se comprime y se lee igual');
  }

  bloque('Stock: pedir al proveedor desde un resultado');
  {
    const S = {suppliers: [{id: 'sup_1', name: 'TOTAL', items: []}]};
    const guardados = [];
    const {U} = motor({S, save: (k) => guardados.push(k), render() {}, toast() {}});
    const h = U.resultadoHtml({f: ['TGLI<2003>', 'Guadaña', 12, 189.9], fuente: {meta: {proveedorId: 'sup_1', proveedor: 'TOTAL', nombre: 'lista.xlsx'}}}, 0);
    ok(/TGLI&lt;2003&gt;/.test(h) && /Stock 12/.test(h) && /S\/ 189\.90/.test(h) && /aria-label="Agregar al pedido de TOTAL"/.test(h), 'muestra código, stock, precio y proveedor (escapados)');
    ok(!/stk-pedir/.test(U.resultadoHtml({f: ['A', 'B', '', ''], fuente: {meta: {proveedorId: 'otro', proveedor: 'X', nombre: 'y'}}}, 0)), 'sin proveedor en tu lista, no se puede pedir');
    ok(U.proveedores().map((p) => p.id).join() === 'sup_1', 'lista tus proveedores');
  }

  bloque('Stock: seguridad y publicación');
  {
    const reglas = E.leerReal('storage.rules');
    ok(/match \/stock\/\{fuente\}\/\{fileName\} \{\s*allow read:\s+if esAdmin\(\);\s*allow create, update: if esAdmin\(\) && request\.resource\.size < 200 \* 1024 \* 1024;\s*allow delete: if esAdmin\(\);/.test(reglas),
       '⚠️ los archivos de stock son privados: solo administradores, hasta 200 MB');
    ok(/"storage": \{\s*"rules": "storage\.rules"/.test(E.leerReal('firebase.json')), 'las reglas se publican con Firebase');
    const nube = E.leerReal('panel/datos/nube.js');
    ok(/window\._fbStockListar = async \(\) => fsList\(`\$\{RAIZ\}\/stock\/fuentes`\);/.test(nube), 'las fichas viven en panel/stock (solo administradores)');
    const sh = E.leerReal('panel/shalom/shalom.js');
    ok(/'stock': 1\}/.test(sh) && /'stock': 'config'\}/.test(sh), 'se carga solo al abrir el stock');
    ok(/aria-label="Stock de proveedores" title="Stock de proveedores">📦<\/button>/.test(E.leerReal('index.html')) &&
       /aria-label="Buscar en el stock de proveedores"/.test(E.leerReal('panel/pantalla/lista.js')), 'se abre desde Recursos y desde EN PROCESO');
  }
};
