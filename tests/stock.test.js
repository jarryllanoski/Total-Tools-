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
    ok(f.length === 3 && f[0].slice(0, 4).join('|') === 'TGLI2003|Guadaña li-ion 20V|12|189.9' && f[1][3] === 99.5 && f[2][0] === '' && f[2][1] === 'Sin código', 'código, descripción, stock y precio; salta filas vacías');
    const banner = [['Lista con descripción de todos los productos de la tienda', 'Stock y precio actualizados al 31 de diciembre'], ['Código', 'Producto'], ['Z9', 'Zapato']];
    ok(M.detectarColumnas(banner).fila === 1, 'un título largo arriba no se confunde con la fila de columnas');
    const otro = [['ITEM', 'NOMBRE', 'PRECIO'], ['A1', 'Alicate', '1.250,50']];
    ok(M.filasDeTabla(otro)[0].slice(0, 4).join('|') === 'A1|Alicate||1250.5', 'otros nombres de columnas y precio con miles');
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
    const fu = (id, nom) => ({meta: {id: 'f' + id, proveedorId: id, proveedor: nom, nombre: 'lista.pdf'}});
    const g = {codigo: 'TGLI<2003>', desc: 'Guadaña', ofertas: [{fuente: fu('sup_1', 'TOTAL'), f: ['TGLI<2003>', 'Guadaña', '', 33.5], costo: 33.5}, {fuente: fu('otro', 'SFR'), f: ['TGLI2003', 'Guadaña', '', 36.33], costo: 36.33}]};
    const h = U.grupoHtml(g, 0);
    ok(/TGLI&lt;2003&gt;/.test(h) && /S\/ 33\.50/.test(h) && /S\/ 36\.33/.test(h) && /2 proveedores lo tienen/.test(h), 'muestra el producto con el precio de cada proveedor (escapado)');
    ok(/más barato · ahorras S\/ 2\.83/.test(h) && h.indexOf('TOTAL') < h.indexOf('SFR'), 'el más barato primero, con cuánto ahorras');
    ok((h.match(/stk-pedir/g) || []).length === 1 && /data-i="0"/.test(h), 'solo se puede pedir a proveedores de tu lista');
    U._vista.ofs = g.ofertas;
    ok(U.pedir(0) === true && S.suppliers[0].items[0].codigo === 'TGLI<2003>' && S.suppliers[0].items[0].costo === 33.5 && S.suppliers[0].items[0].cant === 1 && guardados[0] === 'supp:sup_1',
       '➕ Pedir lo agrega con código, costo y cantidad');
    ok(U.pedir(1) === false && U.pedir(9) === false, 'proveedor que no está en tu lista o resultado que no existe: no');
    ok(U.proveedores().map((p) => p.id).join() === 'sup_1', 'lista tus proveedores');
  }

  bloque('Stock: lee los catálogos en PDF de tus proveedores');
  {
    const it = (str, x, y, h) => ({str, transform: [1, 0, 0, h || 10, x, y]});
    const sfr = [];
    [[40, 'TSDLI04062', '25339', 'DESTORNILLADOR RECTO TIPO-C 4V', '240RPM 5N.M +ACC ESTUCHE', '20', '78.90', '55.23', '59.18'],
      [240, 'TSDLI0458', '26125', 'DESTORNILLADOR TIPO-C 4V', '240RPM 4N.M +ACC ESTUCHE', '20', '51.90', '36.33', '38.93']].forEach(([x, c, n, d1, d2, q, a, b, e]) => {
      sfr.push(it(c, x, 760, 14), it(n, x + 140, 760, 14), it(d1, x, 735), it(d2, x, 722), it('4V', x + 10, 690, 16), it('Cant.x', x, 560, 6), it('Precio Soles', x + 40, 558, 7),
        it('Desct. 30%', x + 100, 558, 7), it(q, x + 5, 540), it(a, x + 40, 540, 12), it(b, x + 100, 540, 12), it(e, x + 150, 540, 12));
      sfr.push(it('TXX' + n, x, 500, 14), it('OTRO PRODUCTO', x, 475), it('9.90', x + 40, 300, 12));
    });
    const r = M.filasDePagina(sfr);
    const tsd = r.find((f) => f[0] === 'TSDLI0458');
    ok(r.length === 4 && tsd && tsd[3] === 36.33 && tsd[1] === 'DESTORNILLADOR TIPO-C 4V 240RPM 4N.M +ACC ESTUCHE', 'SFR (tarjetas): cada producto con su descripción y el precio más bajo como costo');
    ok(r.find((f) => f[0] === 'TSDLI04062')[3] === 55.23 && r.find((f) => f[0] === 'TXX25339')[3] === 9.9, 'no mezcla las tarjetas de al lado ni las de abajo');
    ok(!/4V$|20|25339/.test(tsd[1].replace('TIPO-C 4V', '')), 'ni textos de la foto, ni la cantidad por caja, ni el número de ítem');
    const fr = [it('CODIGO', 40, 770), it('NOMBRE', 120, 770), it('DESCRIPCION', 380, 770), it('PRECIO REG', 560, 775), it('SUPER', 640, 775), it('MINI', 800, 770)];
    [[700, 'TSDLI0458', 'S/.36,40', 'S/.34,90', 'S/.33,50'], [600, 'TSDLI04425', 'S/.53,60', 'S/.51,50', 'S/.49,40']].forEach(([y, c, a, b, e]) => {
      fr.push(it(c, 40, y), it('9.90', 380, y + 30), it('Atornillador 4V', 120, y + 8), it('Entrada C', 120, y - 4), it('Voltaje: 4 V', 380, y + 40), it('Luz integrada', 380, y - 20),
        it(a, 560, y), it(b, 640, y), it(e, 720, y), it('5', 800, y), it('20', 860, y));
    });
    const r2 = M.filasDePagina(fr);
    ok(r2.length === 2 && r2[0][0] === 'TSDLI0458' && r2[0][3] === 33.5 && r2[1][3] === 49.4, 'Frank Ruiz (tabla): el más bajo de Precio Reg, Super Combo y Super Total');
    ok(r2[0][1] === 'Atornillador 4V Entrada C' && r2[0][4] === 5 && r2[0][5] === 36.4, 'solo la columna NOMBRE (la descripción viene montada), con unidades por caja y precio de lista');
    ok(M.filasDeCatalogo([it('Solo texto sin códigos', 10, 10)]) === null && M.filasDePagina([it('TGLI2003 Guadaña 12 189.90', 10, 10)])[0][3] === 189.9, 'sin códigos sueltos usa el lector de líneas');
    ok(M.esCodigoCat('TFL013AAA58') && M.esCodigoCat('TSDLI0458') && !M.esCodigoCat('25339') && !M.esCodigoCat('TIPO-C') && !M.esCodigoCat('4V') && !M.esCodigoCat('M12') && !M.esCodigoCat('LED12V'),
       'reconoce códigos de producto y no números o palabras');
    ok(M.esPrecio('S/.36,40') && M.esPrecio('1,250.50') && !M.esPrecio('20') && !M.esPrecio('6,35 mm'), 'reconoce precios');
    ok(M.minimo([78.9, '', 55.23, 0, 59.18]) === 55.23 && M.minimo([]) === '', 'el costo es el precio más bajo');
    const tabla = M.filasDeTabla([['CODIGO', 'NOMBRE', 'DESCRIPCION', 'PRECIO REG', 'SUPER COMBO', 'SUPER TOTAL', 'MINI', 'MASTER', 'Cant. x caja'], ['TSDLI0458', 'Atornillador', 'Voltaje 4V', 'S/.36,40', 'S/.34,90', 'S/.33,50', 5, 20, 20]]);
    ok(tabla[0].join('|') === 'TSDLI0458|Atornillador · Voltaje 4V||33.5|5|36.4|', 'en Excel también: todas las columnas de precio, nombre + descripción, y la caja no es stock');
  }

  bloque('Stock: Excel limpio y reporte al subir');
  {
    ok(M.esPrecio('1487.90') && M.esPrecio('S/.1.487,90') && !M.esPrecio('1234567.90'), 'precios de más de S/ 999 sin separador (SFR los trae así)');
    const it = (str, x, y, h) => ({str, transform: [1, 0, 0, h || 10, x, y]});
    const pag = [it('TSDLI0458', 40, 700), it('Atornillador 4V', 120, 700), it('(TBLI12153)', 380, 690), it('TBLI12153', 380, 680), it('8', 420, 700), it('S/.36,40', 560, 700), it('S/.33,50', 720, 700), it('5', 800, 700), it('20', 860, 700)];
    const r = M.filasDeCatalogo(pag, 7);
    ok(r.length === 1 && r[0][0] === 'TSDLI0458' && r[0][6] === 7 && r[0][4] === 5, 'un código que solo aparece dentro de la descripción no se cuenta como producto; anota la página');
    ok(M.limpiarFilas([['A1', 'x', '', 5], ['', 'PORTADA', '', ''], ['B2', 'y', '', '']]).map((f) => f[0]).join() === 'A1,B2', 'quita portadas y avisos sin código');
    ok(M.limpiarFilas([['', 'Martillo', '', 5], ['', 'Serrucho', '', 3], ['A1', 'x', '', 1]]).length === 3, 'en listas sin códigos, no borra nada');
    ok(M.repetidos([['TX1'], ['tx-1'], ['TX2']]) === 1, 'cuenta códigos repetidos');
    const filas = [['TSDLI0458', 'Atornillador 4V', '', 33.5, 5, 36.4, 3, [36.4, 34.9, 33.5], [5, 20]], ['TX2', 'Otro', '', '', '', '', 4, [], []], ['TX3', 'Tres', '', 10, 1, 12, 5, [12, 11, 10], [1, 4]]];
    const x = M.filasExcel({meta: {proveedor: 'FRANK RUIZ'}, filas});
    ok(x[0].join('|') === 'Código|Descripción|Costo (más bajo)|Precio 1|Precio 2|Precio 3|Mini|Master|Proveedor|Página' && x[1].join('|') === 'TSDLI0458|Atornillador 4V|33.5|36.4|34.9|33.5|5|20|FRANK RUIZ|3',
       'Excel ordenado como el catálogo: código, nombre, cada precio en su columna, mini, master, proveedor y página');
    const sfr = M.filasExcel({meta: {proveedor: 'SFR'}, filas: [['TX1', 'Uno', '', 36.33, 20, 51.9, 2, [51.9, 36.33, 38.93], [20]], ['TX2', 'Dos', '', 1, 1, 9, 2, [9, 1, 2, 3, 4, 5], [1]]]});
    ok(sfr[0].join('|') === 'Código|Descripción|Costo (más bajo)|Precio 1|Precio 2|Precio 3|Unidades por caja|Proveedor|Página' && sfr[1].join('|') === 'TX1|Uno|36.33|51.9|36.33|38.93|20|SFR|2',
       'SFR: sus 3 precios y unidades por caja (las columnas siguen a la mayoría de filas)');
    const vuelta = M.filasDeTabla(x);
    ok(vuelta[0][0] === 'TSDLI0458' && vuelta[0][3] === 33.5 && vuelta[0][4] === 5 && vuelta[1][3] === '', '⚠️ si corriges el Excel y lo vuelves a subir, se lee igual (mismo costo y caja)');
    const {U} = motor();
    ok(/3 productos · 2 con precio · ⚠️ 1 sin precio/.test(U.reporte(filas)) && /1 códigos repetidos/.test(U.reporte(filas.concat([['TSDLI0458', 'x', '', 1]]))), 'reporte al subir: productos, con precio, sin precio y repetidos');
  }

  bloque('Stock: quién lo tiene y quién lo tiene más barato');
  {
    ok(M.clave('tsdli-0458') === M.clave('TSDLI0458') && M.clave('TFLO13AAA58') === M.clave('TFL013AAA58'), 'el mismo código aunque cambien guiones, mayúsculas o la O por el cero');
    const fuentes = [{meta: {id: 'a', proveedorId: 'sfr', proveedor: 'SFR'}, filas: [['TSDLI0458', 'Destornillador', '', 36.33], ['TSDLI0458', 'Destornillador caja', '', 40]]},
      {meta: {id: 'b', proveedorId: 'fr', proveedor: 'FRANK RUIZ'}, filas: [['TSDLI-0458', 'Atornillador', '', 33.5], ['X1', 'Otro', '', '']]},
      {meta: {id: 'c', proveedorId: 'z', proveedor: 'ZETA'}, filas: [['TSDLI0458', 'Sin precio', '', '']]}];
    const est = {fuentes, porClave: M.indexarClaves(fuentes)};
    const o = M.ofertas('tsdli0458', est);
    ok(o.map((x) => x.fuente.meta.proveedor).join() === 'FRANK RUIZ,SFR,ZETA' && o[0].costo === 33.5 && o[1].costo === 36.33, 'ordena del más barato al más caro; sin precio al final; uno por proveedor (su mejor precio)');
    ok(M.ahorro(o) === 2.83 && M.ahorro([o[0]]) === 0, 'calcula el ahorro frente al segundo');
    ok(M.ofertaDe('sfr', 'TSDLI0458', est).costo === 36.33 && M.ofertaDe('nadie', 'TSDLI0458', est) === null && M.ofertas('NOEXISTE', est).length === 0, 'busca por proveedor');
  }

  bloque('Stock: lo que ya subiste se vuelve a leer solo');
  {
    const subidas = []; const metas = [];
    const xhr = function () { this.upload = {}; this.open = (m, u) => { this.m = m; this.u = u; }; this.setRequestHeader = () => {}; this.send = (b) => { this.status = 200; if (this.m === 'GET') { this.response = new ArrayBuffer(2); } else subidas.push(this.u); this.onload(); }; };
    const XLSX = {read: () => ({SheetNames: ['H'], Sheets: {H: 1}}), utils: {sheet_to_json: () => [['Código', 'Descripción', 'Precio', 'Super'], ['A1', 'Alicate', '10.00', '8.50']]}};
    const {M: M4} = motor({XMLHttpRequest: xhr, _authToken: async () => 'tok', cargarXLSX: async () => XLSX, fetch: async () => ({ok: true, arrayBuffer: async () => new ArrayBuffer(2)}),
      _fbStockGuardar: async (id, m) => metas.push(m)});
    const meta = {id: 'st_1', nombre: 'lista.xlsx', tipo: 'xlsx', original: 'stock/st_1/original.xlsx', version: 1, subido: 5, bytes: 9};
    const filas = await M4.filasDe(meta);
    ok(filas[0][3] === 8.5 && meta.version === M4.VERSION_INDICE && metas[0].conPrecio === 1 && subidas.length === 1 && /indice\.json/.test(subidas[0]),
       'baja el original de Firebase, lo lee con el lector nuevo y guarda el índice (sin volver a subir el archivo)');
  }

  bloque('Stock: si no puede volver a leer, lo dice y se arregla con el archivo del equipo');
  {
    let intentos = 0;
    const xhrMal = function () { this.open = (m, u) => { this.u = u; }; this.setRequestHeader = () => {}; this.send = () => { if (/original/.test(this.u)) intentos++; this.onerror(); }; };
    const {M: M5} = motor({XMLHttpRequest: xhrMal, _authToken: async () => 'tok'});
    const meta = {id: 'st_9', nombre: 'lista.pdf', tipo: 'pdf', original: 'stock/st_9/original.pdf', version: 1, subido: 5, bytes: 9};
    await M5.filasDe(meta).catch(() => {});
    ok(intentos === 2, 'si la descarga falla, la reintenta una vez');
    ok(/no se pudo volver a leer \(sin respuesta de la nube\)/.test(meta.errorLectura) && /Toca 📂/.test(meta.errorLectura), '⚠️ el motivo queda a la vista, con la salida');
    const subidas = []; const metas = [];
    const xhr = function () { this.upload = {}; this.open = (m, u) => { this.u = u; }; this.setRequestHeader = () => {}; this.send = () => { subidas.push(this.u); this.status = 200; this.onload(); }; };
    const XLSX = {read: () => ({SheetNames: ['H'], Sheets: {H: 1}}), utils: {sheet_to_json: () => [['Código', 'Descripción', 'Precio', 'Super'], ['A1', 'Alicate', '10.00', '8.50']]}};
    const {M: M6} = motor({XMLHttpRequest: xhr, _authToken: async () => 'tok', cargarXLSX: async () => XLSX, _fbStockGuardar: async (id, m) => metas.push(m)});
    const m2 = {id: 'st_7', nombre: 'viejo.xlsx', proveedor: 'frank ruiz', tipo: 'xlsx', original: 'stock/st_7/original.xlsx', version: 1, subido: 5, bytes: 9, errorLectura: 'x'};
    const f = {name: 'lista.xlsx', size: 20, type: '', arrayBuffer: async () => new ArrayBuffer(2)};
    const filas = await M6.reemplazar(m2, f);
    ok(filas[0][3] === 8.5 && m2.id === 'st_7' && m2.proveedor === 'frank ruiz' && m2.subido === 5 && !m2.errorLectura && metas[0].version === M6.VERSION_INDICE &&
       subidas.some((u) => /st_7%2Foriginal\.xlsx/.test(u)) && subidas.some((u) => /st_7%2Findice\.json/.test(u)), '📂 lee el archivo en tu equipo y reemplaza la misma lista (mismo proveedor, sin duplicar)');
    const ui = E.leerReal('panel/config/stock.js');
    ok(/data-re="' \+ k \+ '" aria-label="Volver a leer el archivo"/.test(ui) && /data-rp="' \+ k \+ '"/.test(ui) && /if\(fu\.error\)\{ _toast\('⚠️ Esta lista tiene la lectura vieja: toca 📂 primero'\); return; \}/.test(ui), '🔄 reintentar, 📂 del equipo; el Excel no sale con la lectura vieja');
  }

  bloque('Stock: bajar la lista en otro equipo (celular)');
  {
    const pedidos = [];
    const okResp = {ok: true, status: 200, text: async () => JSON.stringify({filas: [['TX1', 'Uno', '', 5, '', 6, 1]]})};
    const {M: Ml} = motor({_authToken: async () => 'tok', fetch: async (u, op) => { pedidos.push([u, op && op.headers ? 'sesion' : 'llave']); return /token=llave-1234567890/.test(u) ? okResp : {ok: false, status: 403}; }});
    const filas = await Ml.filasDe({id: 'st_c', nombre: 'l.pdf', version: Ml.VERSION_INDICE, subido: 9, gz: false, llave: 'llave-1234567890'});
    ok(filas[0][0] === 'TX1' && pedidos.length === 1 && pedidos[0][1] === 'llave' && !/Authorization/.test(JSON.stringify(pedidos)), 'con llave: baja con un link simple, como las fotos del panel (sin pedir permiso aparte)');
    const fallos = [];
    const xhrOk = function () { this.open = () => {}; this.setRequestHeader = () => {}; this.send = () => { this.status = 200; this.response = new TextEncoder().encode(JSON.stringify({filas: [['TX2', 'Dos', '', 1, '', 1, 1]]})).buffer; this.onload(); }; };
    const {M: Mx} = motor({_authToken: async () => 'tok', XMLHttpRequest: xhrOk, Response, fetch: async (u) => { fallos.push(u); throw new TypeError('Failed to fetch'); }});
    const f2 = await Mx.filasDe({id: 'st_d', nombre: 'l.pdf', version: Mx.VERSION_INDICE, subido: 9, gz: false});
    ok(f2[0][0] === 'TX2' && fallos.length === 1, 'si el navegador bloquea la descarga normal («Failed to fetch»), prueba por otro camino');
    const {M: Mm} = motor({_authToken: async () => 'tok', XMLHttpRequest: function () { this.open = () => {}; this.setRequestHeader = () => {}; this.send = () => this.onerror(); }, fetch: async () => { throw new TypeError('Failed to fetch'); }});
    let msg = '';
    await Mm.bajar('stock/x/indice.json', 'llave-1234567890').catch((e) => { msg = e.message; });
    ok(/llave: Failed to fetch · sesión: Failed to fetch · xhr: sin respuesta de la nube/.test(msg), 'si todo falla, el mensaje dice qué camino falló (para saber la causa)');
    const subidas = []; const guardados = [];
    const xhrSube = function () { this.upload = {}; this.open = (m, u) => { this.u = u; }; this.setRequestHeader = () => {}; this.send = () => { subidas.push(this.u); this.status = 200; this.responseText = JSON.stringify({downloadTokens: 'nueva-llave-123456,otra'}); this.onload(); }; };
    const {M: Mk} = motor({_authToken: async () => 'tok', XMLHttpRequest: xhrSube, _fbStockGuardar: async (id, m) => guardados.push([id, m])});
    const meta = {id: 'st_e', version: Mk.VERSION_INDICE, subido: 9};
    ok(await Mk.ponerLlave(meta, [['TX1', 'Uno', '', 5]]) === true && meta.llave === 'nueva-llave-123456' && guardados[0][1].llave === 'nueva-llave-123456' && Object.keys(guardados[0][1]).join() === 'gz,llave',
       'el equipo que ya tiene la lista la vuelve a subir sola con llave, para que el celular pueda bajarla');
  }

  bloque('Stock: el stock guardado en un solo equipo pasa a la nube');
  {
    const {U} = motor({S: {suppliers: []}});
    const datos = {tt_stock_sup_tienda: JSON.stringify({fileName: 'tienda.xlsx', catalog: {A1: {desc: 'Alicate', precio: '12.50', stock: '3'}}}), otro: 'x', tt_stock_mal: '{'};
    const ls = {get length() { return Object.keys(datos).length; }, key: (i) => Object.keys(datos)[i], getItem: (k) => datos[k]};
    const l = U.locales(ls);
    ok(l.length === 1 && l[0].proveedorId === 'sup_tienda' && l[0].filas[0].join('|') === 'A1|Alicate|3|12.5', 'encuentra el stock de tienda viejo de este equipo');
  }

  bloque('Cotización: proveedores con precio y el más barato sugerido');
  {
    const co = E.leerReal('panel/config/cotizacion.js');
    ok(/return l\|\|_nubeFind\(pid,cod\);/.test(co), 'la cotización también mira las listas en la nube');
    ok(/Shalom\.modulo\('stock'\)\.then\(function\(\)\{ return StockMotor\.asegurar\(\); \}\)\.then\(function\(\)\{ if\(_curId===id\) _renderRows\(\); \}/.test(co), 'al abrirla carga el stock y vuelve a dibujar');
    ok(/'⭐ ':'🏭 '/.test(co) && /\+precio\+/.test(co), 'en «Elegir» cada proveedor sale con su precio y el más barato con ⭐');
    ok(/⭐ Elegir el más barato en '/.test(co) && /if\(r\.enTienda\|\|r\.proveedor\) return; var o=_masBarato\(r\.codigo\); if\(o\)\{ r\.proveedor=o\.fuente\.meta\.proveedorId; r\.costo=o\.costo;/.test(co), 'un toque elige el más barato en todo lo que falta (sin cambiar lo que ya elegiste)');
    ok(/Nadie lo tiene/.test(co), 'avisa cuando nadie lo tiene');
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
    ok(/'stock': 6,/.test(sh) && /'stock': 'config',/.test(sh), 'se carga solo al abrir el stock');
    ok(/aria-label="Stock de proveedores" title="Stock de proveedores">📦<\/button>/.test(E.leerReal('index.html')) &&
       /aria-label="Buscar en el stock de proveedores"/.test(E.leerReal('panel/pantalla/lista.js')), 'se abre desde Recursos y desde EN PROCESO');
  }
};
