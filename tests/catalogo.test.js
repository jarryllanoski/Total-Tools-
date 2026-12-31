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
    ok(F.contieneCodigo('THTJ214042', 'THTJ214042') && !F.contieneCodigo('TABLI203235-SP-4', 'TABLI20323') && !F.contieneCodigo('THTJ2140421', 'THTJ214042'), 'el modelo tiene que ser exactamente tu código (TABLI203235 no es TABLI20323)');
    const sugerencias = (l) => ({suggestions: l.map((u, k) => ({post_id: String(k), value: 'Producto ' + k, url: u, type: 'product'})), total: l.length});
    ok(F.candidatos(sugerencias(['https://safari.com.pe/producto/a/', 'https://malo.com/producto/b/', 'https://safari.com.pe/categoria/c/'])).length === 1 && F.candidatos({suggestions: [{type: 'no-results'}]}).length === 0, 'del buscador de Safari solo toma páginas de producto de Safari');
    const pagina = (modelo, galeria) => '<h1 class="product_title entry-title">SET DEMO</h1><div class="product-sku-model"><p class="product-model"><strong>Modelo:</strong> ' + modelo + '</p></div>' + (galeria === false ? '' : '<div data-thumb="https://safari.com.pe/wp-content/uploads/x/1-100x100.png" data-thumb-srcset="https://safari.com.pe/wp-content/uploads/x/1-100x100.png 100w, https://safari.com.pe/wp-content/uploads/x/1-768x768.png 768w, https://safari.com.pe/wp-content/uploads/x/1-450x450.png 450w, https://safari.com.pe/wp-content/uploads/x/1.png 2000w" class="woocommerce-product-gallery__image"><a href="https://safari.com.pe/wp-content/uploads/x/1.png"><picture class="wp-post-image" data-large_image="https://safari.com.pe/wp-content/uploads/x/1.png">') + '<meta property="og:image" content="https://safari.com.pe/wp-content/uploads/favicon-bg-white.png">';
    ok(F.modeloDe(pagina('THTJ214042')) === 'THTJ214042' && F.modeloDe('<p>nada</p>') === '', 'lee el «Modelo:» de la página del producto');
    const g = F.galeria(pagina('X'));
    ok(g.t === 'https://safari.com.pe/wp-content/uploads/x/1-450x450.png' && g.m === 'https://safari.com.pe/wp-content/uploads/x/1-768x768.png', 'toma la foto de la galería del producto (450 y 768 px), nunca el logo: ' + JSON.stringify(g));
    ok(F.galeria('<div data-thumb-srcset="https://safari.com.pe/wp-content/uploads/logo-450x450.png 450w, https://malo.com/x-768x768.png 768w" class="woocommerce-product-gallery__image">') === null, 'descarta el logo y fotos de otros sitios');
    ok(F.galeria('<meta property="og:image" content="https://safari.com.pe/favicon.png">') === null, 'sin galería no inventa una foto');
    const ahora = 1800000000000;
    const p = F.pendientes(['A1', 'a1', 'B2', 'C3', 'D4', ''], {B2: {t: 'x'}, C3: {x: ahora - 1000}, D4: {x: ahora - F.REINTENTO_MS - 1}}, ahora);
    ok(p.join() === 'A1,D4', 'no repite lo que ya tiene foto; lo no encontrado se reintenta recién a los 30 días');
    ok(F.pendientes(Array.from({length: 50}, (_, i) => 'X' + i), {}, ahora).length === F.MAX_POR_LLAMADA, 'por llamada, un lote corto');

    const safari = (mapa) => async (url) => {
      if (/Endpoints\/search\.php\?s=/.test(url)) return resp(200, sugerencias(mapa.busca || []));
      const k = Object.keys(mapa.paginas || {}).find((x) => url.indexOf(x) >= 0);
      if (k) return resp(200, mapa.paginas[k], 'text/html');
      if (/-450x450\.png$/.test(url)) return resp(200, 'imagenchica', 'image/png');
      if (/-768x768\.png$/.test(url)) return resp(200, 'imagengrande', 'image/png');
      return resp(404, '');
    };
    const pedidos = [];
    const f1 = safari({busca: ['https://safari.com.pe/producto/repuesto/', 'https://safari.com.pe/producto/el-bueno/'], paginas: {'/producto/repuesto/': pagina('THTJ214042-SP-4'), '/producto/el-bueno/': pagina('THTJ214042')}});
    const guardados = [];
    const r = await F.procesar({codigos: ['THTJ214042'], mapa: {}, fetch: async (u, o) => { pedidos.push(u); return f1(u, o); }, ahora, guardar: async (ruta, buf, tipo) => { guardados.push([ruta, tipo]); return 'https://firebasestorage.googleapis.com/' + ruta; }});
    ok(r.n === 1 && r.hechos.THTJ214042.t === 'https://firebasestorage.googleapis.com/catalogo/img/THTJ214042-t.png' && r.hechos.THTJ214042.o === 'safari', 'busca el código en el buscador de Safari, salta el repuesto y guarda la foto del producto correcto');
    ok(guardados.map((x) => x[0]).join() === 'catalogo/img/THTJ214042-t.png,catalogo/img/THTJ214042-m.png', 'dos tamaños por producto');
    ok(pedidos.every((x) => F.hostPermitido(x)) && /Endpoints\/search\.php\?s=THTJ214042$/.test(pedidos[0]), 'todo lo que pidió fue a Safari, empezando por su buscador');
    const g2 = [];
    const liv = await F.procesar({codigos: ['THTJ214042'], mapa: {}, fetch: f1, ahora, achicar: async (b, t) => Buffer.alloc(t === 't' ? 3 : 5), guardar: async (ruta, buf, tipo) => { g2.push([ruta, tipo, buf.length]); return 'https://firebasestorage.googleapis.com/' + ruta; }});
    ok(liv.hechos.THTJ214042.z === 1 && g2.map((x) => x.join(':')).join() === 'catalogo/img/THTJ214042-t.webp:image/webp:3,catalogo/img/THTJ214042-m.webp:image/webp:5', 'las fotos nuevas de Safari ya entran livianas (webp, 400 y 1000 px)');
    const nada = await F.procesar({codigos: ['PBCA12001'], mapa: {}, ahora, fetch: safari({busca: []}), guardar: async () => 'x'});
    ok(nada.hechos.PBCA12001.x === ahora && !nada.hechos.PBCA12001.t, 'si Safari no lo tiene, lo anota y no pone ninguna foto (ni el logo)');
    const otro = await F.procesar({codigos: ['TABLI20323'], mapa: {}, ahora, fetch: safari({busca: ['https://safari.com.pe/producto/motor/'], paginas: {'/producto/motor/': pagina('TABLI203235-SP-4')}}), guardar: async () => 'x'});
    ok(otro.hechos.TABLI20323.x && !otro.hechos.TABLI20323.t, 'si solo aparece un código parecido, no lo toma');
    const fuera = await F.procesar({codigos: ['THTJ214042'], mapa: {}, ahora, fetch: async (url) => /search\.php/.test(url) ? resp(302, '', 'text/html', {location: 'https://malo.com/x'}) : resp(404, ''), guardar: async (ruta) => ruta});
    ok(fuera.hechos.THTJ214042.x && !fuera.hechos.THTJ214042.t, '⚠️ una redirección fuera de Safari se corta');
    let vueltas = 0;
    const bucle = await F.procesar({codigos: ['THTJ214042'], mapa: {}, ahora, fetch: async () => { vueltas++; return resp(302, '', 'text/html', {location: '/vuelta' + vueltas}); }, guardar: async (ruta) => ruta});
    ok(bucle.hechos.THTJ214042.x && vueltas <= 6, 'las redirecciones en bucle se cortan a las 3: ' + vueltas);
    const noImg = await F.procesar({codigos: ['THTJ214042'], mapa: {}, ahora, fetch: async (url) => /search\.php/.test(url) ? resp(200, sugerencias(['https://safari.com.pe/producto/el-bueno/'])) : /el-bueno/.test(url) ? resp(200, pagina('THTJ214042'), 'text/html') : resp(200, '<script>', 'text/html'), guardar: async (ruta) => ruta});
    ok(noImg.hechos.THTJ214042.x && noImg.hechos.THTJ214042.e === 'tipo', 'si lo que baja no es una imagen, no se guarda');
    ok(F.FOTO_SAFARI.test('catalogo/img/THTJ214042-t.png') && !F.FOTO_SAFARI.test('catalogo/img/THTJ214042-t-kx2a.webp') && !F.FOTO_SAFARI.test('catalogo/total.json'), 'borrar fotos de Safari no toca las que subiste tú ni el catálogo');
  }

  bloque('El servidor: solo administradores y en lotes');
  {
    const src = E.leer('functions/index.js');
    const i = src.indexOf('exports.catalogoFotos');
    const tramo = src.slice(i, src.indexOf("const _CACHE_FOTO", i));
    ok(i > 0 && /if \(!\(await _adminDe\(req, res\)\)\) return;/.test(tramo) && /req\.method !== "POST"/.test(tramo), 'pide sesión de administrador y solo POST');
    ok(/maxInstances: 2/.test(tramo) && /slice\(0, 200\)/.test(tramo), 'pocas instancias y listas acotadas');
    ok(/esAdminDe\(tok, ADMINS\)/.test(src.slice(src.indexOf('async function _adminDe'), src.indexOf('async function _adminDe') + 600)), 'la sesión se verifica con la lista de administradores');
    ok(/cacheControl: _CACHE_FOTO/.test(tramo) && /const _CACHE_FOTO = "public, max-age=31536000, immutable";/.test(E.leer('functions/index.js')) && /"\?alt=media&v=" \+\s*Date\.now\(\)\.toString\(36\)/.test(tramo), 'las fotos quedan en caché un año, con versión para que una foto nueva reemplace a la vieja');
    ok(/if \(req\.body && req\.body\.borrar === true\)/.test(tramo) && /catalogoFotos\.FOTO_SAFARI\.test\(f\.name\)/.test(tramo) && /set\(\{m: \{\}, ts: Date\.now\(\)\}\)/.test(tramo), 'borrar: solo administradores, solo fotos de Safari, y deja la lista en cero');
    const k = src.indexOf('exports.catalogoPublico');
    const pub = src.slice(k, k + 1700);
    ok(k > 0 && /tiendaSala\.salaValida\(slug\)/.test(pub) && /checkRateLimit\("catalogoPublico", req\)/.test(pub) && /ahora - memo\.t > 60000/.test(pub) && /"catalogo\/" \+ slug \+ "\.json"/.test(pub), 'el catálogo público se entrega desde el servidor (sin problemas de permisos del navegador), con memoria de 1 minuto y freno');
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
    ok(T.urlPublica('total') === 'https://us-central1-total-tools-24ce8.cloudfunctions.net/catalogoPublico?c=total' && T.urlCatalogo('total') === 'https://firebasestorage.googleapis.com/v0/b/total-tools-24ce8.firebasestorage.app/o/catalogo%2Ftotal.json?alt=media', 'lee el archivo publicado desde el servidor y, si falla, directo (sin gastar lecturas de la base)');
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
