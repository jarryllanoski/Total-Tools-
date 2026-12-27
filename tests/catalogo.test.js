'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const F = require('../functions/catalogoFotos.js');

function panel() {
  const w = {document: {getElementById: () => null}, localStorage: {getItem: () => ''}};
  vm.runInNewContext(E.leerReal('panel/config/catalogo.js'), {window: w, Date, setTimeout, clearTimeout, URL});
  return w.Catalogo;
}
function tienda() {
  const w = {document: {getElementById: () => null}, localStorage: {getItem: () => ''}};
  vm.runInNewContext(E.leerReal('cliente/tienda.js'), {window: w, Date, setTimeout, clearTimeout, URL, encodeURIComponent});
  return w.Tienda;
}
function resp(status, cuerpo, tipo, extra) {
  const h = Object.assign({'content-type': tipo || 'application/json'}, extra || {});
  return {ok: status >= 200 && status < 300, status, headers: {get: (k) => h[k.toLowerCase()] || null},
    json: async () => cuerpo, text: async () => String(cuerpo), arrayBuffer: async () => new Uint8Array(cuerpo.length || 10).buffer};
}

module.exports = async ({bloque, ok}) => {
  const C = panel();
  const T = tienda();

  bloque('Catálogo: leer el Excel');
  {
    const aoa = [['LISTA DE PRECIOS'], [], ['Código', 'Descripción', 'Costo', 'Precio venta', 'Stock'],
      ['TID11001', 'Taladro percutor 710W', 50, 'S/ 129.90', 4],
      ['tmt20101', 'Wincha 5m', 3, '19,50', 0],
      ['TID11001', 'Repetido', 0, 0, 0],
      ['', 'Sin código', 0, 10, 1],
      ['THTJ214042', 'Set de alicates circlip 4pcs', 20, '1,299.00', 'no'],
      ['PRUEBA', 'Sin números en el código', 0, 10, 1]];
    const r = C.leerExcel(aoa);
    ok(r.items.length === 3 && r.repetidos.length === 1, 'toma los códigos válidos, ignora repetidos y filas sin código: ' + r.items.length);
    const t = r.items[0], w = r.items[1], s = r.items[2];
    ok(t.pr === 129.9 && w.pr === 19.5 && s.pr === 1299, 'el precio de venta (no el costo) en formatos S/, coma decimal y miles: ' + [t.pr, w.pr, s.pr]);
    ok(t.st === 1 && w.st === 0 && s.st === 0, 'stock 0 o «no» = consultar');
    ok(w.c === 'TMT20101', 'el código queda en mayúsculas');
    ok(t.cat === 'electricas' && w.cat === 'medicion' && s.cat === 'manuales', 'la categoría se pone sola por el nombre: ' + [t.cat, w.cat, s.cat]);
    ok(C.leerExcel([['Nombre', 'Precio'], ['x', 1]]).error, 'sin columna Código, avisa');
    ok(C.leerExcel([['Código', 'Descripción', 'Costo precio', 'Precio'], ['ABC123', 'Cosa', 50, 80]]).items[0].pr === 80, 'una columna de costo nunca se toma como precio');
    const conCat = C.leerExcel([['SKU', 'Producto', 'Familia'], ['ABC123', 'Cosa', 'Pintura']]).items[0];
    ok(conCat.cat === 'pintura' && conCat.catN === 'Pintura', 'si el Excel trae categoría, usa la suya');
    ok(C.categoria('Batería 20V 2.0Ah') === 'inalambricas' && C.categoria('Taladro inalámbrico 20V') === 'inalambricas' && C.categoria('Guante de nitrilo') === 'seguridad' && C.categoria('Algo raro') === 'otros', 'inalámbricas antes que eléctricas; lo que no encaja va a Otros');
  }

  bloque('Catálogo: volver a subir el Excel no borra lo editado');
  {
    const viejos = [{c: 'A1', n: 'Viejo', cat: 'manuales', catN: 'Mía', cm: 1, pr: 10, st: 1, d: 'Ficha larga', de: 1, oc: 0, ft: 'https://firebasestorage.googleapis.com/t', fm: 'https://firebasestorage.googleapis.com/m'},
      {c: 'B2', n: 'Otro', cat: 'otros', pr: 5, st: 1, d: '', de: 0, oc: 1, ft: '', fm: ''}];
    const nuevos = [{c: 'A1', n: 'Nuevo nombre', cat: 'electricas', catN: '', pr: 12, st: 0, d: '', de: 0, oc: 0, ft: '', fm: ''},
      {c: 'B2', n: 'Otro', cat: 'otros', pr: 0, st: 1, d: '', de: 0, oc: 0, ft: '', fm: ''},
      {c: 'C3', n: 'Nuevo', cat: 'otros', pr: 1, st: 1, d: '', de: 0, oc: 0, ft: '', fm: ''}];
    const f = C.fusionar(viejos, nuevos);
    ok(f.length === 3 && f[0].n === 'Nuevo nombre' && f[0].pr === 12 && f[0].st === 0, 'nombre, precio y stock vienen del Excel nuevo');
    ok(f[0].de === 1 && f[0].ft && f[0].d === 'Ficha larga' && f[0].cat === 'manuales' && f[0].catN === 'Mía', 'destacado, foto propia, ficha y categoría elegida a mano se conservan');
    ok(f[1].oc === 1 && f[1].pr === 5, 'lo oculto sigue oculto; si el Excel no trae precio, queda el anterior');
    const ida = C.deTexto(C.aTexto(f));
    ok(JSON.stringify(ida.map((x) => [x.c, x.n, x.pr, x.st, x.de, x.oc, x.cm])) === JSON.stringify(f.map((x) => [x.c, x.n, x.pr, x.st, x.de, x.oc, x.cm || 0])), 'se guarda y se lee igual (texto compacto en la nube)');
    ok(C.deTexto('Z9\tNombre\totros').map((x) => x.st)[0] === 1, 'sin dato de stock, se asume que hay');
  }

  bloque('Catálogo: lo que se publica');
  {
    const items = [{c: 'A1', n: 'Taladro', cat: 'electricas', pr: 100, st: 1, d: 'Potente', de: 0, oc: 0, ft: '', fm: ''},
      {c: 'B2', n: 'Oculto', cat: 'electricas', pr: 1, st: 1, d: '', de: 0, oc: 1, ft: '', fm: ''},
      {c: 'C3', n: 'Estrella', cat: 'medicion', pr: 0, st: 0, d: '', de: 1, oc: 0, ft: 'https://firebasestorage.googleapis.com/a', fm: 'https://firebasestorage.googleapis.com/b'},
      {c: 'D4', n: 'Mía', cat: 'pintura', catN: 'Pintura', pr: 3, st: 1, d: '', de: 0, oc: 0, ft: '', fm: ''}];
    const fotos = {A1: {t: 'https://firebasestorage.googleapis.com/t1', m: 'https://firebasestorage.googleapis.com/m1'}};
    const j = C.publicable(items, fotos, {slug: 'total', nombre: 'Total Tools', aviso: 'Envíos <b>gratis</b>', tel: '+51 987 654 321'});
    ok(j.p.length === 3 && !j.p.some((p) => p.c === 'B2'), 'lo oculto no se publica');
    ok(j.p[0].c === 'C3', 'los destacados van primero');
    ok(j.p.find((p) => p.c === 'A1').t === fotos.A1.t && j.p.find((p) => p.c === 'C3').t === items[2].ft, 'foto de Safari o la propia (la propia gana)');
    ok(j.p.find((p) => p.c === 'C3').s === 0 && j.p.find((p) => p.c === 'A1').s === undefined, 'solo se marca lo que hay que consultar');
    ok(j.cats.map((c) => c.id).join() === 'electricas,medicion,pintura' && j.cats[2].n === 'Pintura', 'categorías en orden de tienda, solo las que tienen productos');
    ok(j.tel === '987654321' && !/</.test(j.aviso), 'teléfono limpio y textos sin etiquetas');
    const sin = C.publicable(items, fotos, {slug: 'total', precios: false});
    ok(sin.p.every((p) => p.p === undefined), 'con «ocultar precios» no viaja ningún precio');
    ok(!/costo/i.test(JSON.stringify(j)), 'el costo nunca se publica');
    ok(C.slugValido('total') && C.slugValido('total-tools-2') && !C.slugValido('a') && !C.slugValido('Total') && !C.slugValido('x/../y') && !C.slugValido('-mal'), 'el link solo acepta letras, números y guiones');
    ok(C.linkTienda('total', 'A1') === 'https://total-tools-24ce8.web.app/tienda.html?c=total&p=A1', 'link por producto');
    ok(C.filtrar(items, fotos, 'sinfoto', '', '').map((x) => x.c).join() === 'B2,D4' && C.filtrar(items, fotos, 'todos', '', 'tala').length === 1 && C.filtrar(items, fotos, 'todos', '', 'c3').length === 1, 'filtros del editor: sin foto, por nombre y por código');
  }

  bloque('Fotos de Safari: se buscan una vez y solo en Safari');
  {
    ok(F.hostPermitido('https://safari.com.pe/wp-content/uploads/a.jpg') && F.hostPermitido('https://i0.wp.com/safari.com.pe/x.jpg'), 'acepta safari.com.pe y su CDN');
    ok(!F.hostPermitido('http://safari.com.pe/a.jpg') && !F.hostPermitido('https://safari.com.pe.malo.com/a.jpg') && !F.hostPermitido('https://169.254.169.254/') && !F.hostPermitido('https://user:p@safari.com.pe/') && !F.hostPermitido('https://safari.com.pe:8080/'), '⚠️ nada fuera de Safari ni trucos de dirección (el servidor no se puede usar para pedir otras cosas)');
    ok(!F.hostPermitido('https://malosafari.com.pe/a.jpg') && F.hostPermitido('https://cdn.safari.com.pe/a.jpg'), 'un dominio que solo termina parecido no pasa');
    ok(F.codigo('thtj214042') === 'THTJ214042' && F.codigo('a') === '' && F.codigo('A B') === '' && F.codigo('../x') === '', 'códigos limpios');
    ok(F.contieneCodigo('Modelo: THTJ214042 SKU 24331', 'THTJ214042') && !F.contieneCodigo('Modelo: THTJ2140421', 'THTJ214042'), 'el código tiene que estar completo, no a medias');
    const prod = {name: 'Set de alicates', sku: '24331', short_description: '<p>Modelo: THTJ214042</p>', images: [{src: 'https://safari.com.pe/u/a.jpg', thumbnail: 'https://safari.com.pe/u/a-150.jpg', srcset: 'https://safari.com.pe/u/a-300.jpg 300w, https://safari.com.pe/u/a-768.jpg 768w, https://malo.com/x.jpg 400w'}]};
    ok(F.elegirProducto([{name: 'Otro', images: [{}]}, prod], 'THTJ214042') === prod && !F.elegirProducto([prod], 'TID11001'), 'elige el producto que de verdad tiene ese código');
    const u = F.urlsImagen(prod);
    ok(u.t === 'https://safari.com.pe/u/a-300.jpg' && u.m === 'https://safari.com.pe/u/a-768.jpg', 'foto chica de ~300 px y mediana de ~768 px: ' + JSON.stringify(u));
    const ahora = 1800000000000;
    const p = F.pendientes(['A1', 'a1', 'B2', 'C3', 'D4', ''], {B2: {t: 'x'}, C3: {x: ahora - 1000}, D4: {x: ahora - F.REINTENTO_MS - 1}}, ahora);
    ok(p.join() === 'A1,D4', 'no repite lo que ya tiene foto; lo no encontrado se reintenta recién a los 30 días');
    ok(F.pendientes(Array.from({length: 50}, (_, i) => 'X' + i), {}, ahora).length === F.MAX_POR_LLAMADA, 'por llamada, un lote corto');

    const pedidos = [];
    const fetchFalso = async (url) => {
      pedidos.push(url);
      if (/wc\/store/.test(url)) return resp(200, [prod]);
      if (/-300\.jpg$/.test(url)) return resp(200, 'imagenchica', 'image/jpeg');
      if (/-768\.jpg$/.test(url)) return resp(200, 'imagengrande', 'image/jpeg');
      return resp(404, '');
    };
    const guardados = [];
    const r = await F.procesar({codigos: ['THTJ214042'], mapa: {}, fetch: fetchFalso, ahora, guardar: async (ruta, buf, tipo) => { guardados.push([ruta, tipo]); return 'https://firebasestorage.googleapis.com/' + ruta; }});
    ok(r.n === 1 && r.hechos.THTJ214042.t === 'https://firebasestorage.googleapis.com/catalogo/img/THTJ214042-t.jpg' && r.hechos.THTJ214042.o === 'safari', 'encuentra, baja y guarda la foto en tu Firebase');
    ok(guardados.map((g) => g[0]).join() === 'catalogo/img/THTJ214042-t.jpg,catalogo/img/THTJ214042-m.jpg', 'dos tamaños por producto');
    ok(pedidos.every((x) => F.hostPermitido(x)), 'todo lo que pidió fue a Safari');

    const malo = await F.procesar({codigos: ['TID11001'], mapa: {}, ahora, fetch: async (url) => /wc\/store/.test(url) ? resp(200, [prod]) : resp(200, '<html>nada</html>', 'text/html'), guardar: async () => 'x'});
    ok(malo.hechos.TID11001.x === ahora, 'si no está, lo anota para no volver a buscarlo hoy');
    const html = await F.procesar({codigos: ['THTJ214042'], mapa: {}, ahora, fetch: async (url) => {
      if (/wc\/store/.test(url)) return resp(500, '');
      if (/post_type=product/.test(url)) return resp(302, '', 'text/html', {location: '/producto/set-alicates/'});
      if (/producto\/set-alicates/.test(url)) return resp(200, '<meta property="og:image" content="https://safari.com.pe/u/b.jpg"><span>Modelo: THTJ214042</span>', 'text/html');
      if (/b\.jpg$/.test(url)) return resp(200, 'img', 'image/png');
      return resp(404, '');
    }, guardar: async (ruta) => ruta});
    ok(html.hechos.THTJ214042.t === 'catalogo/img/THTJ214042-t.png', 'si la API no responde, prueba la página del producto (sigue la redirección)');
    const fuera = await F.procesar({codigos: ['THTJ214042'], mapa: {}, ahora, fetch: async (url) => /wc\/store/.test(url) ? resp(500, '') : resp(302, '', 'text/html', {location: 'https://malo.com/x'}), guardar: async (ruta) => ruta});
    ok(fuera.hechos.THTJ214042.x && !fuera.hechos.THTJ214042.t, '⚠️ una redirección fuera de Safari se corta');
    let vueltas = 0;
    const bucle = await F.procesar({codigos: ['THTJ214042'], mapa: {}, ahora, fetch: async (url) => { vueltas++; return /wc\/store/.test(url) ? resp(500, '') : resp(302, '', 'text/html', {location: '/vuelta' + vueltas}); }, guardar: async (ruta) => ruta});
    ok(bucle.hechos.THTJ214042.x && vueltas <= 6, 'las redirecciones en bucle se cortan a las 3: ' + vueltas);
    const noImg = await F.procesar({codigos: ['THTJ214042'], mapa: {}, ahora, fetch: async (url) => /wc\/store/.test(url) ? resp(200, [prod]) : resp(200, '<script>', 'text/html'), guardar: async (ruta) => ruta});
    ok(noImg.hechos.THTJ214042.x && noImg.hechos.THTJ214042.e === 'tipo', 'si lo que baja no es una imagen, no se guarda');
  }

  bloque('El servidor: solo administradores y en lotes');
  {
    const src = E.leer('functions/index.js');
    const i = src.indexOf('exports.catalogoFotos');
    const tramo = src.slice(i, i + 2200);
    ok(i > 0 && /if \(!\(await _adminDe\(req, res\)\)\) return;/.test(tramo) && /req\.method !== "POST"/.test(tramo), 'pide sesión de administrador y solo POST');
    ok(/maxInstances: 2/.test(tramo) && /slice\(0, 200\)/.test(tramo), 'pocas instancias y listas acotadas');
    ok(/esAdminDe\(tok, ADMINS\)/.test(src.slice(src.indexOf('async function _adminDe'), src.indexOf('async function _adminDe') + 600)), 'la sesión se verifica con la lista de administradores');
    ok(/cacheControl: "public, max-age=31536000"/.test(tramo), 'las fotos quedan en caché un año (no se vuelven a descargar)');
  }

  bloque('Tienda pública: buscar, carrito y pedido');
  {
    const P = [{c: 'TID11001', n: 'Taladro percutor 710W', k: 'electricas', p: 129.9},
      {c: 'TAG10011', n: 'Amoladora angular 4 1/2', k: 'electricas', p: 99},
      {c: 'TMT20101', n: 'Wincha 5m', k: 'medicion', p: 19.5, s: 0},
      {c: 'THT4321', n: 'Juego de desarmadores', k: 'manuales'}];
    ok(T.buscar(P, 'tid11001')[0].c === 'TID11001' && T.buscar(P, 'TID11')[0].c === 'TID11001', 'por código completo o el comienzo');
    ok(T.buscar(P, 'esmeril')[0].c === 'TAG10011' && T.buscar(P, 'flexometro')[0].c === 'TMT20101' && T.buscar(P, 'destornillador')[0].c === 'THT4321', 'entiende sinónimos: esmeril → amoladora, flexómetro → wincha');
    ok(T.buscar(P, '¿tienen taladro?')[0].c === 'TID11001', 'escrito como se habla');
    ok(T.buscar(P, 'zzzz').length === 0 && T.buscar(P, '').length === 0, 'sin resultados no inventa nada');
    ok(T.deCategoria(P, 'electricas').length === 2 && T.relacionados(P, P[0]).map((x) => x.c).join() === 'TAG10011', 'categorías y relacionados');
    let car = T.agregar([], 'TID11001', 2);
    car = T.agregar(car, 'TID11001', 1);
    car = T.agregar(car, 'THT4321', 0);
    ok(car.length === 2 && car[0].n === 3 && car[1].n === 1, 'agregar suma y nunca deja 0');
    const tot = T.totalCarrito(car, P);
    ok(tot.total === 389.7 && tot.sinPrecio === 1 && tot.unidades === 4, 'total referencial y lo que está por consultar: ' + JSON.stringify(tot));
    const msg = T.mensajeWA(car, P, 'Total Tools');
    ok(/1°\.- \*TID11001\* \.\.\.\.\.\. 3 und\n {6}Taladro percutor 710W · S\/ 129\.90/.test(msg) && /Total referencial: \*S\/ 389\.70\* \(\+1 por consultar\)/.test(msg), 'mensaje de WhatsApp con el mismo formato de tus pedidos');
    ok(T.quitar(car, 'TID11001').length === 1, 'quitar');
    ok(T.linkWA('987654321', 'hola').indexOf('https://wa.me/51987654321?text=hola') === 0, 'WhatsApp al número de la tienda');
    ok(T.slugDe('../x') === 'total' && T.slugDe('total-tools') === 'total-tools', 'el link raro no lee otra ruta');
    ok(T.urlCatalogo('total') === 'https://firebasestorage.googleapis.com/v0/b/total-tools-24ce8.firebasestorage.app/o/catalogo%2Ftotal.json?alt=media', 'lee el archivo publicado (sin gastar lecturas de la base)');
  }

  bloque('Tienda pública: seguridad y diseño');
  {
    const js = E.leerReal('cliente/tienda.js');
    const html = E.leerReal('tienda.html');
    const css = E.leerReal('cliente/tienda.css');
    ok(/function escU\(u\)\{ var s = String\(u \|\| ''\); return \/\^https:\\\/\\\/firebasestorage\\\.googleapis\\\.com\\\/\/\.test\(s\)/.test(js), '⚠️ las fotos solo se muestran si vienen de tu Firebase');
    ok(!/innerHTML\s*=\s*[^;]*\+\s*(p|_c)\.(n|d|c|aviso)\b(?!\))/.test(js.replace(/esc\((p|_c)\.[a-z]+\)/g, '')), 'todo texto del catálogo pasa por esc()');
    ok(/\.td-grilla:has\(\.td-celda:hover\) \.td-celda:not\(:hover\) \.td-img\{opacity:\.28;filter:grayscale\(1\)\}/.test(css) && /\.td-celda:hover \.td-halo\{opacity:\.55/.test(css), 'al pasar el mouse: brillo detrás y los demás se apagan');
    ok(/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/.test(css) && /grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/.test(css), '5 columnas en PC y 2 en celular');
    ok(/grid-template-columns:140px minmax\(0,1fr\) 360px/.test(css) && /\.td-info-btn\{display:block;position:sticky/.test(css), 'producto en PC: botón de información, fotos al centro y compra fija a la derecha');
    ok(/prefers-reduced-motion:reduce/.test(css) && /\.td-entrada\{display:none!important\}/.test(css), 'respeta «reducir movimiento»');
    ok(/<script (defer )?src="cliente\/tienda\.js\?v=\d+"><\/script>/.test(html) && /<script defer src="cliente\/tienda\.js/.test(E.leerCrudo("tienda.html")) && /href="panel\/pantalla\/tema\.css\?v=\d+"/.test(html) && /data-tema="claro"/.test(html), 'la página usa la paleta en tema claro');
    ok(!/#[0-9a-f]{3,6}\b/i.test(css), 'sin colores escritos a mano en la tienda');
    ok(/aria-label="Buscar"[^>]*title="Buscar"/.test(html) && /aria-label="Carrito"[^>]*title="Carrito"/.test(html), 'botones de ícono con nombre y título');
  }
};
