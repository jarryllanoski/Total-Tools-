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
    ok(/2 de 5 productos con ficha técnica/.test(tab) && /1 corregidas a mano · 1 no están en Safari · 1 por buscar/.test(tab), 'la pestaña muestra cuántas hay');
    ok(/data-fi="traer"/.test(tab) && /data-fi="traer20"/.test(tab) && /data-fi="borrar"/.test(tab) && /solo el texto/.test(tab) && /No se guardan imágenes ni el PDF/.test(tab), 'botones traer, probar 20 y borrar, y aviso de que es solo texto');
    C._v.items = [{c: 'X<1', n: '<img src=x onerror=alert(1)>'}]; C._v.fichas = {};
    ok(!/<img/.test(Fi.tabHtml()), 'escapa códigos y nombres');
    Fi._f.edit = {c: 'A1', f: {n: 'Lavadora <b>', sku: '1', mod: 'M', e: [['Potencia', '"7 HP"']], ap: '<script>', re: '', ob: '', ex: [], me: '', pe: '', em: '', ma: 'TOTAL', ac: ['Pistola']}};
    const ed = Fi.editorHtml();
    ok(!/<script>|Lavadora <b>/.test(ed) && /Lavadora &amp;lt;b&amp;gt;|Lavadora &lt;b&gt;/.test(ed) && /value="&quot;7 HP&quot;"/.test(ed), 'el editor escapa todo lo que muestra');
    ok(/data-fi="guardar"/.test(ed) && /data-fi="retraer"/.test(ed) && /data-fi="filamas"/.test(ed) && /aria-label="Quitar fila 1" title="Quitar fila"/.test(ed), 'guardar, volver a traer, agregar y quitar filas (con nombre accesible)');
    Fi._f.edit = null;
    const pub = C.publicable([{c: 'A1', n: 'Uno', cat: 'otros', st: 1}, {c: 'B2', n: 'Dos', cat: 'otros', st: 1}, {c: 'C3', n: 'Tres', cat: 'otros', st: 1}], {}, {slug: 'total'}, {A1: {f: 1800000000000}, C3: {x: 5}});
    ok(pub.p.filter((p) => p.c === 'A1')[0].f === (1800000000000).toString(36) && !pub.p.filter((p) => p.c === 'C3')[0].f && !pub.p.filter((p) => p.c === 'B2')[0].f, 'al publicar, cada producto con ficha lleva su versión (y los demás nada)');
    ok(!C.publicable([{c: 'A1', n: 'Uno', cat: 'otros', st: 1}], {}, {slug: 'total'}).p[0].f, 'sin fichas, el catálogo publicado no cambia');
    const src = E.leerReal('panel/config/catalogo.js');
    ok(/data-tab="fichas">📄<br>Fichas/.test(src) && /publicable\(_v\.items, _v\.fotos, m, _v\.fichas\)/.test(src) && /N\.fsGet\(N\.RAIZ \+ '\/catalogoFichas'\)/.test(src), 'pestaña Fichas, lee la hoja de control y publica con versión');
    ok(/data-fi="abrir" data-c="' \+ _esc\(it\.c\) \+ '">📄 Ficha técnica/.test(src), 'desde el editor del producto se abre su ficha');
    ok(/global\.Shalom\.modulo\('fichas'\)/.test(src) && /'fichas': 1\}/.test(E.leerReal('panel/shalom/shalom.js')), 'el módulo de fichas se carga solo cuando se usa');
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
    ok(T.datosClave(f).join() === '7 HP,9.5 l/min,29 kg', 'los 3 datos clave: valores cortos con número');
    const h = T.fichaHtml(f);
    ok(!/<b>x/.test(h) && /Uso &lt;b&gt;x/.test(h) && !/<i>/.test(h), 'todo el texto de la ficha se escapa');
    ok(/<h2 class="tf-t">Ficha técnica<\/h2><dl class="tf-tabla">/.test(h) && (h.match(/class="tf-f"/g) || []).length === 5, 'tabla de especificaciones');
    ok(/<h3>Para qué sirve<\/h3>/.test(h) && /<h3>Incluye<\/h3><ul class="tf-chips"><li>Pistola<\/li>/.test(h) && /<h3>Caja<\/h3><p class="td-mono">1x2 cm<\/p>/.test(h), 'para qué sirve, incluye y caja');
    ok(/<summary>Recomendaciones<\/summary>/.test(h) && !/<summary>Observaciones/.test(h) && /<summary>Garantía<\/summary>/.test(h), 'recomendaciones y otras secciones plegadas (las vacías no salen)');
    ok(/Modelo M1 · Marca TOTAL/.test(h) && !/SKU/.test(h), 'abajo modelo y marca; el SKU interno no se muestra');
    ok(T.fichaHtml(null) === '' && T.fichaHtml({e: []}) === '<div class="tf"></div>', 'sin ficha no muestra nada');
    const src = E.leerReal('cliente/tienda.js');
    ok(/id="tdFicha" class="td-ficha" aria-label="Ficha técnica" hidden/.test(src) && /_pintarFicha\(p\);/.test(src) && /if\(!f \|\| _v\.prod !== p\) return;/.test(src), 'la ficha se pinta al abrir el producto, solo si sigue abierto');
    ok(/tienda-3d\.js\?v=6/.test(src) && /tienda\.js\?v=2/.test(E.leerReal('tienda.html')) && /tienda\.css\?v=2/.test(E.leerReal('tienda.html')), 'versiones nuevas para que el navegador no use las viejas');
    const t3 = E.leerReal('cliente/tienda-3d.js');
    ok(/Td\.leerFicha\(p\)\.then/.test(t3) && /if\(!f \|\| !_r\.viendo \|\| _r\.viendo\.p !== p\) return;/.test(t3) && /Td\.fichaHtml\(f\)/.test(t3), 'la tienda 3D muestra la misma ficha en el panel de vidrio');
  }
};
