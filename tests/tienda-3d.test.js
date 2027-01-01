'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const E = require('./_entorno.js');

function plano() {
  const w = {};
  vm.runInNewContext(E.leerReal('cliente/tienda-plano.js'), {window: w, Math});
  return w.Plano;
}

module.exports = async ({bloque, ok}) => {
  const P = plano();
  const cats = [{id: 'manuales', n: 'Manuales'}, {id: 'medicion', n: 'Medición'}, {id: 'vacia', n: 'Vacía'}];
  const prods = [];
  for (let i = 0; i < 130; i++) prods.push({c: 'THX' + (1000 + i), n: 'Manual ' + i, k: 'manuales', t: i % 3 ? 'https://firebasestorage.googleapis.com/x' : '', de: i === 77 ? 1 : 0});
  for (let i = 0; i < 5; i++) prods.push({c: 'TMT' + (10 + i), n: 'Medir ' + i, k: 'medicion'});
  const m = P.armarPlano(cats, prods);

  bloque('Tienda 3D: el plano crece con el catálogo');
  {
    const man = m.gondolas.filter((g) => g.cat === 'manuales');
    ok(man.length === 2 && man[0].parte === 1 && man[1].partes === 2, 'una categoría grande se reparte en varias góndolas de 4 repisas (Manuales 1/2, 2/2)');
    ok(m.gondolas.every((g) => g.caras.reduce((a, c) => a + c.slots.length, 0) <= P.POR_GONDOLA), 'cada góndola muestra hasta ' + P.POR_GONDOLA + ' productos (dos caras, tres estantes)');
    const enEstantes = new Set(m.gondolas.flatMap((g) => g.caras.flatMap((c) => c.slots.map((s) => s.p.c))));
    ok(enEstantes.size === 135, 'todos los productos están en algún estante: ' + enEstantes.size);
    ok(man[0].caras[0].slots[0].p.c === 'THX1077', 'los destacados van primero, a la vista');
    ok(!m.gondolas.some((g) => g.cat === 'vacia'), 'categorías vacías no ocupan lugar');
    const muchos = [];
    for (let i = 0; i < 1000; i++) muchos.push({c: 'X' + i + 'A', n: 'x', k: 'manuales'});
    ok(P.armarPlano(cats, muchos).gondolas.length === P.MAX_GONDOLAS_CAT, 'tope de góndolas por categoría (lo demás, en «Ver todo»)');
    ok(m.celdas[m.muro].filter((x) => x === 9).length === m.W - m.puerta.ancho && P.libre(m, m.puerta.x + 1, m.muro), 'la fachada es pared salvo la puerta');
    ok(m.inicio.y > m.muro && m.dentro.y < m.muro, 'se empieza afuera, en la vereda, y se entra caminando');
    ok(m.mostrador.isla && m.mostrador.x === Math.floor(m.W / 2) - 2 && m.mostrador.y === m.muro - 7 && m.informes.x === 2 && m.dentro.y === m.muro - 4, 'Destacados en una isla al centro; informes al costado; se llega con espacio para la cámara');
    ok(m.kiosko.x === 2 + P.LARGO + 1 && m.kiosko.y < m.muro - 8, 'la ruleta va en el pasillo central, tierra adentro (para que recorras la tienda)');
    ok(m.celdas[m.mostrador.y][m.mostrador.x] === 2 && m.celdas[m.mostrador.y][m.mostrador.x + 3] === 2, 'la isla no se puede atravesar');
  }

  bloque('Tienda 3D: caminar y ubicar productos');
  {
    const r = P.camino(m, m.inicio, m.dentro);
    ok(r && r.every((p) => P.libre(m, p.x, p.y)) && r.some((p) => p.y === m.muro), 'de la vereda al interior, por la puerta');
    const d = P.dondeEsta(m, 'THX1003');
    ok(d && P.libre(m, d.x, d.y) && Math.abs(d.y - d.g.y) === 1, 'sabe en qué góndola y cara está cada producto, y dónde pararse');
    ok(P.camino(m, m.dentro, d) !== null, 'se puede llegar a cualquier producto');
    const c = P.gondolaCerca(m, d.x, d.y);
    ok(c && c.g === d.g && c.lado === d.lado, 'sabe qué estante tienes al frente');
    ok(P.gondolaCerca(m, m.gondolas[0].x + 2, m.dentro.y) === null, 'lejos de los estantes, nada');
    ok(P.limpiarApodo('Juan<script>') === 'Juanscript', 'apodo limpio');
  }

  bloque('Tienda 3D: carga y respaldo');
  {
    const t = E.leerReal('cliente/tienda.js');
    ok(/var TIENDA3D = 'cliente\/tienda-3d\.js\?v=\d+';/.test(t) && /var PLANO = 'cliente\/tienda-plano\.js\?v=\d+';/.test(t), 'el 3D se carga aparte, solo al entrar a la tienda');
    ok(/catch\(function\(\)\{ global\.Recorrido = null; return _script\(RECORRIDO\); \}\)/.test(t) && /n\.deviceMemory && n\.deviceMemory <= 2/.test(t), 'sin 3D (celular modesto o sin WebGL), usa la tienda 2D');
    const t3 = E.leerReal('cliente/tienda-3d.js');
    ok(/var THREE_URL = 'vendor\/three\.min\.js\?v=\d+';/.test(t3) && fs.existsSync(path.join(E.RAIZ, 'vendor/three.min.js')), 'el motor 3D se sirve desde tu propio sitio (no depende de otra web)');
    ok(/vendor\/THREE-LICENSE\.txt/.test(fs.readdirSync(path.join(E.RAIZ, 'vendor')).map((f) => 'vendor/' + f).join(' ')), 'con su licencia (MIT)');
    ok(!/#[0-9a-f]{3,6}\b/i.test(t3) && !/#[0-9a-f]{3,6}\b/i.test(E.leerReal('cliente/tienda-plano.js')), 'colores de la paleta');
    ok(/if\(_reducido\(\)\)\{ var fin = _r\.ruta\[_r\.ruta\.length - 1\];/.test(t3), 'con «reducir movimiento», llega sin animación');
    ok(/Math\.min\(_r\.calidad > 0 \? 1 : \(_tactil\(\) \? 1\.5 : 2\), global\.devicePixelRatio \|\| 1\)/.test(t3) && /if\(_quieto > 2 && t - _ult < 0\.1\) return;/.test(t3), 'cuida la batería: nitidez limitada y menos cuadros cuando nada se mueve');
    ok(/if\(fps < 27\)\{ _r\.calidad\+\+; _ls\('td_3dq', String\(_r\.calidad\)\); aplicarCalidad\(\); \}/.test(t3) && /_r\.calidad = Math\.min\(2, Number\(_ls\('td_3dq'\)\) \|\| 0\);/.test(t3) && /if\(!ocupado \|\| !_r \|\| _r\.calidad >= 2\) return;/.test(t3), 'calidad automática: si el celular va lento baja nitidez y distancia, y lo recuerda para la próxima');
    ok(/var _listos = \[\], _cola = \[\], _bajando = 0,/.test(t3) && /MAX_BAJANDO = \(_red\.saveData \|\| \/2g\|3g\/\.test\(_red\.effectiveType \|\| ''\)\) \? 3 : 6;/.test(t3) && /function sobreBlanco\(h, url, lado, ok, mal\)/.test(E.leerReal('cliente/tienda-3d-mundo.js')) && /global\.Mundo3d\.sobreBlanco\(\{T: T, token: token\}, url, lado, ok, mal\);/.test(t3) && /_cola\.push\(carta\);/.test(t3), 'las fotos de los estantes bajan de a 6 (3 con conexión lenta) y, si el servicio falla, la original se pinta sobre blanco');
    ok(/grupo\.add\(fusionar\(tablas, estante\)\);/.test(t3) && /if\(focos\.length\) grupo\.add\(fusionar\(focos,/.test(t3 + E.leerReal('cliente/tienda-3d-mundo.js')) && /_geos\[k\] \|\| \(_geos\[k\] = new T\.BoxGeometry/.test(t3), 'estantes y luces se dibujan juntos y las piezas iguales se reutilizan');
    const mu = E.leerReal('cliente/tienda-3d-mundo.js');
    ok(/lugares\.push\(\{x: -0\.02, z: 0\.5, r: -Math\.PI \/ 2\}, \{x: L \+ 0\.02, z: 0\.5, r: Math\.PI \/ 2\}\);/.test(mu) && /\[0\.5, L \/ 2, L - 0\.5\]\.forEach\(function\(x\)\{ lugares\.push\(\{x: x, z: 0\.03, r: Math\.PI\}\); \}\);/.test(mu), 'la isla muestra destacados por delante, por detrás y a los costados');
    ok(/'<section class="t3-hola" id="t3Hola" role="status"><b>Bienvenido a '/.test(mu) && /<span>¿Qué buscas hoy\?<\/span>/.test(mu) && /data-hola="' \+ h\.esc\(c\.id\)/.test(mu) && /setTimeout\(fuera, 9000\);/.test(mu), 'bienvenida con categorías para ir directo; se va sola');
    ok(/if\(_reducido\(\)\)\{ _r\.yo\.x = mapa\.dentro\.x \+ 0\.5; _r\.yo\.y = mapa\.dentro\.y \+ 0\.5; adentro\(\); \}/.test(t3) && /class="t3-saltar" id="t3Saltar">Saltar entrada<\/button>/.test(t3) && /irA\(mapa\.dentro\.x, mapa\.dentro\.y, adentro\)/.test(t3), 'se entra caminando desde la vereda; «Saltar entrada»; con movimiento reducido, adentro al instante');
    ok(/var fachada = mat\('g3'\);/.test(E.leerReal('cliente/tienda-3d-mundo.js')) && /texto\(String\(nombre \|\| 'TOTAL TOOLS'\)\.toUpperCase\(\), \{fondo: token\('t9'\)/.test(E.leerReal('cliente/tienda-3d-mundo.js')), 'fachada clara con letrero teal (ya no el rectángulo negro)');
    ok(/var COLGAR = \['manuales', 'accesorios', 'medicion', 'seguridad'\], NOM_COLGAR/.test(mu) && /function colgados\(m, productos, h\)/.test(mu) && /var colg = global\.Mundo3d \? global\.Mundo3d\.colgados\(mapa, d\.p, ayudas\)/.test(t3) && /tocables\.push\.apply\(tocables, colg\.cartas\);/.test(t3) && /k < 160/.test(mu) && /if\(!global\.Mundo3d\) await cargarScript\(MUNDO_URL\)/.test(t3), 'paredes con panel perforado y herramientas colgadas que se pueden tocar (máximo 160, del piso al techo)');
    ok(/m\.userData = \{p: p, g: g, lado: 'e', k: -1, cargada: false\};/.test(t3) && /cabeza\.length < 2/.test(t3), 'cabeceras de góndola con sus productos destacados');
    ok(/franjas\.push\(\[L - 0\.02, 0\.05, 0\.015/.test(t3) && /function tarjetaMat\(\)\{ return new T\.MeshBasicMaterial\(\{color: col\('g4'\)\}\); \}/.test(t3), 'franja de precio en cada repisa y tarjetas grises mientras baja la foto');
    ok(/function escU\(u\)\{ var s = String\(u \|\| ''\); return \/\^https:\\\/\\\/firebasestorage\\\.googleapis\\\.com\\\/\/\.test\(s\)/.test(t3), '⚠️ las fotos de los estantes solo vienen de tu Firebase');
    ok(/function abrirProducto\(codigo\)\{\s*if\(global\.Recorrido\.verProducto\) return global\.Recorrido\.verProducto\(codigo\);/.test(t3), 'dentro de la tienda 3D, el producto se ve ahí mismo (sin ir a la página formal)');
    ok(/v\.vuela = dest;/.test(t3) && /if\(v\.t >= 1\)\{ var cod = v\.p\.c, n = v\.cant; quitarVista\(v\); agregarBasico\(cod, n\); \}/.test(t3), '«Agregar» hace volar el producto a tu carrito y recién ahí lo suma');
    ok(/var DELFI_GLB = 'marca\/delfi\.glb';/.test(t3) && /global\.fetch\(DELFI_GLB, \{method: 'HEAD'\}\)/.test(t3), 'si subes el modelo 3D de Delfi (marca/delfi.glb), se usa ese en vez del armado en código');
    ok(/meta = _r\.delfiCasa \|\| \{x: dm\.position\.x, z: dm\.position\.z\};/.test(t3) && /var casa = \{x: mapa\.informes\.x \+ 0\.6, z: mapa\.informes\.y - 0\.35\};/.test(t3) && !/toby\.webp/.test(t3 + E.leerReal('cliente/tienda-3d-mundo.js')) && /etiqueta\('INFORMES', \{fondo: token\('t9'\)/.test(E.leerReal('cliente/tienda-3d-mundo.js')), 'en informes solo está Delfi, detrás del mostrador (sin la tortuga ni carteles negros)');
    ok(/var VISTA_EST = 3\.0, ALTO_EST = 2\.6, ALTO_SOBRE = 3\.5, PASO_ATRAS = 0\.9, PITCH_MIN = 0\.28, PITCH_MAX = 0\.72, DIST_MIN = 3, DIST_MAX = 8/.test(t3) && /Math\.max\(PITCH_MIN, Math\.min\(PITCH_MAX,/.test(t3) && /Math\.max\(DIST_MIN, Math\.min\(DIST_MAX,/.test(t3) && /cam: \{yaw: 0, pitch: 0\.42,/.test(t3), 'cámara detrás del hombro: no puede quedar encima del personaje (la vista de arriba solo con el botón)');
    ok(/pildora\(c \? c\.g : null\);/.test(t3) && !/abrirTira\(c \? c\.g : null\)/.test(t3) && /data-abrir-tira="' \+ esc\(g\.cat\) \+ '">Ver '/.test(t3) && /if\(!c && _r\.tira && !_r\.tira\.fija\)\{ _r\.tira = null; pintarTira\(\); \}/.test(t3), 'la franja de productos ya no aparece sola: una pastilla la ofrece y se cierra al alejarte');
    ok(/Td\.foto\(p0\.m \|\| p0\.t, alta \? ladoAlto\(\) : 256\)/.test(t3) && /function ladoAlto\(\)\{ return global\.innerWidth < 900 && !_r\.enEstante \? 512 : 1024; \}/.test(t3) && /CERCA_ALTA = 3\.2, MAX_ALTA = 12, MAX_NITIDAS = 16;/.test(t3) && /tx\.anisotropy = alta \? Math\.min\(8, _r\.render\.capabilities\.getMaxAnisotropy\(\)\) : \(_r && _r\.calidad > 0 \? 1 : 2\);/.test(t3), 'fotos con fondo blanco: 256 px lejos; las 12 más cercanas a 512 px en celular y 1024 en PC; como máximo 16 nítidas a la vez');
    ok(/if\(_listos\.length\) aplicarListo\(\);/.test(t3) && /try\{ _r\.render\.initTexture\(x\.tx\); \}catch\(e\)\{\}/.test(t3) && /if\(viejo && viejo !== x\.tx && viejo\.dispose\) viejo\.dispose\(\);/.test(t3), 'las fotos se suben a la tarjeta gráfica de a una por cuadro (sin tirones) y la anterior se libera');
    ok(/lb\.setOptions\(\{imageOrientation: 'flipY', premultiplyAlpha: 'none'\}\)/.test(t3) && /global\.createImageBitmap && \/Chrome\\\/\/\.test/.test(t3), 'en Chrome y Android la foto se decodifica fuera del hilo principal; en Safari, como siempre');
    ok(/if\(Math\.sqrt\(dx \* dx \+ dz \* dz\) > lejos\) gr\.userData\.cartas\.forEach\(descargar\);/.test(t3) && /u\.cargada = false; u\.alta = false; u\.pideAlta = false;/.test(t3) && /if\(!c\.userData\.cargada\)\{ if\(x\.tx\.dispose\) x\.tx\.dispose\(\); return; \}/.test(t3), 'las fotos de estantes lejanos se liberan: la memoria no crece al recorrer toda la tienda');
    ok(/var ocupado = _r\.acomp \|\| _bajando > 0 \|\| _listos\.length > 0 \|\|/.test(t3), 'la calidad automática se ajusta apenas entras (mientras cargan las fotos), no recién al caminar');
    ok(/\(global\.Tienda\.imgHtml && \(p\.t \|\| p\.m\) \? '<div class="t3-vfoto">'/.test(t3) && !/m\.visible = false/.test(t3), 'la foto del producto aparece completa dentro del panel (en celular y en PC)');
    ok(/function productosDe\(cat, filtro\)/.test(t3) && /var POR_TIRA = 20;/.test(t3), 'el estante muestra todos los productos de su categoría, de a 20');
    ok(/esc\(p\.n\)/.test(t3) && !/innerHTML = [^;]*\+ p\.n\b/.test(t3), '⚠️ los textos del catálogo se escapan en los paneles 3D');
    const idx = E.leer('functions/index.js');
    ok(/setCorsConfiguration\(\[\{\s*origin: ALLOWED_ORIGINS,\s*method: \["GET", "HEAD"\]/.test(idx), 'el almacén deja leer fotos solo a tus propias páginas (para los estantes 3D)');
  }

  bloque('Tienda en circuito para pasear y vender más');
  {
    const cats2 = ['inalambricas', 'electricas', 'accesorios', 'seguridad', 'medicion', 'jardin', 'manuales', 'otros', 'soldadura', 'almacenaje'].map((id) => ({id, n: id}));
    const pr = [];
    cats2.forEach((c, ci) => { for (let i = 0; i < 100; i++) pr.push({c: 'C' + ci + 'X' + (100 + i), n: c.id + i, k: c.id, t: 'https://firebasestorage.googleapis.com/x', p: 10 + i, de: i === 0 ? 1 : 0}); });
    const M = P.armarPlano(cats2, pr);
    const ultimas = M.gondolas.slice(-4).map((g) => g.cat);
    ok(M.gondolas[0].cat === 'inalambricas' && ultimas.slice(-2).every((c) => c === 'accesorios') && ultimas.includes('seguridad'), 'lo más buscado al fondo; accesorios y seguridad cerca de la caja');
    const filas = [...new Set(M.gondolas.map((g) => g.y))].sort((a, b) => a - b);
    const saltos = filas.slice(1).map((y, i) => y - filas[i]);
    ok(saltos.every((d) => d >= 4) && saltos.some((d) => d === 6), 'pasillos más anchos (cada 4) y un cruce cada 4 góndolas');
    ok(M.kiosko.x === 2 + P.LARGO + 1 && filas.some((y, i) => filas[i + 1] - y === 6 && M.kiosko.y === y + 3), 'la ruleta queda en un cruce del pasillo central, a mitad del recorrido');
    ok(M.fila.prods.length === 12 && M.fila.prods.every((p) => p.k === 'accesorios' || p.k === 'seguridad') && M.fila.prods[0].p <= M.fila.prods[11].p && M.celdas[M.fila.y0][M.fila.izq] === 2 && M.celdas[M.fila.y1][M.fila.der] === 2, 'fila guiada hacia la caja con dos exhibidores bajos de accesorios baratos');
    ok(P.camino(M, M.dentro, {x: M.caja.x + 1, y: M.caja.y - 1}) && M.fila.y1 === M.caja.y - 1, 'la fila desemboca en la caja (el cliente llega desde la tienda, por el lado del pasillo)');
    let sin = 0;
    M.gondolas.forEach((g) => g.caras.forEach((c) => c.slots.forEach((sl) => { const d = P.dondeEsta(M, sl.p.c); if (!d || !P.camino(M, M.dentro, d)) sin++; })));
    ok(sin === 0 && P.camino(M, M.dentro, {x: M.kiosko.x + 1, y: M.kiosko.y}) && P.camino(M, M.dentro, {x: M.caja.x + 1, y: M.caja.y - 1}), 'se llega a todo: cada producto, la ruleta y la caja');
    const mu = E.leerReal('cliente/tienda-3d-mundo.js');
    ok(/var fuente = \[lista, lista, nuevos\.length >= 6 \? nuevos : lista\]/.test(mu) && /NOVEDADES Y MÁS VENDIDOS/.test(mu) && /ip === 2 \? pn\.x1 - 0\.35/.test(mu), 'pared derecha: novedades y más vendidos, empezando junto a la entrada');
    const jg = E.leerReal('cliente/tienda-juegos.js');
    ok(/var base = R\.caja\(0\.9, 1\.0, 0\.6, R\.mat\('t8'\)\)/.test(jg), 'la ruleta tiene base de kiosko teal (sin bloque negro)');
  }

  bloque('Delfi con vida en informes');
  {
    const mu = E.leerReal('cliente/tienda-3d-mundo.js');
    ok(/if\(d < 4 && !r\.delfiVio\)\{ r\.delfiVio = true; r\.delfiOla = ahora \+ 1800; \}/.test(mu) && /br\.rotation\.z = -2\.2 \+ Math\.sin\(t \* 12\) \* 0\.45/.test(mu), 'te saluda con la mano cuando te acercas');
    ok(/if\(d < 2\.6 && quieto && !yaUso && !r\.viendo\)/.test(mu) && /if\(r\.delfiCerca > 2\.5 && !r\.delfiMsg\) r\.delfiMsg = OFRECE;/.test(mu) && /var OFRECE = '¿Te ayudo a encontrar algo\?';/.test(mu), 'si te quedas cerca, ofrece ayuda (si ya la usaste, solo saluda)');
    const t3 = E.leerReal('cliente/tienda-3d.js');
    ok(/if\(u\.informes \|\| u\.delfi\)\{ _ls\('td_delfi', '1'\);/.test(t3) && /o\.userData\.delfi = true; tocables\.push\(o\);/.test(t3), 'al tocarla se abre el chat de Toby');
    ok(/_r\.delfiSenala = \{x: d\.x \+ 0\.5, y: d\.y \+ 0\.5, hasta: Date\.now\(\) \+ 3000\};/.test(t3) && /if\(br\) br\.rotation\.z = -2\.3;/.test(mu), 'cuando buscas un producto, Delfi señala hacia allá');
  }

  bloque('Fotos derechas, cámara que no atraviesa y panel del producto');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = E.leerReal('cliente/tienda-3d-mundo.js'), css = E.leerReal('cliente/tienda-extra.css');
    ok(!/PlaneGeometry\(0\.17, 0\.17\), new T\.MeshBasicMaterial\(\{color: col\('blanco'\), side/.test(mu) && /m\.userData\.foto = true;/.test(mu) && /f\.lookAt\(cp\.x, _vf\.y, cp\.z\)/.test(t3), 'las fotos del carrito miran siempre hacia ti y nunca se ven volteadas');
    ok(/var m = new T\.Mesh\(geo, new T\.MeshBasicMaterial\(\{color: col\('blanco'\)\}\)\);/.test(t3) && /else \{ var t = texto\(p\.c, \{fondo: token\('blanco'\), color: token\('g9'\), fuente: 40, alto: 256\}\); m\.material\.map = t\.tex; m\.material\.needsUpdate = true; \}/.test(t3), 'la foto del producto solo se ve de frente; el código solo aparece si no hay foto');
    ok(/if\(cel && cel !== 9\)\{ sube = true; break; \}/.test(t3) && /py \+= \(Math\.max\(py, ALTO_SOBRE\) - py\) \* c\.su;/.test(t3) && /ALTO_SOBRE = 3\.5/.test(t3) && /c\.kk = k < \(c\.kk \|\| 1\) \? k :/.test(t3), 'ante una góndola la cámara sube por encima (no se pega al personaje); solo se acerca ante las paredes');
    ok(/if\(_r\.viendo\)\{ var vx = global\.document\.querySelector\('\.t3-vx'\);/.test(t3) && /Cierra el producto para seguir paseando/.test(t3) && /\.t3-vx\.t3-avisa\{animation:t3-avisa/.test(css), 'si tocas fuera del producto, la X parpadea y te avisa que cierres para seguir');
    ok(/\.t3-vista\{max-height:calc\(100% - 100px\);overflow:auto;/.test(css) && /\.t3-vista \.t3-vacc\{position:sticky;/.test(css) && /class="t3-vfila t3-vacc"/.test(t3), 'en PC la ficha larga se desplaza y «Agregar» queda fijo abajo');
  }

  bloque('Tienda con ambiente: piso guía, carteles, paredes llenas y agotados');
  {
    const mu = E.leerReal('cliente/tienda-3d-mundo.js'), t3 = E.leerReal('cliente/tienda-3d.js'), t = E.leerReal('cliente/tienda.js');
    ok(/function ambiente\(mp, h\)/.test(mu) && /h\.mat\('t2'\)/.test(mu) && /if\(global\.Mundo3d && global\.Mundo3d\.ambiente\) escena\.add\(global\.Mundo3d\.ambiente\(mapa, ayudas\)\);/.test(t3), 'un piso de color marca el recorrido principal');
    ok(/if\(vistos\[gd\.cat\]\) return; vistos\[gd\.cat\] = 1;/.test(mu) && /e\.position\.set\(esp \+ 0\.5, 3\.9, gd\.y \+ 0\.5\)/.test(mu), 'carteles colgados del techo con el nombre de cada sección');
    ok(!/tramo\(/.test(mu) && /new T\.PlaneGeometry\(largo, 3\.9\)/.test(mu) && /\[3\.4, 2\.8, 2\.2, 1\.6, 1\.0\]\.forEach/.test(mu), 'paredes llenas: panel perforado del piso al techo con cinco filas de productos (sin cajas que tapen las pantallas)');
    ok(/pj\.position\.set\(c\.largo \/ 2 - 0\.1, 0, 1\.25\); pj\.rotation\.y = Math\.PI;/.test(mu) && /dy = _r\.yo\.y - \(c\.y - 0\.5\)/.test(mu), 'el cajero atiende mirando hacia la tienda; se cobra al llegar por la fila');
    ok(/if\(u\.p && u\.p\.s === 0 && !u\.agotado\)/.test(t3) && /texto\('AGOTADO'/.test(t3) && /p\.s !== 0; \}\)\)\.sort/.test(E.leerReal('cliente/tienda-plano.js')), 'sin stock: etiqueta «AGOTADO» suave en el estante (y no sale en la fila de la caja)');
    ok(/p\.s === 0 \? 'Agotado por ahora' : 'Disponible'/.test(t) && /\(p\.s === 0 \? '<button type="button" class="td-pildora sec" data-avisame>Avísame cuando llegue<\/button>' : ''\)/.test(t) && /avísenme cuando llegue \*' \+ _v\.prod\.c/.test(t), 'en el catálogo, un agotado ofrece «Avísame cuando llegue» por WhatsApp');
  }

  bloque('Más vida dentro de la tienda');
  {
    const mu = E.leerReal('cliente/tienda-3d-mundo.js'), t3 = E.leerReal('cliente/tienda-3d.js'), ge = E.leerReal('cliente/tienda-3d-gente.js'), jg = E.leerReal('cliente/tienda-juegos.js');
    ok(/function musica\(on\)/.test(mu) && /sal\.gain\.value = 0\.035;/.test(mu) && /data-musica aria-checked="/.test(mu) && !/musica\(true\)/.test(t3 + mu), 'música ambiente suave: apagada por defecto, se enciende desde «Pasillos»');
    ok(/if\(global\.Mundo3d && global\.Mundo3d\.sonando && global\.Mundo3d\.sonando\(\)\) global\.Mundo3d\.musica\(false\);/.test(t3), 'al salir del 3D la música se apaga');
    ok(/if\(_ofertas\[g\.cat\]\) return;/.test(mu) && /<small>En este pasillo<\/small>/.test(mu) && /setTimeout\(function\(\)\{ if\(e\.parentNode\) e\.remove\(\); \}, 6000\);/.test(mu), 'al entrar a un pasillo aparece su producto destacado (una vez por sección, se va solo)');
    ok(/function pantallas\(mp, productos, h, pinta\)/.test(mu) && /pn\.k \+= 3; poner\(pn\);/.test(mu) && /clearInterval\(t\)/.test(mu), 'pantallas en las paredes que rotan destacados y se detienen al salir');
    ok(/if\(hallados === 3\) setTimeout\(abrirRuleta, 1500\);/.test(jg), 'al encontrar los 3 Tobys se abre la ruleta con el giro extra');
    ok(/if\(\(o\.carro \|\| 0\) > antes\)/.test(ge) && /R\.etiqueta\('\+' \+/.test(ge) && !/side: T\.DoubleSide/.test(ge), 'cuando otro cliente agrega algo, se ve un «+1» sobre su carrito (y sus fotos no salen volteadas)');
  }

  bloque('Productos siempre a la vista');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js');
    ok(/var est = _r\.cerca && !_r\.planta && !_r\.andando && !_r\.libre;/.test(t3) && /pz = cara \+ sg \* VISTA_EST; py = ALTO_EST;/.test(t3), 'frente a un estante la cámara sube sobre la góndola de atrás y mira el estante desde una distancia cómoda');
    ok(/var vert = _r\.camara\.aspect < 1, hom = vert \? 0\.25 : 0\.45;/.test(t3) && /px = Math\.max\(0\.4, Math\.min\(m\.W - 0\.4, yo\.x \+ sg \* hom\)\)/.test(t3) && /lx = yo\.x \+ sg \* \(hom \+ \(vert \? 0\.2 : 0\.65\)\)/.test(t3), 'cámara sobre el hombro: el personaje queda a un costado y el estante ocupa el resto (más corrida en PC, menos en celular)');
    ok(!/pjOp|x\.material\.opacity = _r\.pjOpV/.test(t3), 'el personaje y el carrito ya no se vuelven transparentes');
    ok(/dy = meta - yo\.y;\n    if\(Math\.abs\(dy\) > 1\.5\) return;/.test(t3), 'si saltas lejos (guía, entrada) el acomodo no te arrastra hacia el estante anterior');
    ok(/function acomodar\(dt\)/.test(t3) && /meta = \(sg > 0 \? c\.g\.y \+ 1 : c\.g\.y\) \+ sg \* PASO_ATRAS/.test(t3) && /PASO_ATRAS = 0\.9/.test(t3) && /var rot = \(sg > 0 \? Math\.PI : 0\) \+ sg \* 0\.3/.test(t3), 'al detenerte frente al estante das un paso atrás y giras un poco hacia él, como quien mira productos');
    ok(/var cx = es \? yo\.x - sgc \* 0\.55 : yo\.x \+ ladoX \* 0\.6 \+ atrasX \* 0\.25/.test(t3), 'el carrito se estaciona a tu lado, del lado de afuera de la imagen');
    ok(/var fov = est && _r\.camara\.aspect < 1 \? 62 : 50;/.test(t3), 'en celular vertical la cámara abre un poco el ángulo para que entre el estante');
    ok(/function ladoAlto\(\)\{ return global\.innerWidth < 900 && !_r\.enEstante \? 512 : 1024; \}/.test(t3) && /Math\.min\(8, _r\.render\.capabilities\.getMaxAnisotropy\(\)\)/.test(t3), 'frente al estante las fotos cercanas cargan en alta (1024) también en celular, con la máxima nitidez');
    ok(/var meta = v\.sale \? v\.desde : fl \? fl\.pos : v\.desde\.clone\(\)\.lerp\(_r\.camara\.position, 0\.06\);/.test(t3) && !/function posVista/.test(t3), 'en celular el producto sobresale un poco en su estante con borde teal (la foto va en el panel)');
    ok(/cp\.set\(cp\.x \+ \(px - cp\.x\) \* fc,/.test(t3) && /fc = _reducido\(\) \|\| !c\.listo \? 1 :/.test(t3), 'la cámara se mueve suave entre vistas (al instante con movimiento reducido)');
  }

  bloque('Foto del producto flotante dentro del espacio visible (PC)');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = E.leerReal('cliente/tienda-3d-mundo.js'), css = E.leerReal('cliente/tienda-extra.css');
    ok(/var fl = !v\.sale && global\.innerWidth >= 900 \? global\.Mundo3d\.flotante\(_r\) : null;/.test(t3) && /var tope = fl \? fl\.esc : 0\.55;/.test(t3), 'en PC la foto vuelve a flotar; en celular el producto sobresale en su estante');
    ok(/var der = pan \? pan\.getBoundingClientRect\(\)\.left - lien\.left - 24 : lien\.width \* 0\.7, izq = 24/.test(mu) && /new T\.Vector3\(nx, ny, 0\.5\)\.unproject\(cam\)/.test(mu) && /Math\.min\(visH \* 0\.62, anchoMundo \* 0\.82\) \/ 1\.08/.test(mu), 'se ubica en el espacio libre entre el borde y el panel y se ajusta para verse completa');
    ok(/if\(der - izq < 160\) return null;/.test(mu), 'si no hay espacio libre suficiente, no flota');
    ok(/@media \(min-width:900px\)\{\.t3-vfoto\{display:none\}\}/.test(css), 'en PC la foto no se repite dentro del panel');
  }

  bloque('Controles cómodos en celular y PC');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), css = E.leerReal('cliente/tienda-extra.css');
    ok(/e\.pointerType === 'touch' && e\.clientX - cv\.getBoundingClientRect\(\)\.left < cv\.clientWidth \* 0\.45 && ids\.length === 1\)\{ joyId = e\.pointerId; empiezaJoy\(e\);/.test(t3) && /joy\.classList\.add\('t3-joy-on'\)/.test(t3) && /\.t3-joy\.t3-joy-on\{opacity:1\}/.test(css), 'celular: el joystick aparece donde apoyas el pulgar (mitad izquierda) y vuelve a su lugar al soltar');
    ok(/if\(arr\.mov && _r\.enEstante && Math\.abs\(dx\) > 45 && Math\.abs\(dx\) > Math\.abs\(dy\)\)\{ lateral\(dx < 0 \? 1 : -1\);/.test(t3), 'frente a un estante, deslizar a los lados recorre los productos');
    ok(/if\(e\.key === 'ArrowLeft' \|\| e\.key === 'ArrowRight'\)\{ e\.preventDefault\(\); lateral\(/.test(t3) && /if\(e\.key === 'Enter'\)\{ e\.preventDefault\(\); abrirCentro\(\); return; \}/.test(t3) && /if\(e\.key === 'Escape'\)\{ _r\.libre = true; return; \}/.test(t3) && /!_r\.andando && !_r\.libre;/.test(t3) && /if\(andando\) _r\.libre = false;/.test(t3), 'PC: ← → recorren el estante, Enter abre el del centro y Esc sale');
    ok(/data-lat="-1" aria-label="Productos a la izquierda"/.test(t3) && /data-lat="1" aria-label="Productos a la derecha"/.test(t3) && /\.t3-lat\{[^}]*width:44px;height:44px/.test(css), 'botones ‹ › junto a la pastilla, accesibles y de buen tamaño');
    ok(/Math\.max\(g\.x \+ 0\.5, Math\.min\(g\.x \+ g\.largo - 0\.5,/.test(t3), 'recorrer el estante no te saca de la góndola');
  }

  bloque('Tienda más pequeña y llena');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = E.leerReal('cliente/tienda-3d-mundo.js'), css = E.leerReal('cliente/tienda-extra.css');
    const cats3 = ['inalambricas', 'jardin', 'medicion', 'soldadura', 'electricas', 'manuales'].map((id) => ({id, n: id}));
    const pr = []; cats3.forEach((c, ci) => { for (let i = 0; i < 90; i++) pr.push({c: 'Z' + ci + 'X' + (100 + i), n: c.id + i, k: c.id, t: 'https://firebasestorage.googleapis.com/x', de: i < 3 ? 1 : 0}); });
    const M = P.armarPlano(cats3, pr);
    ok(P.LARGO === 10 && M.ESTANTES === 4 && P.POR_GONDOLA === 80, 'góndolas más largas y de 4 repisas: entran 80 productos en cada una (antes 48)');
    const zs = M.gondolas.map((g) => g.zona), cambios = zs.filter((z, i) => i && z !== zs[i - 1]).length;
    ok(zs[0] === 'electricidad' && cambios === new Set(zs).size - 1 && zs.includes('jardin') && zs.includes('soldadura') && zs.includes('taller'), 'zonas temáticas juntas (taller, electricidad, soldadura, jardín), empezando por lo más buscado');
    ok(P.zona({id: 'x', n: 'Jardinería'}) === 'jardin' && P.zona({id: 'inalambricas', n: 'Inalámbricas'}) === 'electricidad' && P.zona({id: 'soldadura', n: 'Soldadura'}) === 'soldadura' && P.zona({id: 'manuales', n: 'Manuales'}) === 'taller', 'cada categoría cae en su zona');
    const g0 = M.gondolas[0], prim = g0.caras[0].slots.slice(0, 10);
    ok(P.ORDEN_EST[0] === 2 && prim.every((s) => s.estante === 2) && g0.caras[0].slots[0].p.de === 1, 'lo destacado va a la altura de los ojos (tercera repisa), luego la segunda, la de arriba y al final la de abajo');
    ok(M.cajas.length === 2 && M.cajas[1].y === M.caja.y && M.celdas[M.cajas[1].y][M.cajas[1].x] === 3 && P.camino(M, M.dentro, {x: M.cajas[1].x + 1, y: M.cajas[1].y - 1}), 'dos cajas junto a la salida y se llega a ambas');
    ok(/var ALTOS = \[0\.32, 0\.82, 1\.32, 1\.82\];/.test(t3) && /\[L, 2\.3, 0\.06, L \/ 2, 1\.2, 0\.5\]/.test(t3) && /cartel\.position\.set\(L \/ 2, 2\.8, 0\.5\)/.test(t3), 'la góndola 3D tiene 4 repisas y su cartel queda encima');
    ok(/var sitios = \[\{x: esp, z: 2 \+ \(fin - 2\) \* 0\.3, r: 0, dos: true\}/.test(mu) && /return \{x: c\.x \+ c\.largo \/ 2, z: c\.y \+ 0\.5, r: Math\.PI, y: 3\.35\}/.test(mu) && /varas\.push\(/.test(mu), 'pantallas colgadas del techo sobre el pasillo central (de dos caras) y sobre cada caja, a la vista');
    ok(/for\(var t = 0\.15; t < 0\.95; t \+= 0\.2\)/.test(mu) && /f\.rotation\.set\(-Math\.PI \/ 2, 0, Math\.atan2\(-ux \/ l, -uz \/ l\)\)/.test(mu) && /'‹  CAJAS  ›'/.test(mu), 'flechas en el piso hacia las cajas y un cartel CAJAS visible desde el pasillo central');
    ok(/id="t3IrCaja" data-ircaja hidden>Ir a la caja</.test(t3) && /if\(b\.hasAttribute\('data-ircaja'\)\)\{ irCaja\(\); return; \}/.test(t3) && /b\.hidden = !n \|\| !!_r\.enCaja \|\| !!_r\.viendo;/.test(mu) && /\.t3-ircaja\{[^}]*min-height:44px/.test(css), 'botón «Ir a la caja» cuando el carrito tiene productos; te lleva a la caja más cercana');
    ok(/function cajaCerca\(_r\)/.test(mu) && /if\(_r\.luces && _r\.luces\[ic\]\) _r\.luzCaja = _r\.luces\[ic\];/.test(mu), 'cobra la caja a la que te acercas (su cajero y su escáner)');
    ok(/porZona\[z\]/.test(mu) && /opacity: 0\.2, depthWrite: false/.test(mu) && /'ZONA ' \+ ZONA_NOM\[z\]/.test(mu), 'cada zona con piso de color suave y su cartel');
    ok(/if\(ip < 2 && p\.k !== ultima && i - desde >= 3 && NOM_COLGAR\[p\.k\]\)/.test(mu) && /lim = \[60, 50, 50\]\[ip\]/.test(mu) && /tx\.repeat\.set\(ancho \/ 1\.6, alto \/ 1\.6\)/.test(mu), 'carteles por categoría; los productos se reparten entre las tres paredes y el panel lleva herramientas dibujadas para verse lleno');
  }

  bloque('Intención: imán, resaltado y siguiente pasillo');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = E.leerReal('cliente/tienda-3d-mundo.js');
    ok(/if\(andando \|\| _r\.cerca \|\| _r\.planta \|\| _r\.viendo \|\| _r\.libre\) _r\.imanT = 0; else global\.Mundo3d\.iman\(_r, dt\);/.test(t3) && /var yo = _r\.yo, cz = Math\.cos\(yo\.rot\), d = cz < -0\.8 \? -1 : cz > 0\.8 \? 1 : 0;/.test(mu) && /if\(!c \|\| c\.lado !== \(d < 0 \? 's' : 'n'\)\)\{ _r\.imanT = 0; return; \}/.test(mu) && /if\(_r\.imanT < 0\.5\) return;/.test(mu), 'imán: si te detienes mirando un estante cercano, a medio segundo te acercas y se encuadra solo');
    ok(/_r\.h\.libreEn\(yo\.x, yo\.y \+ dy \* f\)/.test(mu), 'el imán no atraviesa nada');
    ok(/acomodar\(dt\); global\.Mundo3d\.marcar\(_r, centro\(\)\);/.test(t3) && /_r\.marco\.position\.set\(ce\.g\.x \+ ce\.sl\.k \+ 0\.5, 0\.56 \+ ce\.sl\.estante \* 0\.5, ce\.g\.y \+ \(ce\.sg > 0 \? 0\.985 : 0\.015\)\)/.test(mu) && /if\(_r\.marco && \(!est \|\| _r\.viendo\)\) _r\.marco\.visible = false;/.test(t3), 'resaltado: un marco teal muestra el producto al que apuntas (el que abre Enter)');
    ok(/function abrirCentro\(\)\{ var ce = centro\(\); if\(ce\) verProducto\(ce\.sl\.p\.c\); \}/.test(t3) && /Math\.abs\(sl\.k - k\) \* 3 \+ Math\.abs\(sl\.estante - 2\)/.test(t3), 'Enter abre justo el producto resaltado (el de tu columna, a la altura de los ojos)');
    ok(/var fin = pos !== meta && n > 0; if\(fin !== !!_r\.finEst\)\{ _r\.finEst = fin; pildora\(g\); \}/.test(t3) && /sig = _r\.finEst && _r\.mapa\.gondolas\[g\.i \+ 1\]/.test(t3) && /'">Siguiente: ' \+ esc\(sig\.n\)/.test(t3), 'al final del estante aparece «Siguiente: <pasillo> ›»');
    ok(/if\(ng\) irA\(ng\.x \+ 1, ng\.y \+ 1, function\(\)\{ mirarHacia\(\{lado: 's', g: ng\}\); \}\);/.test(t3) && /_r\.cerca = c; _r\.finEst = false;/.test(t3), 'y te lleva al comienzo del siguiente estante');
  }

  bloque('Documentación y ayuda de la tienda nueva');
  {
    const doc = E.leerReal('docs/CATALOGO.md'), ay = E.leerReal('panel/pantalla/ayuda.js'), css = E.leerReal('cliente/tienda-extra.css');
    ok(/## Cámara: encuadre sobre el hombro/.test(doc) && /## Controles e intención/.test(doc) && /21 góndolas y 57 m de largo \(antes 30 y 75\)/.test(doc), 'la documentación explica el encuadre, los controles y la tienda más corta');
    ok(/¿Cómo miran los clientes un estante en la tienda 3D\?/.test(ay) && /¿Por qué la tienda 3D es más corta ahora\?/.test(ay) && /var VERSION = 40;/.test(E.leerReal('panel/pantalla/ayuda-puerta.js')), 'la Ayuda del panel lo cuenta en palabras simples (y se renueva)');
    ok(/@media \(max-width:600px\)\{\.t3-oferta\{max-width:calc\(100vw - 24px\)\}\.t3-ircaja\{top:auto;bottom:calc\(150px/.test(css) && /\.t3-con-tira \.t3-ircaja\{display:none\}/.test(css), 'en celular «Ir a la caja» baja para no chocar con el aviso del pasillo');
  }
};

