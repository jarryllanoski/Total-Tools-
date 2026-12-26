'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function cargar(extra) {
  const w = Object.assign({document: {getElementById: () => null}, localStorage: {getItem: () => null, setItem() {}}}, extra || {});
  vm.runInNewContext(E.leerReal('panel/config/inventario.js'), {window: w, Date, setTimeout, clearTimeout, setInterval, clearInterval});
  return {I: w.Inventario, w};
}

const AOA = [
  ['DEMO - Inventario de cierre'], [], ['Códigos únicos', 3],
  ['Código TOTAL', 'Producto / nombre', 'Proveedor(es)', 'Código SFR', 'Ubicación', 'Stock sistema', 'Conteo físico', 'Diferencia', 'Costo aplicado (S/)', 'Valor stock (S/)', 'Estado'],
  ['TXBOX101', 'Caja demo 16"', 'SFR / FRANK', '99001', '', 5, '', '', 'S/  25.32', '', 'PENDIENTE'],
  ['txdri20', 'Taladro demo 20V', 'SFR', '', 'A1', '', '', '', 150.5, '', 'PENDIENTE'],
  ['TXCAB1.1', 'Cable demo', 'FRANK', '', '', '', '', '', 'S/ 1,250.00', '', 'PENDIENTE'],
  ['TXBOX101', 'Repetido', '', '', '', '', '', '', '', '', ''],
  ['', 'fila vacía'], ['SOLO TEXTO', 'sin números'],
];

