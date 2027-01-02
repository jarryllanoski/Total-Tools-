'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const F = require('../functions/catalogoFichas.js');

function resp(status, cuerpo, tipo, extra) {
  const h = Object.assign({'content-type': tipo || 'application/json'}, extra || {});
  const buf = Buffer.isBuffer(cuerpo) ? cuerpo : Buffer.from(String(cuerpo));
  return {ok: status >= 200 && status < 300, status, headers: {get: (k) => h[k.toLowerCase()] || null},
    json: async () => cuerpo, text: async () => String(cuerpo), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)};
}
function sugerencias(urls) { return {suggestions: urls.map((u) => ({type: 'product', url: u, value: 'Producto de prueba'}))}; }
function fila(k, v) {
  return '<tr class="woocommerce-product-attributes-item"><th class="woocommerce-product-attributes-item__label" scope="row">' + k + '</th><td class="woocommerce-product-attributes-item__value"><p>' + v + '</p>\n</td></tr>';
}
function pagina(modelo, filas, pdf) {
  return '<html><p class="product-model"><strong>Modelo:</strong> ' + modelo + '</p>' +
    (pdf ? '<a href="' + pdf + '" target="_blank" class="button btn-download-product-sheet">Descargar Ficha Técnica</a>' : '') +
    '<table class="woocommerce-product-attributes shop_attributes" aria-label="Detalles">' + (filas || []).map((f) => fila(f[0], f[1])).join('') + '</table></html>';
}
function hoja(extra) {
  const it = [
    {s: 'safari.group', x: 224, y: 829}, {s: '@', x: 218, y: 830}, {s: 'www.safari.com.pe', x: 495, y: 829},
    {s: 'FICHA TÉCNICA', x: 30, y: 42},
    {s: 'ESMERIL DE BANCO ', x: 28, y: 91}, {s: '250W 6PULG', x: 28, y: 110},
    {s: 'SKU:', x: 28, y: 154}, {s: '99901', x: 60, y: 154},
    {s: 'MODELO:', x: 28, y: 168}, {s: 'ZZPRUEBA01', x: 88, y: 168},
    {s: 'ESPECIFICACIONES', x: 31, y: 200},
    {s: 'Potencia', x: 31, y: 219}, {s: '250 W', x: 152, y: 219},
    {s: 'Velocidad', x: 31, y: 234}, {s: '2950 rpm', x: 152, y: 234},
    {s: 'Diámetro de ', x: 31, y: 250}, {s: 'disco', x: 31, y: 260}, {s: '150 mm', x: 152, y: 255},
    {s: 'Aplicación:', x: 312, y: 331},
    {s: 'Sirve para afilar ', x: 312, y: 348}, {s: 'herramientas de corte.', x: 312, y: 358},
    {s: 'Recomendaciones:', x: 312, y: 443}, {s: 'Usa lentes de protección.', x: 312, y: 459},
    {s: 'Observaciones:', x: 312, y: 571}, {s: 'Fija la base al banco.', x: 312, y: 588},
    {s: 'Medida:', x: 312, y: 679}, {s: '30x20x25 cm', x: 352, y: 679}, {s: 'Marca', x: 499, y: 680}, {s: 'TOTAL', x: 498, y: 693},
    {s: 'Peso:', x: 312, y: 695}, {s: '6,5 kg', x: 342, y: 695},
    {s: 'Empaque:', x: 312, y: 710}, {s: 'Caja de color', x: 363, y: 710},
    {s: 'Accesorio', x: 312, y: 731}, {s: '2Discos - Llave', x: 312, y: 755},
  ];
  return {W: 595.276, H: 841.89, it: it.concat(extra || [])};
}

function panel() {
  const w = {document: {getElementById: () => null}, localStorage: {getItem: () => ''}};
  const ctx = {window: w, Date, setTimeout, clearTimeout, URL};
  vm.runInNewContext(E.leerReal('panel/config/catalogo.js'), ctx);
  vm.runInNewContext(E.leerReal('panel/config/fichas.js'), ctx);
  return w;
}
function formulario(campos) {
  const lista = (sel) => Object.keys(campos).filter((k) => k.indexOf(sel) === 0).map((k) => ({getAttribute: (a) => k.split('=')[1], value: campos[k]}));
  return {
    querySelectorAll: (s) => lista(s === '[data-fk]' ? 'fk=' : 'fxt='),
    querySelector: (s) => { const m = /\[data-(\w+)="([^"]+)"\]/.exec(s); const k = m && (m[1] + '=' + m[2]); return k && k in campos ? {value: campos[k]} : null; },
  };
}

module.exports = async ({bloque, ok}) => {
  bloque('Fichas: leer la tabla de la página');
  {
    const html = pagina('ZZPRUEBA01', [['Potencia', '250 W'], ['Compatibilidad', 'Motor &le;4.5 L'], ['Tama&ntilde;o', '7&#8221; (180 mm)'], ['&Aacute;rea', 'x'], ['<script>x</script>Vel', '1 <b>rpm</b>'], ['Accesorio', '2Discos &#8211; Llave']]);
    const t = F.tablaWeb(html);
    ok(t.length === 6 && t[3][0] === 'Área' && t[0][0] === 'Potencia' && t[0][1] === '250 W', 'lee cada fila nombre = valor');
    ok(t[1][1] === 'Motor ≤4.5 L' && t[2][0] === 'Tamaño' && t[2][1] === '7” (180 mm)', 'los símbolos (≤, ñ, comillas) salen bien');
    ok(!/[<>]/.test(JSON.stringify(t)) && t[4][1] === '1 rpm', 'no deja etiquetas ni código');
    ok(F.tablaWeb('<html>sin tabla</html>').length === 0, 'sin tabla, no inventa nada');
  }

  bloque('Fichas: el link del PDF solo de Safari');
  {
    ok(F.pdfDe(pagina('X', [], 'https://www.safari.com.pe/wp-content/uploads/2026/03/99901.pdf')) === 'https://www.safari.com.pe/wp-content/uploads/2026/03/99901.pdf', 'toma el botón «Descargar Ficha Técnica»');
    ok(F.pdfDe(pagina('X', [], 'https://otro.com/wp-content/uploads/2026/03/1.pdf')) === '', 'un PDF de otro sitio se ignora');
    ok(F.pdfDe(pagina('X', [], 'http://safari.com.pe/wp-content/uploads/2026/03/1.pdf')) === '', 'sin https se ignora');
    ok(F.pdfDe(pagina('X', [], 'https://safari.com.pe/wp-admin/x.pdf')) === '' && F.pdfDe(pagina('X', [], 'https://safari.com.pe/wp-content/uploads/a.php')) === '', 'solo archivos .pdf de la carpeta de subidas');
    ok(F.pdfDe('<ul class="woocommerce_documents"><li><a href="https://safari.com.pe/wp-content/uploads/2025/01/5.pdf" target="_blank">Ficha Técnica</a></li></ul>') === 'https://safari.com.pe/wp-content/uploads/2025/01/5.pdf', 'si no hay botón, usa la pestaña Documentos');
  }

  bloque('Fichas: ordenar el PDF por posición (sin leer imágenes)');
  {
    const f = F.armar(hoja());
    ok(f.n === 'ESMERIL DE BANCO 250W 6PULG' && f.sku === '99901' && f.mod === 'ZZPRUEBA01', 'nombre, SKU y modelo del encabezado');
    ok(!/safari|ficha t/i.test(JSON.stringify(f)), 'el encabezado y el pie de Safari se descartan');
    ok(f.e.length === 3 && f.e[2][0] === 'Diámetro de disco' && f.e[2][1] === '150 mm', 'las especificaciones con nombre en dos líneas se unen bien');
    ok(f.e[0][0] === 'Potencia' && f.e[1][1] === '2950 rpm', 'cada valor queda con su nombre');
    ok(f.ap === 'Sirve para afilar herramientas de corte.' && f.re === 'Usa lentes de protección.' && f.ob === 'Fija la base al banco.', 'aplicación, recomendaciones y observaciones de la columna derecha');
    ok(f.me === '30x20x25 cm' && f.pe === '6,5 kg' && f.em === 'Caja de color', 'medida, peso y empaque');
    ok(f.ma === 'TOTAL' && !/TOTAL/.test(f.pe + f.me), 'la marca sale de su recuadro y no se pega al peso');
    ok(f.ac.length === 2 && f.ac[0] === '2 Discos' && f.ac[1] === 'Llave', 'accesorios separados y con espacio');
    const g = F.armar(hoja([{s: 'Garantía:', x: 312, y: 770}, {s: '6 meses', x: 312, y: 782}]));
    ok(g.ex.length === 1 && g.ex[0][0] === 'Garantía' && g.ex[0][1] === '6 meses', 'una sección nueva que no conocemos también se guarda tal cual');
    const suelta = F.armar(hoja([{s: 'Texto suelto', x: 31, y: 420}]));
    ok(suelta.e.length === 3 && suelta.e[2][0] === 'Diámetro de disco', 'un texto suelto lejos de la tabla no se pega a una fila');
    ok(F.armar({}).e.length === 0 && F.armar(null).n === '', 'una hoja vacía no rompe nada');
    ok(F.separarAcc('Sin accesorio').length === 0 && F.separarAcc('3Baterías 16V (2.0 Ah) – Cargador')[0] === '3 Baterías 16V (2.0 Ah)', '«Sin accesorio» queda vacío; 16V no se separa');
  }

  bloque('Fichas: juntar página y PDF, y limpiar');
  {
    const pdf = F.armar(hoja());
    const web = [['Potencia', '250 W'], ['Velocidad', '2950 rpm'], ['Diámetro de disco', '150 mm'], ['Compatibilidad', 'Motor ≤4.5 L'], ['Accesorio', 'Otro - Cosa']];
    const j = F.fusionar(web, pdf, 'Nombre del buscador');
    ok(j.e.length === 4 && j.e[3][1] === 'Motor ≤4.5 L' && !j.e.some((x) => x[0] === 'Accesorio'), 'las especificaciones salen de la página (símbolos bien) y sin la fila de accesorios');
    ok(j.ac[0] === '2 Discos' && j.ap && j.ma === 'TOTAL', 'textos, caja y accesorios salen del PDF');
    const solo = F.fusionar(web, null, 'Nombre del buscador');
    ok(solo.n === 'Nombre del buscador' && solo.ac.length === 2 && solo.ac[0] === 'Otro', 'sin PDF, queda la tabla y los accesorios de la página');
    const l = F.limpiar({n: 'x'.repeat(500), e: [['<b>a</b>', 'b'], ['', 'sin nombre'], 'malo'].concat(Array.from({length: 40}, (_, i) => ['k' + i, 'v'])), ap: 'y'.repeat(5000), ac: ['a', '', 7], ex: [['T', '']]}, 'zz-1', 'otro', 5);
    ok(l.c === 'ZZ-1' && l.n.length === 160 && l.ap.length === 900 && l.e.length === 30 && l.o === 'safari' && l.ts === 5, 'corta textos largos y limita filas');
    ok(l.e[0][0] === 'b a /b' || !/[<>]/.test(l.e[0][0]), 'quita < y > de lo que llega');
    ok(l.e.every((x) => x[0] && x[1]) && l.ac.length === 2 && l.ex.length === 0, 'descarta filas incompletas');
    ok(F.limpiar({}, 'A1', 'manual').o === 'manual' && F.vacia(F.limpiar({}, 'A1')) && !F.vacia(F.limpiar({ap: 'x'}, 'A1')), 'marca las editadas a mano y reconoce una ficha vacía');
    ok(F.RUTA.test('catalogo/fichas/TGT250206.json') && !F.RUTA.test('catalogo/fichas/../x.json') && !F.RUTA.test('catalogo/total.json') && !F.RUTA.test('catalogo/fichas/a.json'), 'solo escribe en la carpeta de fichas');
  }

  bloque('Fichas: traer de Safari por lotes');
  {
    const ahora = 1800000000000;
    const pdfBuf = Buffer.from('%PDF-1.4 prueba');
    const urlPdf = 'https://www.safari.com.pe/wp-content/uploads/2026/03/99901.pdf';
    const guardadas = {};
    const red = async (url) => /search\.php/.test(url) ? resp(200, sugerencias(['https://safari.com.pe/producto/otro/', 'https://safari.com.pe/producto/el-bueno/'])) :
      /\/otro\//.test(url) ? resp(200, pagina('ZZPRUEBA0', [['Potencia', '9 W']], urlPdf), 'text/html') :
        /el-bueno/.test(url) ? resp(200, pagina('ZZPRUEBA01', [['Potencia', '250 W'], ['Velocidad', '2950 rpm'], ['Diámetro', '150 mm'], ['Compatibilidad', 'Solo el bueno']], urlPdf), 'text/html') :
          url === urlPdf ? resp(200, pdfBuf, 'application/pdf') : resp(404, '');
    const r = await F.procesar({codigos: ['zzprueba01'], mapa: {}, ahora, fetch: red, leerPdf: async () => hoja(), guardar: async (ruta, f) => { guardadas[ruta] = f; }});
    const g = guardadas['catalogo/fichas/ZZPRUEBA01.json'];
    ok(r.hechos.ZZPRUEBA01.f === ahora && g && g.e[0][1] === '250 W' && g.e[3][1] === 'Solo el bueno', 'solo acepta la página cuyo modelo coincide exacto (no la parecida)');
    ok(g.ap && g.ma === 'TOTAL' && g.ac.length === 2 && g.o === 'safari', 'guarda la ficha completa');
    const otroPdf = await F.procesar({codigos: ['ZZPRUEBA01'], mapa: {}, ahora, fetch: red, leerPdf: async () => { const h = hoja(); h.it = h.it.map((i) => i.s === 'ZZPRUEBA01' ? Object.assign({}, i, {s: 'OTRO999'}) : i); return h; }, guardar: async (ruta, f) => { guardadas.otro = f; }});
    ok(otroPdf.hechos.ZZPRUEBA01.f && !guardadas.otro.ap && guardadas.otro.e.length === 4, 'si el PDF es de otro modelo, se descarta y queda solo la tabla');
    const noPdf = await F.procesar({codigos: ['ZZPRUEBA01'], mapa: {}, ahora, fetch: async (u) => u === urlPdf ? resp(200, '<html>', 'text/html') : red(u), leerPdf: async () => hoja(), guardar: async (ruta, f) => { guardadas.nopdf = f; }});
    ok(noPdf.hechos.ZZPRUEBA01.f && !guardadas.nopdf.ap, 'si lo que baja no es un PDF, no se lee');
    const falso = await F.procesar({codigos: ['ZZPRUEBA01'], mapa: {}, ahora, fetch: async (u) => u === urlPdf ? resp(200, '<html>no</html>', 'application/pdf') : red(u), leerPdf: async () => hoja(), guardar: async (ruta, f) => { guardadas.falso = f; }});
    ok(falso.hechos.ZZPRUEBA01.f && !guardadas.falso.ap, 'si dice ser PDF pero no lo es por dentro, no se lee');
    const vacio = await F.procesar({codigos: ['ZZPRUEBA01'], mapa: {}, ahora, fetch: async (u) => /search/.test(u) ? resp(200, sugerencias(['https://safari.com.pe/producto/el-bueno/'])) : resp(200, pagina('ZZPRUEBA01', [], ''), 'text/html'), guardar: async () => { throw new Error('no debía'); }});
    ok(vacio.hechos.ZZPRUEBA01.x && !vacio.hechos.ZZPRUEBA01.e, 'si la página no tiene ficha, no guarda una ficha vacía');
    const grande = await F.procesar({codigos: ['ZZPRUEBA01'], mapa: {}, ahora, fetch: async (u) => u === urlPdf ? resp(200, pdfBuf, 'application/pdf', {'content-length': String(9 * 1024 * 1024)}) : red(u), leerPdf: async () => hoja(), guardar: async (ruta, f) => { guardadas.grande = f; }});
    ok(grande.hechos.ZZPRUEBA01.f && !guardadas.grande.ap, 'un PDF de más de 3 MB no se baja');
    const nada = await F.procesar({codigos: ['ZZNOHAY1'], mapa: {}, ahora, fetch: async (u) => /search/.test(u) ? resp(200, sugerencias([])) : resp(404, ''), guardar: async () => { throw new Error('no debía'); }});
    ok(nada.hechos.ZZNOHAY1.x === ahora && !nada.hechos.ZZNOHAY1.f, 'si no está en Safari se marca para reintentar después');
    const p = F.pendientes(['A10', 'a10', 'B20', 'C30', 'D40', 'E50', 'z', ''], {B20: {f: 1}, C30: {x: ahora - 1000}, D40: {x: ahora - F.REINTENTO_MS - 1}, E50: {q: 1}}, ahora);
    ok(p.join() === 'A10,D40', 'no repite: salta las que ya tienen ficha, las quitadas y las buscadas hace poco');
    ok(F.pendientes(Array.from({length: 50}, (_, i) => 'COD' + i), {}, ahora).length === F.MAX_POR_LLAMADA, 'lotes chicos por llamada');
    const forz = await F.procesar({forzar: 'zzprueba01', codigos: [], mapa: {ZZPRUEBA01: {f: 1, ed: 1}}, ahora, fetch: red, leerPdf: async () => hoja(), guardar: async () => {}});
    ok(forz.n === 1 && forz.hechos.ZZPRUEBA01.f, '«Volver a traer» busca de nuevo esa ficha aunque ya exista');
    const fuera = await F.procesar({codigos: ['ZZPRUEBA01'], mapa: {}, ahora, fetch: async (u) => /search/.test(u) ? resp(200, sugerencias(['https://malo.com/producto/x/'])) : resp(200, ''), guardar: async () => {}});
    ok(fuera.hechos.ZZPRUEBA01.x, 'no visita páginas fuera de safari.com.pe');
    ok(r.hechos.ZZPRUEBA01.k === '250 W|2950 rpm|150 mm' && r.hechos.ZZPRUEBA01.n === 4 && !r.hechos.ZZPRUEBA01.rv, 'al traer guarda los 3 datos clave y cuántos datos tiene');
  }

  bloque('Fichas: datos clave y «Para revisar»');
  {
    ok(F.claves({e: [['Material', 'Plástico'], ['Velocidad', '15000 rpm'], ['Voltaje', '20 V'], ['Volumen de aire', '8.5 m3/min'], ['Peso', '2 kg']]}).join() === '20 V,8.5 m3/min,15000 rpm', 'primero lo que más importa: voltaje, caudal de aire, velocidad');
    ok(F.claves({e: [['Batería', 'Se vende por separado'], ['Compatibilidad', 'TFBLI2001/TFBLI2002/TFBLI2003']]}).length === 0 && F.claves(null).length === 0, 'textos largos o sin números no son datos clave');
    ok(F.claves({e: [['A', '5 m'], ['B', '5 m'], ['C', '3 kg']]}).join() === '5 m,3 kg', 'no repite el mismo valor');
    ok(F.limpiar({e: [['Rosa de husillo', 'M14'], ['Potencia', '1 kW']]}, 'A1', 'safari', 1).e[0][0] === 'Rosca de husillo' && F.errata('Potencia') === 'Potencia', 'el servidor corrige errores conocidos de Safari al guardar');
    ok(F.claves({e: [['Presión', '235 bar'], ['Potencia', '7 HP']]}).join() === '7 HP,235 bar', 'la potencia va antes que la presión aunque venga después');
    ok(F.revisar({e: [['Presión', '? 20 bar']]}).join() === 'simbolo' && F.revisar({e: [['Presión', '\ufffd 20 bar']]}).join() === 'simbolo', 'avisa del símbolo «?» que vino mal');
    ok(F.revisar({e: [['Capacidad de aceite', '600 l']]}).join() === 'unidad' && F.revisar({e: [['Capacidad de aceite', '0.6 l']]}).length === 0 && F.revisar({e: [['Capacidad de tanque', '600 l']]}).length === 0 && F.revisar({e: [['Capacidad de combustible', '25 l']]}).length === 0, 'avisa de «600 l» de aceite (y no de un tanque de 600 l)');
    ok(F.revisar({e: []}).join() === 'vacia' && F.revisar({e: [['Peso', '1 kg'], ['peso', '2 kg']]}).join() === 'repetido' && F.revisar({e: [['Peso', '1 kg']]}).length === 0, 'avisa si está vacía o tiene un dato repetido; si está bien, nada');
    const rs = F.resumen({e: [['Potencia', '7 HP'], ['Presión', '? bar']]});
    ok(rs.n === 2 && rs.k === '7 HP' && rs.rv.join() === 'simbolo' && !('rv' in F.resumen({e: [['Potencia', '7 HP']]})), 'el resumen junta cantidad, datos clave y avisos (sin avisos si está bien)');
  }

  bloque('Fichas: el servidor');
  {
    const src = E.leer('functions/index.js');
    const i = src.indexOf('exports.catalogoFichas');
    const tramo = src.slice(i, src.indexOf('const _catalogoMemo', i));
    ok(i > 0 && /if \(!\(await _adminDe\(req, res\)\)\) return;/.test(tramo) && /req\.method !== "POST"/.test(tramo), 'solo administradores y solo POST');
    ok(/maxInstances: 2/.test(tramo) && /slice\(0, 200\)/.test(tramo), 'pocas instancias y listas acotadas');
    ok(/catalogoFichas\.limpiar\(b\.guardar\.f, c, "manual", ahora\)/.test(tramo) && /catalogoFichas\.vacia\(ficha\)/.test(tramo), 'lo que corriges en el panel el servidor lo vuelve a limpiar');
    ok(/if \(mapa\[c\] && mapa\[c\]\.ed\) quedan\[c\] = mapa\[c\]/.test(tramo) && /catalogoFichas\.RUTA\.test\(f\.name\)/.test(tramo), 'borrar fichas conserva las que editaste a mano');
    const g = src.slice(src.indexOf('async function _fichaGuardar'), src.indexOf('exports.catalogoFichas'));
    ok(/catalogoFichas\.RUTA\.test\(ruta\)/.test(g) && /contentType: "application\/json"/.test(g) && /cacheControl: "public, max-age=86400"/.test(g), 'guarda solo texto JSON, en su carpeta, con caché de un día');
    const m = src.slice(src.indexOf('async function _fichasMarcar'), src.indexOf('async function _fichaGuardar'));
    ok(/new FieldPath\("m", c\)/.test(m), 'la hoja de control cambia solo los códigos tocados (sin pisar otros)');
    ok(!/pdf|imagen|image/i.test(g), 'no guarda el PDF ni imágenes');
    const reglas = E.leer('storage.rules');
    ok(/match \/catalogo\/fichas\/\{archivo\} \{\s*allow read: if true;\s*allow write: if false;/.test(reglas), 'las fichas se leen públicas y solo el servidor las escribe');
    const pk = JSON.parse(E.leer('functions/package.json'));
    ok(pk.dependencies['pdf-parse'], 'usa el lector de PDF que ya tenía el servidor');
    ok(/const e = Object\.assign\(\{f: ahora, ed: 1\},\s*catalogoFichas\.resumen\(ficha\)\);/.test(tramo), 'al guardar a mano también recalcula datos clave y avisos');
    const rc = tramo.slice(tramo.indexOf('if (b.recalcular === true)'), tramo.indexOf('if (b.borrar === true)'));
    ok(/if \(!mapa\[c\] \|\| !mapa\[c\]\.f\) return;/.test(rc) && /catalogoFichas\.limpiar\(JSON\.parse\(/.test(rc) && /if \(!e\.rv\) delete e\.rv;/.test(rc) && /_fichasMarcar\(parte\)/.test(rc) && !/fetch|procesar|bajarPdf/.test(rc), 'recalcular usa las fichas guardadas (no vuelve a Safari) y solo las que tienen ficha');
    const ce = src.slice(src.indexOf('function _conEstrellas'), src.indexOf('const _imgLimite'));
    ok(/if \(ops && ops\.total > 0 && ops\.promedio > 0\) \{\s*j\.op = \{pr: ops\.promedio, n: ops\.total\};/.test(ce) && !/lista|nombre|texto/.test(ce), 'el catálogo público lleva solo el promedio y el total de opiniones reales (sin nombres ni textos)');
    ok(/cuerpo: _conEstrellas\(buf\.toString\("utf8"\),\s*await _opinionesPublicas\(\)\.catch\(\(\) => null\),\s*await _fotosMapa\(\)\)/.test(src) && /if \(_fotosMemo\.m && ahora - _fotosMemo\.t < 60000\) return _fotosMemo\.m;/.test(src), 'estrellas y fotos al día se suman al catálogo una vez por minuto (sin leer por cada visita)');
  }

  bloque('Fichas en el panel');
  {
    const w = panel();
    const Fi = w.Fichas, C = w.Catalogo;
    const ahora = 1800000000000;
    const items = [{c: 'A1', n: 'Uno'}, {c: 'B2', n: 'Dos'}, {c: 'C3', n: 'Tres'}, {c: 'D4', n: 'Cuatro'}, {c: 'E5', n: 'Cinco'}];
    const mapa = {A1: {f: 1, n: 4}, B2: {f: 2, ed: 1}, C3: {x: ahora - 1000}, D4: {q: 3}};
    ok(Fi.estado(mapa.A1) === 'safari' && Fi.estado(mapa.B2) === 'editada' && Fi.estado(mapa.C3) === 'nohay' && Fi.estado(mapa.D4) === 'quitada' && Fi.estado(null) === '', 'reconoce de Safari, corregida, no está y quitada');
    ok(Fi.pendientes(items, mapa, ahora).join() === 'E5' && Fi.pendientes(items, {C3: {x: ahora - 31 * 864e5}}, ahora).indexOf('C3') >= 0, 'busca solo las que faltan y reintenta a los 30 días');
    const n = Fi.cuenta(items, mapa);
    ok(n.con === 2 && n.ed === 1 && n.nohay === 1 && n.total === 5, 'cuenta con ficha, corregidas y que no están');
    const f = Fi.deFormulario(formulario({'fk=0': ' Potencia ', 'fv=0': '7 HP', 'fk=1': 'Sin valor', 'fv=1': '', 'fc=ap': 'Sirve <b>para</b> limpiar', 'fc=me': '60x53 cm', 'fc=ac': 'Pistola\n\nManguera\n', 'fxt=0': 'Garantía', 'fxv=0': '6 meses'}), {sku: '99', mod: 'ZZ'});
    ok(f.e.length === 2 && f.e[0][0] === 'Potencia' && f.ap === 'Sirve b para /b limpiar' && f.me === '60x53 cm' && f.ac.join() === 'Pistola,Manguera' && f.ex[0][1] === '6 meses' && f.sku === '99', 'lee lo que escribes en el editor y quita < >');
    const g = Fi.paraGuardar(f);
    ok(g.e.length === 1 && Fi.tieneAlgo(g) && !Fi.tieneAlgo(Fi.paraGuardar({e: [['a', '']]})), 'no guarda filas a medias ni fichas vacías');
    C._v.items = items; C._v.fichas = mapa;
    const tab = Fi.tabHtml();
    ok(/2 de 5 productos con ficha técnica/.test(tab) && /1 corregidas a mano · 0 para revisar · 1 no están en Safari · 1 por buscar/.test(tab), 'la pestaña muestra cuántas hay');
    ok(/data-fi="traer"/.test(tab) && !/traer20|primeros 20/.test(tab) && /data-riesgo="fichas">🗑️ Borrar la ficha traída de Safari<\/button>/.test(tab) && /solo el texto/.test(tab) && /No se guardan imágenes ni el PDF/.test(tab), '«Traer solo fichas» en Más opciones, borrar en la zona de riesgo (con cuántas) y aviso de que es solo texto');
    C._v.items = [{c: 'X<1', n: '<img src=x onerror=alert(1)>'}]; C._v.fichas = {};
    ok(!/<img/.test(Fi.tabHtml()), 'escapa códigos y nombres');
    Fi._f.edit = {c: 'A1', f: {n: 'Lavadora <b>', sku: '1', mod: 'M', e: [['Potencia', '"7 HP"']], ap: '<script>', re: '', ob: '', ex: [], me: '', pe: '', em: '', ma: 'TOTAL', ac: ['Pistola']}};
    const ed = Fi.editorHtml();
    ok(!/<script>|Lavadora <b>/.test(ed) && /Lavadora &amp;lt;b&amp;gt;|Lavadora &lt;b&gt;/.test(ed) && /value="&quot;7 HP&quot;"/.test(ed), 'el editor escapa todo lo que muestra');
    ok(/data-fi="guardar"/.test(ed) && /data-fi="retraer"/.test(ed) && /data-fi="filamas"/.test(ed) && /aria-label="Quitar fila 1" title="Quitar fila"/.test(ed), 'guardar, volver a traer, agregar y quitar filas (con nombre accesible)');
    Fi._f.edit = {c: 'A1', f: {n: 'L', e: [['Potencia', '7 HP']], ap: '', re: '', ob: '', ex: [], me: '', pe: '', em: '', ma: '', ac: []}};
    C._v.fichas = {A1: {f: 1, n: 1, k: '7 HP', rv: ['simbolo', 'unidad', 'inventado']}};
    const edr = Fi.editorHtml();
    ok(/⚠️ Para revisar/.test(edr) && /símbolo «\?»/.test(edr) && /600 l/.test(edr) && (edr.match(/<li>/g) || []).length === 2, 'el editor explica qué revisar (y no inventa avisos)');
    ok(/data-fi="vista" aria-pressed="false">👁️ Así lo ve tu cliente/.test(edr) && !/fiPrev/.test(edr), 'botón de vista previa, cerrado al abrir');
    Fi._f.edit.vista = true;
    ok(/<div class="fi-prev" id="fiPrev">⏳<\/div>/.test(Fi.editorHtml()), 'la vista previa espera a que cargue la ficha de la tienda');
    w.FichaVista = {html: (f, o) => 'VISTA:' + f.e.length + ':' + o.codigo + ':' + o.acciones};
    ok(/VISTA:1:A1:false/.test(Fi.editorHtml()), 'la vista previa usa exactamente la misma ficha que ve el cliente, sin botones');
    delete w.FichaVista;
    Fi._f.edit = null;
    C._v.items = items;
    C._v.fichas = {A1: {f: 1, n: 4, k: '7 HP', rv: ['simbolo']}, B2: {f: 2, ed: 1, k: ''}, C3: {x: 1}};
    ok(Fi.cuenta(items, C._v.fichas).rv === 1 && Fi.revisar(C._v.fichas.A1).join() === 'simbolo' && Fi.revisar({x: 1, rv: ['simbolo']}).length === 0, 'cuenta las fichas para revisar');
    const tr = Fi.tabHtml();
    ok(/⚠️ Para revisar \(1\)/.test(tr) && /Con ficha \(1\)/.test(tr) && tr.indexOf('Para revisar (1)') < tr.indexOf('Con ficha (1)') && /1 para revisar/.test(tr), 'la pestaña separa arriba las que hay que revisar');
    ok(/data-fi="completar">✨ Completar catálogo/.test(tr), 'un solo botón para completar fotos y fichas');
    ok(C.sinPublicar({publicado: 100}, {A1: {ts: 50}}, {B2: {f: 150}}) && !C.sinPublicar({publicado: 200}, {A1: {ts: 50}}, {B2: {f: 150}}) && !C.sinPublicar({}, {}, {B2: {f: 1}}) && C.sinPublicar({publicado: 100, editado: 101}, {}, {}) && C.sinPublicar({publicado: 100}, {}, {D4: {q: 101}}) && !C.sinPublicar({publicado: 100, editado: 100}, {A1: {ts: 100}}, {}), 'avisa de cambios sin publicar (fichas, fotos, edición o quitadas)');
    const csrc = E.leerReal('panel/config/catalogo.js');
    ok(/data-fi="completar">✨ Completar catálogo \(fotos y fichas\)/.test(csrc) && /Tienes cambios sin publicar<button type="button" class="ct-b" data-publicar>/.test(csrc), 'el catálogo también ofrece «Completar» y el aviso de publicar');
    const fsrc = E.leerReal('panel/config/fichas.js');
    const comp = fsrc.slice(fsrc.indexOf('async function completar'), fsrc.indexOf('async function borrar'));
    ok(/await _C\(\)\.traerFotos\(\);/.test(comp) && /await traer\(\);/.test(comp) && /if\(global\.confirm\(/.test(comp) && /await _C\(\)\.publicar\(\)/.test(comp) && comp.indexOf('confirm') < comp.indexOf('publicar()'), 'completar trae fotos y fichas y pregunta antes de publicar');
    const pubx = C.publicable([{c: 'A1', n: 'Uno', cat: 'otros', st: 1}, {c: 'B2', n: 'Dos', cat: 'otros', st: 1}], {}, {slug: 'total'}, {A1: {f: 5, k: '7 HP|235 bar<x>'}, B2: {x: 1, k: 'no'}});
    ok(pubx.p[0].x === '7 HP|235 bar x' && !pubx.p[1].x, 'al publicar, los datos clave viajan con el producto (limpios) para el buscador y la grilla');
    C._v.items = [{c: 'TAGLI27153', n: 'Amoladora brushless 20V'}, {c: 'TAGLI271532', n: 'Amoladora brushless 20V con 2 baterías y cargador'}, {c: 'TAGLI271531', n: 'Amoladora 20V con batería'}, {c: 'TAGLI2715', n: 'Otra'}, {c: 'ZZB1', n: 'Batería 20V'}];
    C._v.fichas = {TAGLI27153: {f: 1, n: 5}, TAGLI271531: {q: 3}};
    ok(Fi.kitsSinFicha(C._v.items, C._v.fichas).map((x) => x.de + '>' + x.a).join() === 'TAGLI27153>TAGLI271532', 'detecta las versiones con batería sin ficha cuya herramienta sí tiene (no las quitadas a propósito)');
    ok(/data-fi="kits">📋 Pasarles la ficha/.test(Fi.tabHtml()), 'la pestaña ofrece pasarles la ficha de un toque');
    ok(C.coincidencias('amoladora 20v', 'TAGLI27153').map((x) => x.c).join() === 'TAGLI271532,TAGLI271531' && C.coincidencias('tagli2715', '').length === 4 && C.coincidencias('a', '').length === 0, 'busca productos por nombre o código (y no se ofrece a sí mismo)');
    ok(C.codigoDeTexto('TAGLI271532 — Amoladora brushless') === 'TAGLI271532' && C.codigoDeTexto('zzb1') === 'ZZB1' && C.codigoDeTexto('bateria 20v') === 'ZZB1' && C.codigoDeTexto('nada que ver') === '', 'enviar producto por código, por la lista o por nombre');
    C._v.copia = {de: 'TAGLI27153', a: 'TAGLI271532'};
    C._v.fotos = {TAGLI27153: {t: 'https://firebasestorage.googleapis.com/t', m: 'https://firebasestorage.googleapis.com/m'}};
    const ch = C.copiaHtml();
    ok(/Copiar de TAGLI27153 a TAGLI271532/.test(ch) && /data-copiar-que="foto"/.test(ch) && /data-copiar-que="ficha"/.test(ch) && /data-copiar-que="ambas"/.test(ch) && /data-copiar-no/.test(ch), 'al soltar un producto sobre otro: foto, ficha, las dos o cancelar');
    C._v.copia = {de: 'ZZB1', a: 'TAGLI2715'};
    ok(/no tiene foto ni ficha para copiar/.test(C.copiaHtml()) && !/data-copiar-que/.test(C.copiaHtml()), 'si no hay nada que copiar, lo dice');
    C._v.copia = null;
    const csrc2 = E.leerReal('panel/config/catalogo.js');
    ok(/h\.addEventListener\('drop', function\(e\)\{/.test(csrc2) && /if\(a !== _v\.arrastra\)\{ _v\.copia = \{de: _v\.arrastra, a: a\}; pintar\(\); \}/.test(csrc2) && /data-c="' \+ _esc\(it\.c\) \+ '" draggable="true"/.test(csrc2) && /draggable="false">/.test(csrc2), 'arrastrar una tarjeta sobre otra abre la copia (la foto no se arrastra sola)');
    ok(/var prev = \{ft: B\.ft, fm: B\.fm\};/.test(csrc2) && /S\.ofrecerDeshacer\(txt, volver\)/.test(csrc2) && /data-copiar-buscar>📋 Copiar foto o ficha de otro producto/.test(csrc2), 'copiar foto con Deshacer; en el celular, «Copiar de otro producto» con buscador');
    const fsrc2 = E.leerReal('panel/config/fichas.js');
    ok(/anterior = \(await _pedir\(\{ver: a\}\)\)\.ficha/.test(fsrc2) && /\(anterior \? _pedir\(\{guardar: \{c: a, f: anterior\}\}\) : _pedir\(\{quitar: a\}\)\)/.test(fsrc2) && /global\.confirm\('Copiar la ficha de la herramienta a '/.test(fsrc2), 'copiar ficha con Deshacer (vuelve la anterior o se quita); pasar a kits pide confirmar');
    const ix2 = E.leer('functions/index.js');
    const cp = ix2.slice(ix2.indexOf('if (b.copiar && typeof b.copiar === "object")'), ix2.indexOf('if (typeof b.quitar === "string")'));
    ok(/if \(!de \|\| !a \|\| de === a\) throw new Error\("codigo"\);/.test(cp) && /catalogoFichas\.limpiar\(JSON\.parse\(buf\.toString\("utf8"\)\),\s*a, "manual", ahora\)/.test(cp) && /\{f: ahora, ed: 1, cp: de\}/.test(cp) && ix2.indexOf('_adminDe(req, res)', ix2.indexOf('exports.catalogoFichas')) < ix2.indexOf('b.copiar && typeof'), 'el servidor copia solo entre códigos válidos, limpia de nuevo y la marca como corregida (solo administradores)');
    const pub = C.publicable([{c: 'A1', n: 'Uno', cat: 'otros', st: 1}, {c: 'B2', n: 'Dos', cat: 'otros', st: 1}, {c: 'C3', n: 'Tres', cat: 'otros', st: 1}], {}, {slug: 'total'}, {A1: {f: 1800000000000}, C3: {x: 5}});
    ok(pub.p.filter((p) => p.c === 'A1')[0].f === (1800000000000).toString(36) && !pub.p.filter((p) => p.c === 'C3')[0].f && !pub.p.filter((p) => p.c === 'B2')[0].f, 'al publicar, cada producto con ficha lleva su versión (y los demás nada)');
    ok(!C.publicable([{c: 'A1', n: 'Uno', cat: 'otros', st: 1}], {}, {slug: 'total'}).p[0].f, 'sin fichas, el catálogo publicado no cambia');
    const src = E.leerReal('panel/config/catalogo.js');
    ok(/data-tab="fichas">📄<br>Fichas/.test(src) && /publicable\(_v\.items, _v\.fotos, m, _v\.fichas\)/.test(src) && /N\.fsGet\(N\.RAIZ \+ '\/catalogoFichas'\)/.test(src), 'pestaña Fichas, lee la hoja de control y publica con versión');
    ok(/data-fi="abrir" data-c="' \+ _esc\(it\.c\) \+ '">📄 Ficha técnica/.test(src), 'desde el editor del producto se abre su ficha');
    ok(/global\.Shalom\.modulo\('fichas'\)/.test(src) && /'fichas': \d+\}/.test(E.leerReal('panel/shalom/shalom.js')), 'el módulo de fichas se carga solo cuando se usa');
    const fs = E.leerReal('panel/config/fichas.js');
    ok(/catalogoFichas'/.test(fs) && /_N\(\)\.autorizar\(\)/.test(fs) && !/fsPatch|_subirArchivo/.test(fs), 'todo se guarda a través del servidor, que vuelve a limpiar');
  }

  bloque('Fichas en la tienda');
  {
    const w = {document: {getElementById: () => null}, localStorage: {getItem: () => ''}};
    let pedidos = 0;
    w.fetch = async (u) => { pedidos++; return {ok: true, json: async () => /BAD/.test(u) ? {x: 1} : {e: [['Potencia', '7 HP'], ['Material', 'Acero inoxidable de alta calidad'], ['Caudal', '9.5 l/min'], ['Peso', '29 kg'], ['Voltaje', '220 V']], ap: 'Uso <b>x</b>', ac: ['Pistola', '<i>x</i>'], me: '1x2 cm', re: 'Ten cuidado', ob: '', ex: [['Garantía', '6 meses']], mod: 'M1', ma: 'TOTAL'}}; };
    vm.runInNewContext(E.leerReal('cliente/tienda.js'), {window: w, Date, setTimeout, clearTimeout, URL, encodeURIComponent});
    const T = w.Tienda;
    ok(T.urlFicha({c: 'TGT250206', f: 'mxk1'}) === 'https://firebasestorage.googleapis.com/v0/b/total-tools-24ce8.firebasestorage.app/o/catalogo%2Ffichas%2FTGT250206.json?alt=media&v=mxk1', 'lee la ficha directo de tu almacén, con su versión');
    ok(T.urlFicha({c: 'TGT250206'}) === '' && T.urlFicha({c: '../x', f: 'a'}) === '' && T.urlFicha({c: 'A1', f: 'a&b=1'}) === '', 'sin ficha o con datos raros no pide nada');
    const f = await T.leerFicha({c: 'A1', f: 'v1'});
    await T.leerFicha({c: 'A1', f: 'v1'});
    ok(f && pedidos === 1, 'cada ficha se baja una sola vez');
    ok((await T.leerFicha({c: 'BAD1', f: 'v1'})) === null && (await T.leerFicha({c: 'A1'})) === null, 'algo que no es una ficha se ignora');
    ok(T.datosClave(null, {x: '20 V|8.5 m3/min|x|y'}).join() === '20 V,8.5 m3/min,x', 'los datos clave publicados se usan sin bajar la ficha');
    const pr = [{c: 'SOP1', n: 'Sopladora', x: '20 V|8.5 m3/min'}, {c: 'TAL1', n: 'Taladro 220 V'}, {c: 'DIS1', n: 'Disco', x: '115 mm'}];
    ok(T.buscar(pr, 'sopladora 20v')[0].c === 'SOP1' && T.buscar(pr, '20v').map((x) => x.c).join() === 'SOP1' && T.buscar(pr, 'disco 115 mm')[0].c === 'DIS1' && T.buscar(pr, '8.5 m3')[0].c === 'SOP1', 'el buscador entiende datos técnicos («20v», «115 mm»)');
    const src = E.leerReal('cliente/tienda.js');
    ok(/id="tdFicha" class="td-ficha" aria-labelledby="tdFichaT" tabindex="-1"/.test(src) && /_pintarFicha\(p\);/.test(src) && /if\(_v\.prod !== p\) return;\s*if\(!r\) return falla\(\);/.test(src) && /\}, falla\);/.test(src), 'la ficha se pinta al abrir el producto, solo si sigue abierto');
    ok(!/tdInfo|td-info-c|data-cerrar-info/.test(src + E.leerReal('tienda.html') + E.leerReal('cliente/tienda.css')) && /if\(b\.hasAttribute\('data-info'\)\) return irAFicha\(\);/.test(src), 'sin capa encima: el ⓘ y «Ver ficha técnica» llevan a la ficha de la misma página');
    ok(/behavior: _reducido\(\) \? 'auto' : 'smooth'/.test(src) && /@keyframes td-resalta\{0%\{opacity:0\}25%\{opacity:1\}100%\{opacity:0\}\}/.test(E.leerReal('cliente/tienda.css')), 'el viaje es suave (salvo si pides menos movimiento) y la ficha se ilumina un instante solo con opacidad');
    ok(/p\.f \? '<button type="button" class="td-info-btn" data-info/.test(src) && /\(p\.f \|\| p\.d \? '<button type="button" class="td-pildora sec td-solo-cel" data-info>' \+ \(p\.f \? 'Ver ficha técnica' : 'Ver descripción'\)/.test(src), 'el botón solo aparece si hay algo que mostrar, con el nombre correcto');
    ok(/sinFichaHtml\('Pronto agregaremos la ficha técnica de este producto\.'\)/.test(src) && /No pudimos cargar la ficha técnica ahora/.test(src) && /data-preguntar>Pregúntanos lo que necesites/.test(src), 'sin ficha o sin conexión, ofrece preguntar (nunca queda vacío)');
    ok(/if\(!o \|\| !\(o\.n > 0\) \|\| !\(o\.pr > 0\) \|\| o\.pr > 5\) return '';/.test(src) && /' clientes calificaron'\) \+ ' la tienda<\/span>/.test(src), 'las estrellas solo salen con opiniones reales y dicen que son de la tienda');
    ok(/tienda-3d\.js\?v=7/.test(src) && /tienda-asesor\.js\?v=3/.test(src) && /tienda-ficha\.js\?v=2/.test(src) && /tienda\.js\?v=3/.test(E.leerReal('tienda.html')) && /tienda\.css\?v=3/.test(E.leerReal('tienda.html')), 'versiones nuevas para que el navegador no use las viejas');
    const t3 = E.leerReal('cliente/tienda-3d.js');
    ok(/Td\.fichaCompleta\(p\)\.then/.test(t3) && /if\(!r \|\| !_r \|\| !_r\.viendo \|\| _r\.viendo\.p !== p\) return;/.test(t3) && /Td\.fichaHtml\(r\.f, p, true\)/.test(t3) && /opinionesHtml/.test(t3), 'la tienda 3D muestra la misma ficha (compacta) y las estrellas');
  }

  bloque('Fichas: cómo se ven');
  {
    const w = {};
    vm.runInNewContext(E.leerReal('cliente/tienda-ficha.js'), {window: w});
    const V = w.FichaVista;
    const S = require('../functions/catalogoFichas.js');
    const f = {e: [['Potencia', '7 HP'], ['Material', 'Acero <b>inox</b>'], ['Caudal', '9.5 l/min'], ['Peso', '29 kg'], ['Voltaje', '220 V']], ap: 'Uso <b>x</b>', ac: ['Pistola', '<i>x</i>'], me: '1x2 cm', pe: '3 kg', re: 'Ten cuidado', ob: '', ex: [['Garantía', '6 meses']], mod: 'M1', ma: 'TOTAL', sku: '999'};
    const h = V.html(f, {codigo: 'A1', nombre: 'Lavadora'});
    ok(!/<b>|<i>/.test(h) && /Uso &lt;b&gt;x/.test(h) && /Acero &lt;b&gt;inox/.test(h), 'todo el texto de la ficha se escapa');
    ok(/<h3 class="tf-t">Especificaciones<\/h3><dl class="tf-tabla">/.test(h) && (h.match(/class="tf-f"/g) || []).length === 5 && !/data-tfver/.test(h), 'tabla de especificaciones (con 5 filas no hace falta «Ver todas»)');
    ok(h.indexOf('Para qué sirve') < h.indexOf('Especificaciones') && /<h3>Incluye<\/h3><ul class="tf-chips"><li>Pistola<\/li>/.test(h) && /<h3>Para el envío<\/h3><p class="td-mono">Caja 1x2 cm · 3 kg<\/p>/.test(h), 'primero para qué sirve; luego incluye y caja para el envío');
    ok(/<summary>Recomendaciones<\/summary>/.test(h) && !/<summary>Observaciones/.test(h) && /<summary>Garantía<\/summary>/.test(h), 'recomendaciones y otras secciones plegadas (las vacías no salen)');
    ok(/Modelo M1 · Marca TOTAL · Datos del fabricante/.test(h) && !/999|SKU/.test(h), 'abajo modelo, marca y que son datos del fabricante; el SKU interno no se muestra');
    ok(V.html(null) === '' && !/tf-tabla|<h3>/.test(V.html({e: []})), 'sin ficha no muestra nada');
    ok(/data-tfpreguntar="A1"/.test(h) && /data-tfcompartir="A1"/.test(h) && !/data-tfpreguntar/.test(V.html(f, {acciones: false})), 'botones para preguntar y compartir (no en la vista previa del panel)');
    const larga = {e: Array.from({length: 17}, (_, i) => ['Dato ' + i, i + ' cm'])};
    const hl = V.html(larga);
    ok((hl.match(/data-tfoculta/g) || []).length === 9 && !/data-tfver/.test(V.html({e: larga.e.slice(0, 8)})) && /data-tfver data-n="9"/.test(V.html({e: larga.e.slice(0, 9)})) && /data-tfver data-n="17" aria-expanded="false">Ver las 17</.test(hl), 'con 17 filas muestra 8 y el botón «Ver las 17»');
    ok(/data-tfterm aria-expanded="false" aria-controls="(tf\d+d0)">Potencia<\/button>/.test(h) && /<dd class="tf-def" id="tf\d+d0" hidden>HP: /.test(h) && !/data-tfterm[^>]*>Material</.test(h), 'las palabras técnicas se explican al tocarlas (y las comunes no)');
    ok(V.explicar('Presión', '235 bar').indexOf('bar') === 0 && V.explicar('Velocidad', '3000 rpm').indexOf('rpm') === 0 && V.explicar('Batería', '4 Ah').indexOf('Ah') === 0 && V.explicar('Color', 'Rojo') === '', 'glosario: bar, rpm, Ah y nada para lo obvio');
    const ap = 'Ideal para limpiar autos, patios y fachadas con agua a presión. Además sirve para piscinas y paredes con moho.';
    ok(V.primeraFrase(ap) === 'Ideal para limpiar autos, patios y fachadas con agua a presión.' && V.primeraFrase('Corta.') === 'Corta.' && V.primeraFrase('Muy buena herramienta. Esta es una frase larga para el corte. Otra.') === 'Muy buena herramienta. Esta es una frase larga para el corte.', 'para qué sirve: la primera frase y «Leer más»');
    ok(/data-tfresto>[^<]*Además sirve/.test(V.html({e: [], ap: ap})) && /data-tfmas/.test(V.html({e: [], ap: ap})), 'el resto del texto queda a un toque');
    const prods = [{c: 'TFBLI2001', n: 'Batería', t: 'https://firebasestorage.googleapis.com/x.png'}, {c: 'TFBLI2002', n: 'Batería 2'}, {c: 'TFYO999', n: 'Yo'}, {c: 'TFPESO1', n: 'Otro'}];
    const fc = {e: [['Baterías compatibles', 'TFBLI2001/TFBLI2002/ZZNOEXISTE/TFYO999'], ['Peso', 'TFPESO1']]};
    const comp = V.compatibles(fc, prods, 'TFYO999');
    ok(comp.length === 2 && comp[0].c === 'TFBLI2001' && comp[1].c === 'TFBLI2002', 'funciona con: solo los códigos que están en tu catálogo (y no el mismo producto)');
    const hc = V.html(fc, {productos: prods, codigo: 'A1'});
    ok(/<h3>Compatible con<\/h3>/.test(hc) && /<b>Según el fabricante<\/b> <span>Códigos que indica su ficha técnica<\/span>/.test(hc) && /data-tfir="TFBLI2001" aria-label="Ver Batería"><img src="https:\/\/firebasestorage/.test(hc) && /data-tfir="TFBLI2002"[^>]*><span class="tf-sin/.test(hc), 'cada compatible es una mini tarjeta que se puede tocar');
    ok(!/Funciona con/.test(V.html(fc, {productos: [], codigo: 'A1'})) && V.compatibles({e: [['Compatibilidad', Array.from({length: 20}, (_, i) => 'TFB' + (1000 + i)).join(' ')]]}, Array.from({length: 20}, (_, i) => ({c: 'TFB' + (1000 + i)}))).length === 8, 'sin compatibles en el catálogo no sale; y como máximo 8');
    ok(!/<img src="j/.test(V.html(fc, {productos: [{c: 'TFBLI2001', t: 'javascript:alert(1)'}]})), 'las fotos solo vienen de tu almacén');
    const am = {e: [['Voltaje', '20 V'], ['Diámetro de disco', '115 mm'], ['Rosa de husillo', 'M14'], ['Motor', 'Sin carbones'], ['Incluye disco', 'No'], ['Batería y cargador', 'Se venden por separado']]};
    const cat = [{c: 'TAGLI27153', n: 'Amoladora 20V'}, {c: 'TAGLI271532', n: 'Amoladora 20V con 2 baterias y cargador'}, {c: 'TAGLI27153999', n: 'Amoladora 20V con bateria (otra)'}, {c: 'TFBLI20011', n: 'Bateria 20v 2 amp'}, {c: 'TFBLI20021', n: 'Bateria 20v 4 amp'}, {c: 'TFBLI42201', n: 'Batería 42V 2.0 Amp'}, {c: 'TBLI2008', n: 'PISTOLA CALOR 20V 30-580C'}, {c: 'TFCLI2001', n: 'Cargador de batería 20v 2A'}, {c: 'TAC061151', n: 'Disco de diamante 115 mm'}, {c: 'TAC1010115', n: 'Kit x 10 Disco corte METAL 4 1/2" X 1mm'}, {c: 'TAC1251', n: 'Disco 125 mm'}];
    ok(V.noIncluye(am) === 'No incluye disco, batería ni cargador' && V.noIncluye({e: [['Batería y cargador', 'Incluidos']]}) === '' && V.noIncluye(null) === '', '«No incluye» se arma solo con lo que dice la ficha');
    const gr = V.gruposCompatibles(am, cat, 'TAGLI27153', 'Amoladora 20V');
    const gt = (t) => (gr.find((g) => g.titulo === t) || {items: []}).items.map((x) => x.c).join();
    ok(gt('La misma herramienta con batería') === 'TAGLI271532', 'la versión con batería: mismo código y hasta 2 caracteres más (no otros parecidos)');
    ok(gt('Baterías de 20 V') === 'TFBLI20011,TFBLI20021' && gt('Cargadores de 20 V') === 'TFCLI2001', 'baterías y cargadores del mismo voltaje (no la de 42 V ni una pistola de calor de 20 V)');
    ok(gt('Discos de 115 mm') === 'TAC061151,TAC1010115', 'discos de la misma medida en mm o en pulgadas (no los de 125 mm)');
    ok(!V.gruposCompatibles({e: [['Diámetro de disco', '115 mm'], ['Incluye disco', 'Sí']]}, cat, 'X1', 'Amoladora').some((g) => /Discos/.test(g.titulo)), 'si ya trae disco, no ofrece discos');
    ok(!/Contenido del set/.test(V.html({e: [['1 pc ABC12', 'Hoja'], ['Material', 'Acero']]})), 'una sola fila con cantidad no es un set');
    ok(gr.every((g) => /se compran aparte|ficha técnica|lista para usar/.test(g.porque)) && V.gruposCompatibles({e: [['Voltaje', '20 V']]}, cat, 'X1', 'Llave').length === 0, 'cada grupo dice por qué; sin necesidad no sugiere nada');
    ok(V.gruposCompatibles(am, cat, 'TFBLI20011', 'Bateria 20v 2 amp').every((g) => !/^Baterías/.test(g.titulo)), 'a una batería no le sugiere otras baterías');
    const set = {e: [['1 pc 127D', 'Hoja para cortar aluminio'], ['2 pcs JBT118B', 'Hojas para cortar metal'], ['4 pcs JBT111C', 'Madera']]};
    const hs = V.html(set);
    ok(/<h3>Contenido del set \(7 piezas\)<\/h3>/.test(hs) && /<b class="td-mono">2 ×<\/b> <span class="td-mono">JBT118B<\/span> — Hojas para cortar metal/.test(hs) && !/tf-tabla/.test(hs), 'los juegos muestran «Contenido del set» con cantidades y total');
    const ha = V.html(am, {productos: cat, codigo: 'TAGLI27153', nombre: 'Amoladora 20V'});
    ok(/>Rosca de husillo</.test(ha) && !/Rosa de husillo/.test(ha) && /M14 \/ M10/.test(ha) && /Sin carbones \(brushless\)/.test(ha), 'corrige errores de Safari y explica M14 y «sin carbones»');
    const hcod = V.html({e: [['Compatibilidad', 'TFBLI20011 / ZZNOESTA1']]}, {productos: cat, codigo: 'A1'});
    ok(/<button type="button" class="tf-cod" data-tfir="TFBLI20011" aria-label="Ver Bateria 20v 2 amp">TFBLI20011<\/button> \/ ZZNOESTA1/.test(hcod), 'los códigos que vendes se pueden tocar dentro del texto');
    ok(V.explicar('Batería', 'TABLESS').indexOf('TABLESS') === 0 && V.explicar('Hoja', 'HSS').indexOf('HSS') === 0, 'glosario: TABLESS y HSS/HCS');
    const tsrc = E.leerReal('cliente/tienda.js');
    ok(/<p id="tdNoInc" class="td-noinc" hidden><\/p>/.test(tsrc) && /data-vercompat>ver compatibles<\/button>/.test(tsrc), 'junto a la compra: «No incluye…» con enlace a los compatibles');
    ok(!/tdBarraPc|td-barra-pc|agregar-pc/.test(tsrc) && /'<\/section>' \+\n      '<section id="tdFicha" class="td-ficha"/.test(tsrc) && /'<\/div><\/section><\/div>' \+\n      \(rel\.length/.test(tsrc), 'computadora: la ficha va debajo de la foto y la columna de compra queda fija al costado (sin barra repetida arriba)');
    const tcss = E.leerReal('cliente/tienda.css');
    ok(/\.td-prod-g>\.td-compra\{grid-column:3;grid-row:1\/3\}/.test(tcss) && /\.td-prod-g>\.td-ficha\{grid-column:2;grid-row:2;/.test(tcss) && /\.td-compra\{position:sticky;top:64px;align-self:start;padding:86px 0 40px\}/.test(tcss) && /\.td-info-btn\{display:block;position:sticky;top:150px;[^}]*margin-top:86px\}/.test(tcss), 'la columna de compra ocupa todo el alto de la foto y la ficha, se queda a la vista y arranca en la misma línea que la ⓘ');
    const tx = V.textoCompartir(larga, 'Lavadora', 'A1', 'https://x/y');
    ok(/^\*Lavadora\* \(A1\)\n• Dato 0: 0 cm/.test(tx) && (tx.match(/• /g) || []).length === 12 && /https:\/\/x\/y$/.test(tx), 'compartir: nombre, código, hasta 12 datos y el link');
    ok(/Incluye: Pistola/.test(V.textoCompartir(f, 'L', 'A1')) && /Caja: 1x2 cm · 3 kg/.test(V.textoCompartir(f, 'L', 'A1')), 'compartir incluye accesorios y caja');
    ok(V.responder(f, '¿Cuánto pesa?') === 'Pesa 29 kg. Con caja: 3 kg.' && V.responder(f, 'que incluye') === 'Incluye: Pistola, <i>x</i>.' && V.responder({e: []}, 'qué trae') === 'Viene sin accesorios.', 'Toby responde peso e incluye');
    ok(V.responder(fc, '¿Qué batería es compatible?').indexOf('Baterías compatibles: TFBLI2001') === 0 && V.responder(f, 'para que sirve') === 'Uso <b>x</b>' && V.responder(f, 'caudal') === 'Caudal: 9.5 l/min.' && V.responder(f, 'tienen taladros') === '' && V.responder({e: [['Ancho de hoja', '5 cm']]}, 'tienen algo de oferta') === '' && V.responder(null, 'peso') === '', 'Toby responde compatibles, para qué sirve, un dato puntual, y calla si no sabe');
    ok(V.responder({e: [], me: '10x5 cm'}, 'cuánto mide') === 'La caja mide 10x5 cm.' && V.responder({e: [], pe: '2 kg', me: '1x1'}, 'peso') === 'Con caja pesa 2 kg y mide 1x1.', 'Toby usa la caja si no hay otro dato');
    const casos = [f, larga, fc, {e: [['Cantidad', '4 pzs'], ['Tamaño', '7" (180 mm)'], ['Velocidad', '3000 rpm'], ['Presión', '? 20 bar']]}, {e: [['Color', 'Rojo']]}];
    ok(casos.every((c) => V.claves(c).join('|') === S.claves(c).join('|')), 'la tienda y el servidor eligen los mismos datos clave');
    ok(V.claves(casos[3]).join() === '3000 rpm,7" (180 mm),4 pzs' && V.claves(f).join() === '7 HP,9.5 l/min,29 kg', 'datos clave por importancia (potencia/voltaje, presión, caudal…) y sin símbolos rotos');
    const css = E.leerReal('cliente/tienda-ficha.js');
    ok(/prefers-reduced-motion:reduce\)\{\.tf>\*\{animation:none\}/.test(css) && /@keyframes tf-in\{from\{opacity:0;transform:translateY\(6px\)\}to\{opacity:1;transform:none\}\}/.test(css) && /animation:tf-in \.24s/.test(css), 'aparición suave de 0,24 s solo con opacidad y movimiento, y se apaga si pides menos movimiento');
    ok(/min-height:44px/.test(css) && /\.tf-term:focus-visible/.test(css) && !/#[0-9a-f]{3,6}\b/i.test(css), 'botones grandes, foco visible y sin colores escritos a mano');
  }

  bloque('Chat que crece con la conversación y costado que acompaña (PC)');
  {
    const as = E.leerReal('cliente/tienda-asesor.js'), ex = E.leerReal('cliente/tienda-extra.css'), tc = E.leerReal('cliente/tienda.css'), fv = E.leerReal('cliente/tienda-ficha.js');
    ok(/height:auto;max-height:min\(720px,calc\(100vh - 90px\)\)/.test(ex) && /\.as-msgs\{flex:1 1 auto;min-height:0;position:relative;/.test(ex) && !/height:min\(560px/.test(ex), 'el chat mide lo que necesita y crece hasta un tope, luego se desplaza por dentro');
    ok(/height:100dvh;max-height:none;border-radius:0\}\.as-grande-btn\{display:none\}/.test(ex), 'en celular sigue en pantalla completa y sin botón de agrandar');
    ok(/if\(quien === 'yo'\)\{ _a\.ancla = d; _a\.anclaT = Date\.now\(\); \}/.test(as) && /m\.scrollTop = Math\.min\(m\.scrollHeight - m\.clientHeight, y\.offsetTop - 8\);/.test(as) && /Date\.now\(\) - _a\.anclaT < 10000/.test(as), 'al responder, se ve tu pregunta y el inicio de la respuesta (no el final cortado)');
    ok(/data-asgrande aria-pressed="false" aria-label="Agrandar chat" title="Agrandar chat"/.test(as) && /var t = si \? 'Achicar chat' : 'Agrandar chat';/.test(as) && /_ss\('td_chat_grande', si \? '1' : '0'\)/.test(as) && /\.as-chat\.as-grande\{height:min\(900px,calc\(100vh - 90px\)\);max-height:none\}/.test(ex), 'botón Agrandar/Achicar con nombre, recordado en la visita y ajustado a la ventana');
    ok(/if\(natural <= libre \|\| libre >= 420\)\{ if\(natural > libre\) c\.style\.maxHeight = libre \+ 'px'; return; \}/.test(as) && /c\.style\.right = Math\.round\(global\.innerWidth - r\.left \+ 12\) \+ 'px';/.test(as) && /global\.addEventListener\('resize', _acomodar\);/.test(as), 'el chat no tapa «Agregar»: se queda debajo o se corre a un lado');
    ok(/@media \(min-width:521px\) and \(prefers-reduced-motion:no-preference\)\{\.as-msg\{animation:as-entra 200ms/.test(ex) && /@keyframes as-entra\{from\{opacity:0;transform:translateY\(8px\)\}to\{opacity:1;transform:none\}\}/.test(ex) && !/transition:right/.test(ex), 'los mensajes entran suaves solo con movimiento y transparencia');
    ok(/var mini = pc && !!im && im\.getBoundingClientRect\(\)\.bottom < 200;/.test(fv) && /i\.src = im\.currentSrc \|\| im\.src;/.test(fv) && /\.td-mini-on \.td-mini\{opacity:1;transform:none\}/.test(tc), 'cuando la foto sale de la vista, la compra muestra una miniatura junto al nombre');
    ok(/g\.classList\.toggle\('td-sin-i', pc && !!ib && !!fi && fi\.getBoundingClientRect\(\)\.top < ib\.getBoundingClientRect\(\)\.bottom \+ 24\);/.test(fv) && /\.td-sin-i>\.td-info-btn\{opacity:0;transform:scale\(\.85\);visibility:hidden;pointer-events:none;/.test(tc), 'la ⓘ se despide al llegar a la ficha y vuelve al subir');
    ok(/\.td-prod-cab::after\{content:"";position:absolute;left:0;right:0;top:100%;height:24px;background:linear-gradient\(var\(--blanco\),transparent\)/.test(tc) && /@media \(prefers-reduced-motion:reduce\)\{\.td-compra \.td-mini,\.td-prod-g>\.td-info-btn\{transition:none\}\}/.test(tc), 'la foto pasa bajo el encabezado con un degradado suave y nada anima con menos movimiento');
  }
};