module.exports = async ({bloque, ok}) => {
  const {I} = cargar();
  const r = I.leerExcel(AOA);

  bloque('Inventario: leer tu Excel');
  {
    ok(r.items.length === 3 && r.items[1].c === 'TXDRI20' && r.items[0].n === 'Caja demo 16"' && r.items[0].p === 'SFR / FRANK' && r.items[0].s === '99001', 'encuentra la cabecera y lee código, nombre, proveedor y código SFR');
    ok(r.items[0].costo === 25.32 && r.items[2].costo === 1250 && r.items[1].costo === 150.5 && r.items[0].k === 5 && r.items[1].u === 'A1', 'costo en soles (S/ 25.32, 1,250.00), stock del sistema y ubicación');
    ok(r.repetidos.join() === 'TXBOX101' && r.raros.join() === 'TXCAB1.1', 'avisa repetidos y códigos con forma rara; ignora filas vacías o sin código');
    ok(I.leerExcel([['nada'], ['x', 'y']]).error && I.leerExcel(null).items.length === 0, 'sin columna «Código»: lo dice');
    const t = I.aTexto(r.items);
    ok(JSON.stringify(I.deTexto(t)) === JSON.stringify(r.items) && I.aTexto([{c: 'A1\tB', n: 'x\ny'}]).indexOf('\n') < 0, 'se guarda como texto compacto y vuelve igual (sin romperse con tabs o saltos)');
  }

  bloque('Inventario: encontrar el producto');
  {
    const ind = I.indice(r.items);
    ok(I.buscar('txbox101', r.items)[0].c === 'TXBOX101' && I.buscar('TXBO', r.items)[0].c === 'TXBOX101' && I.buscar('taladro', r.items)[0].c === 'TXDRI20', 'por código completo, por inicio o por nombre');
    ok(I.buscar('ZZZZ99', r.items).length === 0 && I.buscar('', r.items).length === 0, 'lo que no existe: nada');
    ok(I.resolverTexto('16" STACKABLE TOOL BOX\nTXBOX101\n6 932584 806669', ind).it.c === 'TXBOX101', 'etiqueta leída por la cámara: encuentra el código');
    const p = I.resolverTexto('TX8OX1O1', ind);
    ok(p && p.it.c === 'TXBOX101' && p.exacto === false, 'aunque confunda letras (8/B, O/0), y avisa que revises');
    ok(I.resolverTexto('MADE IN CHINA TQ99999', ind) === null, 'si no está en el inventario: no inventa');
  }

  bloque('Inventario: contar sin errores');
  {
    ok(!I.validar('', 'contar').ok && !I.validar('-2', 'contar').ok && !I.validar('abc', 'contar').ok, 'cantidad vacía, negativa o con letras: no deja');
    ok(/0 \(no hay stock/.test(I.validar('0', 'contar').confirmar) && !I.validar('0', 'sumar').ok, '0 pide confirmar; sumar 0 no tiene sentido');
    ok(/250 unidades/.test(I.validar('250', 'contar').confirmar) && I.validar('3', 'contar').ok && !I.validar('3', 'contar').confirmar, 'más de 200 pide confirmar; lo normal pasa directo');
    const it = r.items[0];
    const x1 = I.nuevoConteo(it, null, 2, 'contar', 'ana', 'A3', 'cel-1', 100);
    ok(x1.mov.a === 'contar' && x1.mov.antes === 0 && x1.mov.despues === 2 && x1.local.n === 2 && x1.conteo.u === 'ana' && x1.conteo.ubic === 'A3' && x1.modo === 'reemplazar', 'primer conteo: guarda quién, dónde y cuánto');
    const x2 = I.nuevoConteo(it, x1.local, 3, 'sumar', 'luis', 'A3', 'pc-2', 200);
    ok(x2.mov.a === 'sumar' && x2.mov.antes === 2 && x2.mov.despues === 5 && x2.conteo.n === 3 && x2.modo === 'sumar', 'sumar: la nube suma 3 (aunque otro equipo haya contado a la vez) y el historial dice 2 → 5');
    const x3 = I.nuevoConteo(it, x2.local, 4, 'reemplazar', 'ana', 'B1', 'cel-1', 300);
    ok(x3.mov.a === 'reemplazar' && x3.mov.antes === 5 && x3.conteo.n === 4, 'reemplazar: corrige a 4 y queda 5 → 4');
    const fu = I.nuevoConteo({c: 'TQ99999', fuera: true}, null, 1, 'contar', 'ana', '', 'cel', 1);
    ok(fu.mov.a === 'nuevo' && fu.conteo.fuera === true, 'lo que no estaba en la lista se anota aparte, marcado');
    const cs = {};
    I.aplicar(cs, x2.local); I.aplicar(cs, x1.local);
    ok(cs.TXB0X101.n === 5, 'si llegan desordenados, gana el más reciente');
  }

  bloque('Inventario: resumen y Excel');
  {
    const cs = {};
    I.aplicar(cs, {c: 'TXBOX101', n: 3, u: 'ana', ubic: 'A3', t: 1});
    I.aplicar(cs, {c: 'TXDRI20', n: 0, u: 'luis', ubic: 'A1', t: 2});
    I.aplicar(cs, {c: 'TQ99999', n: 2, u: 'ana', t: 3, fuera: true});
    const s = I.resumen(r.items, cs);
    ok(s.total === 3 && s.contados === 2 && s.pendientes === 1 && s.pct === 66.7 && s.unidades === 3 && s.ceros === 1, 'avance, contados, pendientes, unidades y productos en 0');
    ok(s.valor === 75.96, 'valor del inventario contado con tus costos (3 × 25.32)');
    ok(s.porUbic.A3 === 1 && s.porPersona.ana === 1 && s.porProv['SFR / FRANK'].contados === 1 && s.porProv.FRANK.total === 1, 'por ubicación, por persona y por proveedor');
    ok(s.fuera.length === 1 && s.diferencias.length === 1 && s.diferencias[0].dif === -2, 'para revisar: lo que no estaba en la lista y la diferencia con el stock del sistema (5 → 3)');
    const x = I.filasExcel(r.items, cs);
    ok(x[0][0] === 'Código TOTAL' && x[1].join('|').indexOf('TXBOX101|Caja demo 16"|SFR / FRANK|99001|A3|5|3|-2|25.32|75.96|CONTADO|ana') === 0, 'Excel con tu mismo formato, lleno con el conteo');
    ok(x[3][10] === 'PENDIENTE' && x[4][0] === 'TQ99999' && x[4][10] === 'NO ESTÁ EN LA LISTA', 'pendientes y encontrados fuera de la lista también salen');
  }

  bloque('Inventario: vincular el código de barras al producto reconocido');
  {
    const mapa = {e6932584806669: 'TXBOX101', e7750000000001: 'TXOTRO1', x: 'basura'};
    ok(I.eansDe('txbox101', mapa).join() === '6932584806669' && I.eansDe('TXDRI20', mapa).length === 0, 'sabe qué códigos de barras tiene cada producto');
    ok(I.planVincular('6923 7368 0838 0', 'TXDRI20', mapa).tipo === 'nuevo' && I.planVincular('6923736808380', 'TXDRI20', mapa).ean === '6923736808380', 'nuevo: lo vincula (quita espacios)');
    ok(I.planVincular('6932584806669', 'TXBOX101', mapa).tipo === 'ya', 'si ya era de ese producto, solo lo dice');
    const c = I.planVincular('7750000000001', 'TXDRI20', mapa);
    ok(c.tipo === 'cambio' && c.antes === 'TXOTRO1', '⚠️ si es de otro producto, avisa de cuál y pregunta antes de cambiarlo');
    ok(!I.planVincular('https://qr.demo', 'TXDRI20', mapa).ok && !I.planVincular('1234', 'TXDRI20', mapa).ok, 'un QR o un número corto no es código de barras de producto');
    ok(!I.planVincular('6923736808380', 'TXCAB1.1', mapa).ok, 'códigos con forma rara: no se vinculan (primero se corrigen)');
    ok(I.conBarras(r.items, mapa) === 1, 'cuenta cuántos productos ya se escanean al toque');
    const inv = E.leerReal('panel/config/inventario.js');
    ok(/📎 Sin código de barras todavía\. Vincúlalo una vez y la próxima vez solo escaneas\./.test(inv) && /data-vincular>📷 Escanear su código de barras/.test(inv) && /id="invEanMano"/.test(inv),
       'en la ficha: invita a vincularlo (escaneando o escribiendo los números) y muestra los que ya tiene');
    ok(/if\(pv && pv\.ok && pv\.tipo === 'nuevo' && m\.exacto\)/.test(inv), 'si la etiqueta también trae los números del código de barras y el código se leyó exacto, lo vincula solo');
    ok(/a: 'barras', antes: 0, despues: 0, ubic: pl\.ean/.test(inv) && /barras: 'vinculó código de barras'/.test(inv), 'queda en el historial: quién vinculó qué código de barras');
    ok(/📎 Con código de barras \(se escanean al toque\)/.test(inv), 'el resumen muestra el avance de productos con código de barras');
  }

  bloque('Inventario: lista de productos con filtros y páginas');
  {
    const cs = {}; I.aplicar(cs, {c: 'TXBOX101', n: 3, ubic: 'A3', t: 5}); I.aplicar(cs, {c: 'TQ99999', n: 1, t: 6, fuera: true});
    const mapa = {e6932584806669: 'TXBOX101'};
    const todos = I.listar(r.items, cs, mapa, 'todos', '', 1, 30);
    ok(todos.total === 3 && todos.filas[0].it.c === 'TXBOX101' && todos.filas[0].c.n === 3 && todos.filas[0].barras.join() === '6932584806669' && todos.filas[1].c === null, 'cada fila: código, nombre, cantidad, ubicación y código de barras');
    ok(I.listar(r.items, cs, mapa, 'contados').total === 1 && I.listar(r.items, cs, mapa, 'pendientes').total === 2 && I.listar(r.items, cs, mapa, 'sinbarras').total === 2, 'filtros: contados, pendientes y sin código de barras');
    ok(I.listar(r.items, cs, mapa, 'fuera').filas[0].it.c === 'TQ99999', 'y los encontrados que no están en la lista');
    ok(I.listar(r.items, cs, mapa, 'todos', 'taladro').total === 1 && I.listar(r.items, cs, mapa, 'todos', 'a3').filas[0].it.c === 'TXBOX101' && I.listar(r.items, cs, mapa, 'todos', 'txcab').total === 1, 'busca por código, nombre o ubicación');
    const muchos = Array.from({length: 75}, (_, i) => ({c: 'TX' + (1000 + i), n: 'Demo ' + i, p: '', costo: ''}));
    const p1 = I.listar(muchos, {}, {}, 'todos', '', 1, 30), p3 = I.listar(muchos, {}, {}, 'todos', '', 3, 30);
    ok(p1.filas.length === 30 && p1.hayMas && p3.filas.length === 75 && !p3.hayMas, '⚠️ de a 30 por página con «Ver 30 más» (no se llena el navegador con 2261 filas)');
    const inv = E.leerReal('panel/config/inventario.js');
    ok(/var MOVS_PAG = 25;/.test(inv) && /invMovs\(MOVS_PAG, '', antes\)/.test(inv) && /op: dir === 'DESCENDING' \? 'LESS_THAN' : 'GREATER_THAN'/.test(inv) && /Ver 25 anteriores/.test(inv),
       'historial de a 25, pidiendo a la nube solo la página siguiente (tope de 500 en pantalla)');
    ok(/data-tab="productos">📦<br>Productos/.test(inv) && /data-prod="' \+ i \+ '"/.test(inv), 'pestaña 📦 Productos; tocar una fila lo abre para contar');
  }

  bloque('Inventario: buscar con la cámara (en Productos)');
  {
    const inv = E.leerReal('panel/config/inventario.js');
    ok(/data-camprod aria-label="Buscar con la cámara"/.test(inv) && (inv.match(/data-camprod/g) || []).length >= 2 && !/data-cam="buscar"/.test(inv), 'botón 📷 al lado del buscador de Productos (Contar queda igual)');
    ok(/if\(modo === 'barras' \|\| modo === 'vincular' \|\| modo === 'buscar'\) _bucle\(\);/.test(inv) && /setTimeout\(function\(\)\{ if\(_v\.cam === cam\) _ocrBucle\(cam\); \}, 1500\)/.test(inv), 'código de barras al instante y, si no aparece, lee el código escrito en el mismo celular (gratis)');
    ok(/setTimeout\(function\(\)\{ if\(_v\.cam === cam\)\{ _el\('invLeer'\)\.style\.display = ''; _camMsg\('¿No lo encuentra\?/.test(inv), 'a los 5 s ofrece «Leer con Google» (no gasta lecturas solo)');
    ok(/if\(m && \(m\.exacto \|\| clave\(m\.it\.c\) === previo\)\) return encontrado\(m\.it, 'texto', m\.exacto\);/.test(inv), 'con letras dudosas espera a leer lo mismo dos veces antes de darlo por bueno');
    const cuerpo = (inv.match(/async function encontrado[\s\S]*?\n  \}/) || [''])[0];
    ok(/if\(ean && exacto && via !== 'barras'\)/.test(cuerpo) && /pl\.tipo === 'nuevo'/.test(cuerpo) && /_v\.qLista = it\.c/.test(cuerpo), 'al reconocer: deja la lista en ese producto y, si vio un código de barras nuevo en la misma etiqueta, lo vincula solo');
    ok(/_vibrar\(60\); _bip\(\);/.test(cuerpo) && /id="invLinterna"/.test(inv) && /id="invGuia"/.test(inv), 'vibra y suena al encontrar; recuadro guía y linterna');
    ok(/⛔ Ese código de barras es de ' \+ cod \+ ', que no está en el inventario/.test(inv) && /no está en el inventario \(sigo buscando\)/.test(inv), '⛔ avisa si lo que ve no está en el inventario y sigue buscando');
  }

  bloque('Google Cloud Vision: tope por día configurable');
  {
    const V = require('../functions/visionEtiqueta.js');
    ok(V.topeDe(null) === 1000 && V.topeDe({visionTope: 2500}) === 2500 && V.topeDe({visionTope: 50}) === 1000 && V.topeDe({visionTope: 99999}) === 1000, 'por defecto 1000 al día; se puede subir hasta 5000 (valores raros se ignoran)');
    ok(V.cuota({dia: 'd', n: 1500}, 'd', 2000).permitido && !V.cuota({dia: 'd', n: 2000}, 'd', 2000).permitido, 'respeta el tope que elijas');
    ok(/visionEtiqueta\.topeDe\(sg\.exists \? sg\.data\(\) : null\)/.test(E.leer('functions/index.js')), 'el servidor lee tu tope en la misma operación que cuenta la lectura');
    const w = {document: {getElementById: () => null}, localStorage: {getItem: () => ''}};
    vm.runInNewContext(E.leerReal('panel/config/seguridad.js'), {window: w, Date});
    const S = w.Seguridad;
    ok(S.topeVision('3000') === 3000 && S.topeVision('20') === 0 && S.topeVision('x') === 0, 'en 🛡 Seguridad solo acepta topes entre 100 y 5000');
    const h = S.html(S.normalizar({visionTope: 2000}));
    ok(/id="segTope"[^>]*value="2000"/.test(h) && /S\/ 5\.60 por cada 1000/.test(h) && /data-tope>Guardar/.test(h), 'muestra lecturas de hoy, el tope y el costo aproximado');
  }

  bloque('Inventario: nube, auditoría y entrada');
  {
    const inv = E.leerReal('panel/config/inventario.js');
    ok(/if\(modo === 'sumar'\) w1\.updateTransforms = \[\{fieldPath: 'n', increment:/.test(inv) && /currentDocument: \{exists: false\}/.test(inv), 'sumar usa la suma de la nube (sin pisarse entre equipos) y cada movimiento se guarda como registro nuevo, sin sobrescribir');
    ok(/writes: \[w1, w2\]/.test(inv), 'conteo y movimiento se guardan juntos (o ninguno)');
    ok(/if\(e\.target\.id === 'invUbic'\)\{ _ls\('inv_ubic', _txt\(e\.target\.value, 40\)\); return; \}/.test(inv), 'la ubicación se recuerda mientras la escribes (no se borra al elegir el producto)');
    ok(/_v\.cola\.push\(\{conteo: x\.conteo, mov: x\.mov, modo: x\.modo\}\)/.test(inv) && /⏳ se subirá al volver la conexión/.test(inv), 'sin conexión: queda en el equipo y sube solo después');
    ok(/invConteos\(_v\.max\)/.test(inv) && /POLL_MS = 15000/.test(inv), 'cada 15 s trae solo lo nuevo de otros equipos (barato)');
    ok(/⛔ ' \+ \(leido \|\| 'Ese código'\) \+ ' no está en el inventario'/.test(inv) && /_vibrar\(\[200, 80, 200\]\)/.test(inv), '⛔ si no está en el inventario: aviso en rojo y vibración');
    ok(/⚠️ Ya contado: <b>/.test(inv) && /➕ Sumar a /.test(inv) && /✏️ Reemplazar/.test(inv), 'si ya lo contaron, lo muestra y pregunta: sumar o reemplazar');
    ok(/Shalom\.modulo\('inventario'\)\.then\(function\(\)\{Inventario\.abrir\(\)\}/.test(E.leerReal('index.html')) && /aria-label="Inventario"/.test(E.leerReal('index.html')), '📋 Inventario al lado de Recursos');
    const {I: I2} = cargar({_fbBase: {fsGet: async (p) => (/inventarioCat/.test(p) ? {t: 'TXA1\tDemo\t\t\t\t\t'} : {catTs: 9}), fsPatch: async () => {}, toFs: (v) => v, fromFs: (v) => v, autorizar: async () => ({}), docName: (x) => x, error: () => new Error('x'), BASE: 'b', KEY: 'k', RAIZ: 'panel'}, fetch: async () => ({ok: true, json: async () => []})});
    await I2.cargar().catch(() => {});
    ok(I2._v.items.length === 1 && I2._v.items[0].c === 'TXA1', 'al abrir: trae la lista de la nube (1 lectura) y la guarda en el equipo');
  }
};
