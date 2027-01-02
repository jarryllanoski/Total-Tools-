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
    ok(man.length === 3 && man[0].parte === 1 && man[2].partes === 3, 'una categoría grande se reparte en varias góndolas de 3 repisas (Manuales 1/3, 2/3, 3/3)');
    ok(m.gondolas.every((g) => g.caras.reduce((a, c) => a + c.slots.length, 0) <= P.POR_GONDOLA), 'cada góndola muestra hasta ' + P.POR_GONDOLA + ' productos (dos caras, tres estantes)');
    const enEstantes = new Set(m.gondolas.flatMap((g) => g.caras.flatMap((c) => c.slots.map((s) => s.p.c))));
    ok(enEstantes.size === 135, 'todos los productos están en algún estante: ' + enEstantes.size);
    ok(man[0].caras[0].slots[0].p.c === 'THX1077', 'los destacados van primero, a la vista');
    ok(!m.gondolas.some((g) => g.cat === 'vacia'), 'categorías vacías no ocupan lugar');
    const muchos = [];
    for (let i = 0; i < 1000; i++) muchos.push({c: 'X' + i + 'A', n: 'x', k: 'manuales'});
    ok(P.armarPlano(cats, muchos).gondolas.length === P.MAX_GONDOLAS_CAT, 'tope de góndolas por categoría (lo demás, en «Ver todo»)');
    ok(m.celdas.filter((f) => f[m.mx] === 9).length === m.H - m.puerta.ancho && P.libre(m, m.mx, m.puerta.y + 1) && m.celdas[m.muro].slice(0, m.mx + 1).every((x) => x === 9), 'la fachada (lado de la entrada) es pared salvo la puerta, y el fondo del local está cerrado');
    ok(m.inicio.x > m.mx && m.dentro.x < m.mx && m.dentro.y === m.puerta.y + 1, 'se empieza afuera, en la vereda, y se entra caminando derecho por la puerta');
    ok(m.mostrador.orbita && m.mostrador.x === m.mx - 8 && m.mostrador.y === m.dentro.y - 3 && m.dentro.x === m.mx - 5 && [m.mx - 9, m.mx - 8, m.mx - 7, m.mx - 6].every((x) => m.celdas[m.dentro.y][x] === 0), 'Destacados en órbita a un costado de la entrada: el camino de la puerta al pasillo principal queda libre');
    ok(m.informes.x === m.mx - 3 && m.informes.y < m.dentro.y && m.caja.y > m.dentro.y && m.caja.x > m.pasillo, 'Delfi a la derecha de la entrada; la caja adelante a la izquierda, junto a la salida');
    ok(m.kiosko.x === 2 + P.LARGO + 1 && m.kiosko.y < m.muro - 8, 'la ruleta va en el pasillo central, tierra adentro (para que recorras la tienda)');
    ok(m.celdas[m.mostrador.y][m.mostrador.x] === 2 && m.celdas[m.mostrador.y][m.mostrador.x + 1] === 0 && P.camino(m, m.dentro, {x: m.mostrador.x, y: m.mostrador.y + 1}), 'el pedestal ocupa una sola celda y se llega a él');
  }

  bloque('Tienda 3D: caminar y ubicar productos');
  {
    const r = P.camino(m, m.inicio, m.dentro);
    ok(r && r.every((p) => P.libre(m, p.x, p.y)) && r.some((p) => p.x === m.mx), 'de la vereda al interior, por la puerta');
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
    ok(/var _listos = \[\], _cola = \[\], _bajando = 0,/.test(t3) && /MAX_BAJANDO = \(_red\.saveData \|\| \/2g\|3g\/\.test\(_red\.effectiveType \|\| ''\)\) \? 3 : 6;/.test(t3) && /function sobreBlanco\(h, url, lado, ok, mal\)/.test((E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js'))) && /global\.Mundo3d\.sobreBlanco\(\{T: T, token: token\}, url, lado, ok, mal\);/.test(t3) && /_cola\.push\(carta\);/.test(t3), 'las fotos de los estantes bajan de a 6 (3 con conexión lenta) y, si el servicio falla, la original se pinta sobre blanco');
    ok(/grupo\.add\(fusionar\(tablas, estante\)\);/.test(t3) && /if\(focos\.length\) grupo\.add\(fusionar\(focos,/.test(t3 + (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js'))) && /_geos\[k\] \|\| \(_geos\[k\] = new T\.BoxGeometry/.test(t3), 'estantes y luces se dibujan juntos y las piezas iguales se reutilizan');
    const mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js'));
    ok(/new T\.CylinderGeometry\(0\.5, 0\.56, 0\.42, 28\)/.test(mu) && /c\.position\.set\(Math\.cos\(a\) \* 0\.95, Math\.sin\(i \* 1\.7\) \* 0\.12, Math\.sin\(a\) \* 0\.95\)/.test(mu) && /c\.rotation\.y = Math\.atan2\(cam\.x - _vo\.x, cam\.z - _vo\.z\) - o\.rotation\.y;/.test(mu) && /o\.rotation\.y \+= dt \* \(cerca \? 0\.06 : 0\.35\)/.test(mu) && /var s = cerca && c === mejor \? 1\.25 : 1;/.test(mu), 'órbita de destacados: pedestal luminoso, productos que flotan de frente a ti, se frena al acercarte y el más cercano se adelanta');
    ok(/'<section class="t3-hola" id="t3Hola" role="status"><b>Bienvenido a '/.test(mu) && /<span>¿Qué buscas hoy\?<\/span>/.test(mu) && /data-hola="' \+ h\.esc\(c\.id\)/.test(mu) && /setTimeout\(fuera, 9000\);/.test(mu), 'bienvenida con categorías para ir directo; se va sola');
    ok(/if\(_reducido\(\)\)\{ _r\.yo\.x = mapa\.dentro\.x \+ 0\.5; _r\.yo\.y = mapa\.dentro\.y \+ 0\.5; adentro\(\); \}/.test(t3) && /class="t3-saltar" id="t3Saltar">Saltar entrada<\/button>/.test(t3) && /irA\(mapa\.dentro\.x, mapa\.dentro\.y, adentro\)/.test(t3), 'se entra caminando desde la vereda; «Saltar entrada»; con movimiento reducido, adentro al instante');
    ok(/var fachada = mat\('g3'\);/.test((E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js'))) && /texto\(String\(nombre \|\| 'TOTAL TOOLS'\)\.toUpperCase\(\), \{fondo: token\('t9'\)/.test((E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js'))), 'fachada clara con letrero teal (ya no el rectángulo negro)');
    ok(/var COLGAR = \['manuales', 'accesorios', 'medicion', 'seguridad'\], NOM_COLGAR/.test(mu) && /function colgados\(m, productos, h\)/.test(mu) && /var colg = global\.Mundo3d \? global\.Mundo3d\.colgados\(mapa, d\.p, ayudas\)/.test(t3) && /tocables\.push\.apply\(tocables, colg\.cartas\);/.test(t3) && /k < 160/.test(mu) && /if\(!global\.Mundo3d\) await cargarScript\(MUNDO_URL\)/.test(t3), 'paredes con panel perforado y herramientas colgadas que se pueden tocar (máximo 160, del piso al techo)');
    ok(/m\.userData = \{p: p, g: g, lado: 'e', k: -1, cargada: false\};/.test(t3) && /cabeza\.length < 2/.test(t3), 'cabeceras de góndola con sus productos destacados');
    ok(/franjas\.push\(\[L - 0\.02, 0\.05, 0\.015/.test(t3) && /function tarjetaMat\(\)\{ return new T\.MeshBasicMaterial\(\{color: col\('g4'\)\}\); \}/.test(t3), 'franja de precio en cada repisa y tarjetas grises mientras baja la foto');
    ok(/function escU\(u\)\{ var s = String\(u \|\| ''\); return \/\^https:\\\/\\\/firebasestorage\\\.googleapis\\\.com\\\/\/\.test\(s\)/.test(t3), '⚠️ las fotos de los estantes solo vienen de tu Firebase');
    ok(/function abrirProducto\(codigo\)\{\s*if\(global\.Recorrido\.verProducto\) return global\.Recorrido\.verProducto\(codigo\);/.test(t3), 'dentro de la tienda 3D, el producto se ve ahí mismo (sin ir a la página formal)');
    ok(/v\.vuela = dest;/.test(t3) && /if\(v\.t >= 1\)\{ var cod = v\.p\.c, n = v\.cant; quitarVista\(v\); agregarBasico\(cod, n\); \}/.test(t3), '«Agregar» hace volar el producto a tu carrito y recién ahí lo suma');
    ok(/var DELFI_GLB = 'marca\/delfi\.glb';/.test(t3) && /global\.fetch\(DELFI_GLB, \{method: 'HEAD'\}\)/.test(t3), 'si subes el modelo 3D de Delfi (marca/delfi.glb), se usa ese en vez del armado en código');
    ok(/meta = _r\.delfiCasa \|\| \{x: dm\.position\.x, z: dm\.position\.z\};/.test(t3) && /var casa = \{x: mapa\.informes\.x \+ 0\.6, z: mapa\.informes\.y - 0\.35\};/.test(t3) && !/toby\.webp/.test(t3 + (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js'))) && /h\.etiqueta\('DELFI · TE AYUDO'/.test((E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js'))) && !/caja\(1\.2, 0\.9, 0\.6, mat\('g10'\)\)/.test(E.leerReal('cliente/tienda-3d-mundo.js')), 'en informes solo está Delfi, flotando como holograma sobre su base (sin escritorio, sin la tortuga ni carteles negros)');
    ok(/var MEDIO_GIRO = 0\.55, ALTO_SOBRE = 3\.0, PITCH_MIN = 0\.28, PITCH_MAX = 0\.72, DIST_MIN = 3, DIST_MAX = 8/.test(t3) && /Math\.max\(PITCH_MIN, Math\.min\(PITCH_MAX,/.test(t3) && /Math\.max\(DIST_MIN, Math\.min\(DIST_MAX,/.test(t3) && /cam: \{yaw: Math\.PI \/ 2, base: Math\.PI \/ 2, pitch: 0\.42,/.test(t3), 'cámara detrás del hombro: no puede quedar encima del personaje (la vista de arriba solo con el botón)');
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
    ok(M.fila.prods.length === 8 && M.caja.imp.length === 4 && M.fila.prods.concat(M.caja.imp).every((p) => p.k === 'accesorios' || p.k === 'seguridad') && M.caja.imp[0].p <= M.fila.prods[7].p && M.celdas[M.fila.y0][M.fila.x0] === 2 && M.celdas[M.fila.y1][M.fila.x1] === 2, 'fila corta de «Último momento» con dos exhibidores bajos de accesorios baratos, y los más baratos en el frente de la caja');
    ok(P.camino(M, M.dentro, M.caja.frente) && P.camino(M, M.caja.frente, M.inicio) && M.fila.x1 + 1 === M.caja.frente.x && M.caja.frente.y > M.fila.y0 && M.caja.frente.y < M.fila.y1, 'la fila desemboca en la boca de la caja y al pagar se sale derecho por la puerta');
    ok(M.caja.u && M.caja.x === M.mx - 3 && [0, 1, 2, 3].every((k) => M.celdas[M.caja.y + k][M.caja.x] === 3) && M.celdas[M.caja.y][M.mx - 1] === 3 && M.celdas[M.caja.y + 3][M.mx - 1] === 3 && M.celdas[M.caja.y + 1][M.mx - 1] === 0 && M.caja.y > M.puerta.y + M.puerta.ancho - 1, 'caja en media U pegada al frente, a la izquierda de la puerta al entrar, con el cajero adentro');
    let sin = 0;
    M.gondolas.forEach((g) => g.caras.forEach((c) => c.slots.forEach((sl) => { const d = P.dondeEsta(M, sl.p.c); if (!d || !P.camino(M, M.dentro, d)) sin++; })));
    ok(sin === 0 && P.camino(M, M.dentro, {x: M.kiosko.x + 1, y: M.kiosko.y}) && P.camino(M, M.dentro, {x: M.caja.x + 1, y: M.caja.y - 1}), 'se llega a todo: cada producto, la ruleta y la caja');
    const mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js'));
    ok(/var fuente = \[lista, lista, nuevos\.length >= 6 \? nuevos : lista\]/.test(mu) && /NOVEDADES Y MÁS VENDIDOS/.test(mu) && /ip === 2 \? pn\.x1 - 0\.35/.test(mu), 'pared derecha: novedades y más vendidos, empezando junto a la entrada');
    const jg = E.leerReal('cliente/tienda-juegos.js');
    ok(/var base = R\.caja\(0\.9, 1\.0, 0\.6, R\.mat\('t8'\)\)/.test(jg), 'la ruleta tiene base de kiosko teal (sin bloque negro)');
  }

  bloque('Delfi con vida en informes');
  {
    const mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js'));
    ok(/if\(d < 4 && !r\.delfiVio\)\{ r\.delfiVio = true; r\.delfiOla = ahora \+ 1800; \}/.test(mu) && /br\.rotation\.z = -2\.2 \+ Math\.sin\(t \* 12\) \* 0\.45/.test(mu), 'te saluda con la mano cuando te acercas');
    ok(/if\(d < 2\.6 && quieto && !yaUso && !r\.viendo\)/.test(mu) && /if\(r\.delfiCerca > 2\.5 && !r\.delfiMsg\) r\.delfiMsg = OFRECE;/.test(mu) && /var OFRECE = '¿Te llevo a algún pasillo\?';/.test(mu), 'si te quedas cerca, ofrece ayuda (si ya la usaste, solo saluda)');
    const t3 = E.leerReal('cliente/tienda-3d.js');
    ok(/if\(u\.informes \|\| u\.delfi\)\{ _ls\('td_delfi', '1'\);/.test(t3) && /o\.userData\.delfi = true; tocables\.push\(o\);/.test(t3), 'al tocarla se abre el chat de Toby');
    ok(/_r\.delfiSenala = \{x: d\.x \+ 0\.5, y: d\.y \+ 0\.5, hasta: Date\.now\(\) \+ 3000\};/.test(t3) && /if\(br\) br\.rotation\.z = -2\.3;/.test(mu), 'cuando buscas un producto, Delfi señala hacia allá');
  }

  bloque('Fotos derechas, cámara que no atraviesa y panel del producto');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js')), css = E.leerReal('cliente/tienda-extra.css');
    ok(!/PlaneGeometry\(0\.17, 0\.17\), new T\.MeshBasicMaterial\(\{color: col\('blanco'\), side/.test(mu) && /m\.userData\.foto = true;/.test(mu) && /f\.lookAt\(cp\.x, _vf\.y, cp\.z\)/.test(t3), 'las fotos del carrito miran siempre hacia ti y nunca se ven volteadas');
    ok(/var m = new T\.Mesh\(geo, new T\.MeshBasicMaterial\(\{color: col\('blanco'\)\}\)\);/.test(t3) && /else \{ var t = texto\(p\.c, \{fondo: token\('blanco'\), color: token\('g9'\), fuente: 40, alto: 256\}\); m\.material\.map = t\.tex; m\.material\.needsUpdate = true; \}/.test(t3), 'la foto del producto solo se ve de frente; el código solo aparece si no hay foto');
    ok(/if\(cel && cel !== 9\)\{ sube = true; break; \}/.test(t3) && /py \+= \(Math\.max\(py, ALTO_SOBRE\) - py\) \* c\.su;/.test(t3) && /ALTO_SOBRE = 3\.0/.test(t3) && /c\.kk = k < \(c\.kk \|\| 1\) \? k :/.test(t3), 'ante una góndola la cámara sube por encima (no se pega al personaje); solo se acerca ante las paredes');
    ok(/if\(_r\.viendo\)\{ var vx = global\.document\.querySelector\('\.t3-vx'\);/.test(t3) && /Cierra el producto para seguir paseando/.test(t3) && /\.t3-vx\.t3-avisa\{animation:t3-avisa/.test(css), 'si tocas fuera del producto, la X parpadea y te avisa que cierres para seguir');
    ok(/\.t3-vista\{max-height:calc\(100% - 100px\);overflow:auto;/.test(css) && /\.t3-vista \.t3-vpie\{position:sticky;bottom:-20px;z-index:1;display:grid;gap:8px;margin:0 -20px -20px;padding:10px 20px 14px;background:var\(--blanco\)\}/.test(css) && /<div class="t3-vpie"><div class="t3-vfila t3-vacc">/.test(t3), 'en PC la ficha larga se desplaza y el bloque de compra (Agregar, Preguntar a Delfi y Compartir) queda fijo abajo, completo y sin línea');
    ok(/\.t3-vpie \.t3-vfila\{display:grid;grid-template-columns:1fr 1fr;gap:8px\}\.t3-vpie \.td-cant\{width:100%;/.test(css) && !/\.t3-vpie\{[^}]*border-top/.test(css), 'las dos filas en columnas iguales: cantidad alineada con Preguntar, Agregar con Compartir');
  }

  bloque('Tienda con ambiente: piso guía, carteles, paredes llenas y agotados');
  {
    const mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js')), t3 = E.leerReal('cliente/tienda-3d.js'), t = E.leerReal('cliente/tienda.js');
    ok(/function ambiente\(mp, h\)/.test(mu) && /h\.mat\('t2'\)/.test(mu) && /if\(global\.Mundo3d && global\.Mundo3d\.ambiente\) escena\.add\(global\.Mundo3d\.ambiente\(mapa, ayudas\)\);/.test(t3), 'un piso de color marca el recorrido principal');
    ok(/h\.etiqueta\(\(n \+ 1\) \+ ' · ' \+ String\(gd\.n\)\.toUpperCase\(\)/.test(mu) && /e\.position\.set\(gd\.x \+ gd\.largo \+ 0\.6, 3\.2, gd\.y \+ 0\.5\)/.test(mu), 'cada pasillo con su número y sección colgado en la cabecera, visible desde el pasillo principal');
    ok(!/tramo\(/.test(mu) && /new T\.PlaneGeometry\(largo, 3\.9\)/.test(mu) && /\[3\.4, 2\.8, 2\.2, 1\.6, 1\.0\]\.forEach/.test(mu), 'paredes llenas: panel perforado del piso al techo con cinco filas de productos (sin cajas que tapen las pantallas)');
    ok(/pj\.position\.set\(2, 0, L \/ 2\); pj\.rotation\.y = -Math\.PI \/ 2; pj\.userData\.base = -Math\.PI \/ 2;/.test(mu) && /var c = _r\.mapa\.caja, f = c\.frente/.test(mu), 'el cajero atiende mirando hacia la tienda; se cobra al llegar por la fila');
    ok(/if\(u\.p && u\.p\.s === 0 && !u\.agotado\)/.test(t3) && /texto\('AGOTADO'/.test(t3) && /p\.s !== 0; \}\)\)\.sort/.test(E.leerReal('cliente/tienda-plano.js')), 'sin stock: etiqueta «AGOTADO» suave en el estante (y no sale en la fila de la caja)');
    ok(/p\.s === 0 \? 'Agotado por ahora' : 'Disponible'/.test(t) && /\(p\.s === 0 \? '<button type="button" class="td-pildora sec" data-avisame>Avísame cuando llegue<\/button>' : ''\)/.test(t) && /avísenme cuando llegue \*' \+ _v\.prod\.c/.test(t), 'en el catálogo, un agotado ofrece «Avísame cuando llegue» por WhatsApp');
  }

  bloque('Más vida dentro de la tienda');
  {
    const mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js')), t3 = E.leerReal('cliente/tienda-3d.js'), ge = E.leerReal('cliente/tienda-3d-gente.js'), jg = E.leerReal('cliente/tienda-juegos.js');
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
    ok(/var cx = es \? yo\.x - sgc \* 0\.55 : yo\.x \+ ladoX \* 0\.6 \+ atrasX \* 0\.25/.test(t3), 'el carrito se estaciona a tu lado, del lado de afuera de la imagen');
    ok(/var fov = est && _r\.camara\.aspect < 1 \? 62 : 50;/.test(t3), 'en celular vertical la cámara abre un poco el ángulo para que entre el estante');
    ok(/function ladoAlto\(\)\{ return global\.innerWidth < 900 && !_r\.enEstante \? 512 : 1024; \}/.test(t3) && /Math\.min\(8, _r\.render\.capabilities\.getMaxAnisotropy\(\)\)/.test(t3), 'frente al estante las fotos cercanas cargan en alta (1024) también en celular, con la máxima nitidez');
    ok(/var meta = v\.sale \? v\.desde : fl \? fl\.pos : v\.desde\.clone\(\)\.lerp\(_r\.camara\.position, 0\.3\);/.test(t3) && /v\.mesh\.visible = v\.sale \|\| !!fl \|\| v\.t < 1;/.test(t3), 'en celular el producto sale del estante (queda el hueco), no se agranda detrás del panel y al cerrar vuelve a su lugar');
    ok(/cp\.set\(cp\.x \+ \(px - cp\.x\) \* fc,/.test(t3) && /fc = _reducido\(\) \|\| !c\.listo \? 1 :/.test(t3), 'la cámara se mueve suave entre vistas (al instante con movimiento reducido)');
  }

  bloque('Foto del producto flotante dentro del espacio visible (PC)');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js')), css = E.leerReal('cliente/tienda-extra.css');
    ok(/var fl = !v\.sale && global\.innerWidth >= 900 \? global\.Mundo3d\.flotante\(_r\) : null;/.test(t3) && /var tope = fl \? fl\.esc : 0\.04;/.test(t3), 'en PC la foto flota como antes; en celular no');
    ok(/var der = Math\.min\(pan \? pan\.getBoundingClientRect\(\)\.left - lien\.left - 24 : lien\.width \* 0\.7, lien\.width \* 0\.5 - 70\), izq = 24/.test(mu) && /new T\.Vector3\(nx, ny, 0\.5\)\.unproject\(cam\)/.test(mu) && /esc: Math\.min\(visH \* 0\.4, anchoMundo \* 0\.8\)/.test(mu), 'foto mediana a un costado del personaje (entre el borde y él), entera y sin taparlo');
    ok(/v\.mesh\.quaternion\.copy\(_r\.camara\.quaternion\);\n    if\(fl\) v\.mesh\.quaternion\.multiply\(_inclina\);/.test(t3) && /new T\.Euler\(-0\.1, 0\.32, 0\)/.test(t3) && !/v\.mesh\.lookAt|rotation\.z = 0/.test(t3), 'siempre derecha y legible (mires el estante por donde lo mires) y medio inclinada como antes');
    ok(!/PlaneGeometry\(1\.08, 1\.08\)/.test(t3), 'sin marco');
    ok(/if\(der - izq < 160\) return null;/.test(mu), 'si no hay espacio libre suficiente, no flota');
    ok(/@media \(min-width:900px\)\{\.t3-vfoto\{display:none\}\}/.test(css), 'en PC la foto no se repite dentro del panel');
  }

  bloque('Tienda más pequeña y llena');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js')), css = E.leerReal('cliente/tienda-extra.css');
    const cats3 = ['inalambricas', 'jardin', 'medicion', 'soldadura', 'electricas', 'manuales'].map((id) => ({id, n: id}));
    const pr = []; cats3.forEach((c, ci) => { for (let i = 0; i < 90; i++) pr.push({c: 'Z' + ci + 'X' + (100 + i), n: c.id + i, k: c.id, t: 'https://firebasestorage.googleapis.com/x', de: i < 3 ? 1 : 0}); });
    const M = P.armarPlano(cats3, pr);
    ok(P.LARGO === 10 && M.ESTANTES === 3 && P.POR_GONDOLA === 60, 'góndolas largas de 3 repisas: 60 productos en cada una');
    const zs = M.gondolas.map((g) => g.zona), cambios = zs.filter((z, i) => i && z !== zs[i - 1]).length;
    ok(zs[0] === 'electricidad' && cambios === new Set(zs).size - 1 && zs.includes('jardin') && zs.includes('soldadura') && zs.includes('taller'), 'zonas temáticas juntas (taller, electricidad, soldadura, jardín), empezando por lo más buscado');
    ok(P.zona({id: 'x', n: 'Jardinería'}) === 'jardin' && P.zona({id: 'inalambricas', n: 'Inalámbricas'}) === 'electricidad' && P.zona({id: 'soldadura', n: 'Soldadura'}) === 'soldadura' && P.zona({id: 'manuales', n: 'Manuales'}) === 'taller', 'cada categoría cae en su zona');
    const g0 = M.gondolas[0], prim = g0.caras[0].slots.slice(0, 10);
    ok(P.ORDEN_EST[0] === 1 && prim.every((s) => s.estante === 1) && g0.caras[0].slots[0].p.de === 1, 'lo destacado va en la repisa del medio, a la altura de los ojos');
    ok(M.cajas.length === 1 && M.celdas[M.caja.y][M.caja.x] === 3 && P.camino(M, M.dentro, {x: M.caja.x + 1, y: M.caja.y - 1}), 'una sola caja, junto a la salida, y se llega');
    const fr = [...new Set(M.gondolas.map((g) => g.y))], ancho = M.pasillo;
    ok(M.gondolas.every((g) => g.x + g.largo <= ancho) && M.celdas.every((f, y) => y === M.muro || [0, 1, 2, 3].every((k) => f[ancho + k] === 0)) && fr.length >= 2, 'pasillos largos que nacen de un pasillo principal libre de 4 m junto a la entrada');
    ok(/var ALTOS = \[0\.32, 0\.82, 1\.32\];/.test(t3) && /\[L, 1\.85, 0\.06, L \/ 2, 0\.98, 0\.5\]/.test(t3) && /cartel\.position\.set\(L \/ 2, 2\.35, 0\.5\)/.test(t3), 'la góndola 3D vuelve a 3 repisas');
    ok(/var sitios = \[\{x: esp, z: 1 \+ \(fin - 1\) \* 0\.25, r: -Math\.PI \/ 2, dos: true\}/.test(mu) && /varas\.push\(/.test(mu) && /var pantalla = new T\.Mesh\(new T\.PlaneGeometry\(1\.38, 0\.69\)/.test(mu) && /pintarPantalla\(l\.userData\.pantalla, 'Pasando…', pasados \+ ' de '/.test(mu), 'pantallas colgadas sobre el pasillo principal y, detrás del cajero, una pantalla que muestra el cobro');
    ok(/for\(var t = 0\.15; t < 0\.95; t \+= 0\.2\)/.test(mu) && /f\.rotation\.set\(-Math\.PI \/ 2, 0, Math\.atan2\(-ux \/ l, -uz \/ l\)\)/.test(mu) && /'CAJA  ›'/.test(mu) && /var fr = c\.frente \|\| \{x: c\.x \+ 1, y: c\.y - 1\}, ax = pa, az = fr\.y \+ 0\.5, bx = fr\.x - 4\.5/.test(mu), 'flechas en el piso desde el pasillo principal hasta la caja y un cartel CAJA colgado');
    ok(/if\(_r\.luces && _r\.luces\[0\]\) _r\.luzCaja = _r\.luces\[0\];/.test(mu), 'la caja usa su cajero y su escáner');
    ok(/porZona\[z\]/.test(mu) && /opacity: 0\.2, depthWrite: false/.test(mu) && /'ZONA ' \+ ZONA_NOM\[z\]/.test(mu), 'cada zona con piso de color suave y su cartel');
    ok(/if\(ip < 2 && p\.k !== ultima && i - desde >= 3 && NOM_COLGAR\[p\.k\]\)/.test(mu) && /lim = \[60, 50, 50\]\[ip\]/.test(mu) && /tx\.repeat\.set\(ancho \/ 1\.6, alto \/ 1\.6\)/.test(mu), 'carteles por categoría; los productos se reparten entre las tres paredes y el panel lleva herramientas dibujadas para verse lleno');
  }

  bloque('Documentación y ayuda de la tienda nueva');
  {
    const doc = E.leerReal('docs/CATALOGO.md'), ay = E.leerReal('panel/pantalla/ayuda.js');
    ok(/## Cámara y controles/.test(doc) && /## Distribución tipo ferretería/.test(doc) && !/## Controles e intención/.test(doc), 'la documentación explica los controles y la distribución nueva');
    ok(/¿Cómo se mueven los clientes en la tienda 3D\?/.test(ay) && /Como una ferretería: entras por el frente/.test(ay) && !/¿Por qué la tienda 3D es más corta ahora\?/.test(ay) && /var VERSION = 45;/.test(E.leerReal('panel/pantalla/ayuda-puerta.js')) && /Crece con la conversación: al abrirlo es compacto/.test(ay) && /Chat en PC: mide lo que necesita/.test(doc) && /destacados flotan en órbita sobre un pedestal/.test(ay) && /Órbita de destacados/.test(doc) && /decir «No, gracias» sin que se lo vuelvan a ofrecer/.test(ay) && /Caja en media U pegada al frente/.test(doc) && /¿Qué pasa cuando el cliente llega a la caja de la tienda 3D\?/.test(ay) && /«¿Te falta algo\?»/.test(doc), 'la Ayuda del panel lo cuenta en palabras simples (y se renueva)');
  }

  bloque('Moverse bien en celular y PC');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js')), css = E.leerReal('cliente/tienda-extra.css'), td = E.leerReal('cliente/tienda.js');
    ok(!/empiezaJoy|joyId|cv\.clientWidth \* 0\.45/.test(t3) && /joy\.addEventListener\('pointerdown', function\(e\)\{ var rr = joy\.getBoundingClientRect\(\)/.test(t3), 'joystick fijo como antes: tocar cualquier producto de la pantalla funciona');
    ok(/var cos = Math\.cos\(_r\.cam\.base\), sin = Math\.sin\(_r\.cam\.base\);/.test(t3), '«adelante» se guarda al caminar: aunque la cámara gire al parar, sigues derecho por el pasillo');
    ok(/if\(est\)\{ obj\.d = Math\.min\(obj\.d, 4\.2\); obj\.pitch = 0\.5; var N = _r\.cerca\.lado === 's' \? 0 : Math\.PI, mt = c\.base \+ Math\.atan2\(Math\.sin\(N - c\.base\), Math\.cos\(N - c\.base\)\) \* MEDIO_GIRO;/.test(t3) && /else if\(!_r\.planta\) c\.yaw \+= Math\.atan2\(Math\.sin\(c\.base - c\.yaw\)/.test(t3), 'al parar junto a un estante la cámara gira solo a medias y vuelve atrás al caminar');
    ok(/if\(arr\.mov\)\{ _r\.cam\.base = _r\.cam\.yaw = arr\.yaw - dx \* 0\.006;/.test(t3), 'arrastrar siempre gira la cámara (y cambia «adelante»)');
    ok(!/function (lateral|acomodar|abrirCentro|centro)\(/.test(t3) && !/function (iman|marcar)\(/.test(mu) && !/_r\.libre|finEst|PASO_ATRAS/.test(t3), 'sin paso atrás, imán, recuadro ni salto de a 1 m con las flechas');
    ok(/e\.innerHTML = '<button type="button" class="t3-pild" data-abrir-tira="' \+ esc\(g\.cat\) \+ '">Ver '/.test(t3) && !/t3-lat|data-sig/.test(t3) && !/\.t3-lat\{/.test(css), 'pastilla simple: solo «Ver los N de …»');
    ok(!/t3IrCaja|t3-ircaja/.test(t3 + mu + css) && /data-ircaja>Ir a la caja de la tienda</.test(td) && /if\(b\.hasAttribute\('data-ircaja'\)\)\{ cerrarCarrito\(\); if\(global\.Recorrido && global\.Recorrido\.irCaja\) global\.Recorrido\.irCaja\(\); return; \}/.test(td) && /irCaja: function\(\)\{ if\(_r\) irCaja\(\); \}/.test(t3), '«Ir a la caja» va dentro del carrito (solo en la tienda 3D) y no tapa la pantalla');
    ok(/var ic = op && op\.cobrar && d\.querySelector\('\[data-ircaja\]'\); if\(ic\) ic\.remove\(\);/.test(td), 'mientras cobra la caja no aparece «Ir a la caja»');
  }

  bloque('Entrada por el frente de la ferretería');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js'));
    ok(/_r\.hojas\[0\]\.position\.z = m\.puerta\.y \+ _r\.anchoHoja \/ 2 - a;/.test(t3) && /_r\.hojas\[1\]\.position\.z = m\.puerta\.y \+ _r\.anchoHoja \* 1\.5 \+ a;/.test(t3) && /var cx = m\.mx \+ 0\.5, cz = m\.puerta\.y \+ m\.puerta\.ancho \/ 2;/.test(t3), 'las puertas de vidrio se abren a los lados al acercarte');
    ok(/yo: \{x: ini\.x \+ 0\.5, y: ini\.y \+ 0\.5, rot: -Math\.PI \/ 2\}/.test(t3) && /if\(!_r\.planta && yo\.x < m\.mx\)/.test(t3), 'entras mirando hacia los pasillos y la cámara no atraviesa las paredes');
    ok(/letrero\.position\.set\(X \+ 0\.31, alto \+ 0\.75, Z \/ 2\); letrero\.rotation\.y = Math\.PI \/ 2;/.test(mu), 'la fachada con el letrero queda del lado de la entrada');
  }

  bloque('Comodidad en PC: tira, X visible y ficha alineada');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js')), css = E.leerReal('cliente/tienda-extra.css'), td = E.leerReal('cliente/tienda.js');
    ok(/data-tdesp="-1" aria-label="Ver productos anteriores" title="Anteriores" hidden>‹/.test(t3) && /data-tdesp="1" aria-label="Ver más productos" title="Siguientes" hidden>›/.test(t3) && /fl\.scrollBy\(\{left: Number\(b\.getAttribute\('data-tdesp'\)\) \* fl\.clientWidth \* 0\.85/.test(t3), 'tira: flechas grandes a los lados que avanzan de a una pantalla');
    ok(/if\(fl\[0\]\) fl\[0\]\.hidden = ini; if\(fl\[1\]\) fl\[1\]\.hidden = fin;/.test(mu), 'cada flecha aparece solo si hay más productos hacia ese lado');
    ok(/fila\.addEventListener\('wheel', function\(e\)\{ if\(Math\.abs\(e\.deltaY\) <= Math\.abs\(e\.deltaX\)/.test(mu) && /fila\.scrollLeft \+= e\.deltaY;/.test(mu), 'la rueda del mouse mueve la tira de lado');
    ok(/if\(e\.pointerType !== 'mouse' \|\| e\.button !== 0\) return;/.test(mu) && /fila\.addEventListener\('click', function\(e\)\{ if\(fila\.dataset\.arr\)\{ delete fila\.dataset\.arr; e\.preventDefault\(\); e\.stopPropagation\(\); \} \}, true\);/.test(mu) && /fila\.addEventListener\('dragstart', function\(e\)\{ e\.preventDefault\(\); \}\);/.test(mu), 'se puede arrastrar con el mouse sin abrir un producto por error');
    ok(/@media \(pointer:fine\)\{\.t3-fila\{scrollbar-width:none;cursor:grab;/.test(css) && /mask-image:linear-gradient\(to right,transparent,var\(--negro\) 48px/.test(css) && /@media \(pointer:coarse\)\{\.t3-desp\{display:none\}\}/.test(css), 'en PC la barra fina se esconde y un borde suave avisa que hay más; en celular se desliza con el dedo');
    ok(/\.t3-vx\{position:sticky;top:0;justify-self:end;z-index:2;/.test(css), 'la X del producto queda fija arriba aunque bajes una ficha larga');
    ok(/function alinear\(caja\)/.test(E.leerReal('cliente/tienda-ficha.js')) && /var d = Math\.round\(gb\.bottom - ab - \(q \? cb - q\.getBoundingClientRect\(\)\.bottom : 0\)\);/.test(E.leerReal('cliente/tienda-ficha.js')) && /if\(r\.V\.alinear\) r\.V\.alinear\(\$\('tdProducto'\)\);/.test(td), 'ficha en PC: «Preguntar a un asesor» termina alineado con «Compartir ficha»');
  }

  bloque('Caja que impresiona y vende');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = (E.leerReal('cliente/tienda-3d-mundo.js') + E.leerReal('cliente/tienda-3d-caja.js')), td = E.leerReal('cliente/tienda.js'), ju = E.leerReal('cliente/tienda-juegos.js'), css = E.leerReal('cliente/tienda-extra.css');
    const w = {}; vm.runInNewContext(mu, {window: w, Math});
    const prods = [{c: 'AMO1', n: 'Amoladora 4 1/2 20V', k: 'electricas', t: 'x'}, {c: 'DIS1', n: 'Disco de corte 115 mm', k: 'accesorios', t: 'x'}, {c: 'BAT1', n: 'Bateria 20V 2Ah', k: 'accesorios', t: 'x'}, {c: 'BAT2', n: 'Bateria 16V 2Ah', k: 'accesorios', t: 'x'},
      {c: 'CAR1', n: 'Cargador de batería 220V 12/24V', k: 'otros', t: 'x'}, {c: 'SOP1', n: 'Sopladora 20V con 2 baterías', k: 'electricas', t: 'x'}, {c: 'BRO1', n: 'Broca HSS 4 mm', k: 'accesorios', t: 'x'}, {c: 'DIS2', n: 'Disco agotado', k: 'accesorios', t: 'x', s: 0}, {c: 'DIS3', n: 'Disco sin foto', k: 'accesorios'}];
    const sug = w.Mundo3d.complementos([{c: 'AMO1', n: 1}], prods, 4).map((p) => p.c);
    ok(sug[0] === 'BAT1' && sug.includes('DIS1') && !sug.includes('SOP1') && !sug.includes('CAR1') && !sug.includes('DIS2') && !sug.includes('DIS3') && !sug.includes('AMO1'), '«¿Te falta algo?» sugiere complementos de lo que llevas (batería del mismo voltaje, discos para la amoladora), nunca otra herramienta, agotados ni sin foto');
    ok(!w.Mundo3d.complementos([{c: 'AMC', n: 1}], prods.concat([{c: 'AMC', n: 'Amoladora 220V 900W', k: 'electricas', t: 'x'}]), 4).map((p) => p.c).includes('BAT1') || w.Mundo3d.complementos([{c: 'AMC', n: 1}], prods.concat([{c: 'AMC', n: 'Amoladora 220V 900W', k: 'electricas', t: 'x'}]), 4)[0].c !== 'BAT1', 'una herramienta de 220V no confunde el voltaje con baterías de 20V');
    ok(w.Mundo3d.complementos([{c: 'AMO1', n: 1}], [{c: 'AMO1', n: 'Amoladora 20V', k: 'electricas', t: 'x', p: 100}, {c: 'DX', n: 'Disco caro', k: 'accesorios', t: 'x', p: 90}, {c: 'DY', n: 'Disco barato', k: 'accesorios', t: 'x', p: 10}], 4).map((p) => p.c).join() === 'DY', 'con precios, solo complementos que cuestan poco frente a tu compra');
    ok(/if\(op\.alTerminar\) try\{ op\.alTerminar\(d\); \}catch\(e\)\{\}/.test(td) && /alTerminar: function\(d\)\{ terminarCaja\(_r, d, pinta\); \}/.test(mu), 'al terminar de pasar los productos aparece «¿Te falta algo?» antes de pagar');
    ok(/data-cjadd="' \+ escH\(p\.c\) \+ '" aria-label="Agregar ' \+ escH\(p\.n\) \+ '">' \+ \(pc \? 'Agregar' : '\+'\)/.test(mu) && /b\.disabled = true; b\.textContent = '✓';/.test(mu) && /l\.insertAdjacentHTML\('beforeend', '<div class="td-linea td-pasado">'/.test(mu) && /Td\.totalCarrito\(Td\.carrito\(\), Td\.datos\(\)\.p\)/.test(mu), 'agregar de un toque: entra al ticket con su ✓, el total se actualiza y no sales de la caja');
    ok(/cab\.textContent = '¡Listo! Tu pedido'/.test(mu) && /prefers-reduced-motion: reduce/.test(mu) && /@keyframes cj-conf\{/.test(css) && /\.cj-conf\{display:none\}/.test(css), 'cierre con «¡Listo!» y un efecto breve (sin movimiento si el equipo lo pide)');
    ok(/if\(u\.p && u\.mostrador\)\{ verProducto\(u\.p\.c, o\); return; \}/.test(t3) && /var carta = dada \|\| buscarCarta\(codigo\);/.test(t3), 'tocar un producto de la caja o de destacados lo abre ahí mismo (no te lleva caminando a su estante)');
    ok(/if\(d < 6 && !cv\.saludado\)\{ cv\.saludado = true; cv\.saludo = 1\.8; decir\(_r, '¡Hola! ¿Encontraste todo\?', 3\); \}/.test(mu) && /decir\(_r, '¡Gracias por tu compra!', 3\)/.test(mu) && /u\.bd\.rotation\.set\(-2\.8, 0, 0\.35 \* Math\.sin\(cv\.t \* 12\)\)/.test(mu) && /luz\.userData = \{pj: pj, bolsa: bolsa, ticket: ticket, pantalla: grupo\.userData\.pantalla, grupo: grupo\};/.test(mu) && /function aBanda\(_r, p\)/.test(mu), 'cajero con vida: saluda con la mano, pasa productos con el brazo, llena la bolsa, imprime el ticket y agradece');
    ok(/!!\(global\.Mundo3d && global\.Mundo3d\.vida && global\.Mundo3d\.vida\(_r, t, dt\)\)/.test(t3), 'el cajero y la ruleta se animan solo cuando estás cerca (ahorra batería)');
    ok(/var meta = Math\.atan2\(cam\.x - kx, cam\.z - kz\)/.test(mu) && /r\.kioskoG = g;/.test(ju) && /for\(var q = 0; q < 12; q\+\+\)/.test(ju) && /kg\.userData\.disco\.rotation\.z \+= dt \* 0\.4;/.test(mu), 'la ruleta gira para mirarte desde donde estés, con luces y un giro lento');
  }

  bloque('Caja en media U y «¿Te falta algo?» que respeta la respuesta');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), cj = E.leerReal('cliente/tienda-3d-caja.js'), css = E.leerReal('cliente/tienda-extra.css'), td = E.leerReal('cliente/tienda.js'), as = E.leerReal('cliente/tienda-asesor.js');
    ok(/CAJA_URL = 'cliente\/tienda-3d-caja\.js\?v=1'/.test(t3) && /if\(global\.Mundo3d && !global\.Mundo3d\.caja3d\) await cargarScript\(CAJA_URL\)/.test(t3), 'la caja vive en su propio archivo, que se carga con la tienda 3D');
    ok(/var base = caja\(0\.8, 0\.95, L, mat\('t8'\)\)/.test(cj) && /var b1 = caja\(2, 0\.95, 0\.8, mat\('t8'\)\)/.test(cj) && /new T\.MeshBasicMaterial\(\{color: h\.col\('t3'\)\}\)/.test(cj) && /etiqueta\('CAJA', \{fondo: token\('t9'\), fuente: 40/.test(cj), 'mostrador en media U con luz bajo la tapa y cartel CAJA grande');
    ok(/var banda = caja\(0\.34, 0\.012, L - 1, mat\('g11'\)\)/.test(cj) && /function aBanda\(_r, p\)/.test(cj) && /aBanda\(_r, p\); pasados\+\+;/.test(cj), 'cada producto pasa por la banda hasta el escáner y cae a la bolsa');
    ok(/pintarPantalla\(pn, 'CAJA', '¡Bienvenido!'\)/.test(cj) && /pintarPantalla\(l\.userData\.pantalla, 'Pasando…', pasados \+ ' de ' \+ Td\.carrito\(\)\.length\)/.test(cj), 'la pantalla detrás del cajero muestra el cobro');
    ok(/\(c\.imp \|\| \[\]\)\.slice\(0, 4\)/.test(cj) && /m\.userData = \{p: p, mostrador: true, cargada: false\}/.test(cj) && /\(cj\.userData\.cartas \|\| \[\]\)\.forEach\(function\(o\)\{ tocables\.push\(o\); most\.userData\.cartas\.push\(o\); \}\)/.test(t3), 'productos chicos en el frente de la caja, que se abren al tocarlos');
    ok(/No, gracias · Ir a pagar/.test(cj) && /<small>Por si te sirve<\/small>/.test(cj), 'se ofrece amable y el «no» tiene el mismo peso que lo demás');
    ok(/decir\(_r, hizo \? '¡Listo! Te ayudo con el pago' : '¡Perfecto! Te ayudo con el pago', 3\)/.test(cj) && /brilloPago\(d\);/.test(cj) && /@keyframes cj-brillo\{/.test(css), 'si dice que no: el cajero responde sin culpa y «Cómo pagar» se ilumina');
    ok(/_r\.cjNo = firma\(\)/.test(cj) && /if\(_r\.cjNo && !nuevoDesde\(_r\.cjNo\)\) return;/.test(cj), 'el «no» se respeta: no vuelve a ofrecer en la visita salvo que agregue algo nuevo');
    ok(/fin\.textContent = 'Listo · Ir a pagar'/.test(cj) && /decir\(_r, '¡Buena elección!', 2\)/.test(cj) && /if\(!o\.caja\.querySelector\('\.cj-add:not\(:disabled\)'\)\)/.test(cj), 'si agrega: pasa por la banda, el cajero lo celebra y el botón cambia a «Listo · Ir a pagar»');
    ok(/o\.t = setTimeout\(function\(\)\{ minimizar\(_r\); \}, 15000\);/.test(cj) && /chip\.textContent = '¿Te falta algo\? \(' \+ n \+ '\)'/.test(cj) && /chip\.addEventListener\('click', function\(e\)\{ e\.stopPropagation\(\); restaurar\(_r\); \}\);/.test(cj), 'si no responde, a los 15 s se achica a un botón pequeño que se vuelve a abrir');
    ok(/if\(e\.target\.closest\('\.td-pagos, \[data-pague\], \[data-pedir\]'\)\)\{ cerrarOferta\(_r\); return; \}/.test(cj) && /if\(d > 2\.6\)\{ _r\.enCaja = false; cerrarOferta\(_r\); \}/.test(cj) && /e\.key === 'Escape'/.test(cj), 'se cierra solo si empieza a pagar, se aleja de la caja o presiona Esc');
    ok(/querySelectorAll\('\.cj-mas, \.cj-flota, \.cj-chip'\), function\(e\)\{ e\.remove\(\); \}\)/.test(cj) && !/cuenta regresiva|quedan pocos/i.test(cj), 'sale una sola vez, sin cuentas regresivas ni escasez falsa');
    ok(/caja\.className = pc \? 'cj-flota' : 'cj-mas cj-fila'/.test(cj) && /\.cj-flota\{position:absolute;left:16px;top:72px;/.test(css) && /\.td-carrito\.td-en-caja\{pointer-events:none;background:transparent\}/.test(css), 'PC: tarjeta flotante a la izquierda, fuera del carrito, y la escena sigue a la vista');
    ok(/\.cj-fila \.cj-lista\{display:flex;gap:8px;overflow-x:auto;/.test(css) && /pie\.insertBefore\(caja, tot \|\| pie\.firstChild\)/.test(cj), 'celular: una fila compacta que se desliza, antes del total, sin tapar «Cómo pagar»');
    ok(/d\.classList\.toggle\('td-en-caja', !!\(op && op\.cobrar\)\)/.test(td) && /\.td-en-caja \.td-carrito-c\{width:100%;height:auto;max-height:80vh;border-radius:20px 20px 0 0\}/.test(css), 'celular: en la caja el carrito no cubre toda la pantalla y se ve al cajero');
    ok(/if\(q && !\(global\.matchMedia && global\.matchMedia\('\(pointer: coarse\)'\)\.matches\)\) q\.focus\(\);/.test(as), 'chat de Delfi en celular: se abre sin teclado; en PC el cursor va a la caja de texto');
    ok(/aria-live="polite"/.test(cj) && /aria-label="Cerrar sugerencias" title="Cerrar"/.test(cj), 'accesible: lo agregado se anuncia y la X tiene nombre');
  }

  bloque('Entrada que impresiona: portal, huellas, Delfi holograma y camino de luz');
  {
    const t3 = E.leerReal('cliente/tienda-3d.js'), mu = E.leerReal('cliente/tienda-3d-mundo.js'), cj = E.leerReal('cliente/tienda-3d-caja.js');
    ok(/\[0\.08, 0\.08, pa2 \+ 0\.38, X - 0\.35, 2\.9, pz \+ pa2 \/ 2\]/.test(mu) && /new T\.RingGeometry\(1\.1, 1\.3, 48\)/.test(mu) && /mapa\.nombre = d\.nombre;/.test(t3), 'portal de luz con el nombre de la tienda y anillo de bienvenida en el piso');
    ok(/function huellas\(_r, dt\)/.test(mu) && /if\(dentro && _r\.andando && !quieto\(\)\)/.test(mu) && /e\.vida\[q\] = Math\.max\(0, e\.vida\[q\] - dt \/ 1\.6\)/.test(mu) && /new T\.InstancedMesh\(new T\.CircleGeometry\(0\.09, 12\)/.test(mu), 'en la entrada tus pasos dejan huellas de luz que se desvanecen (no con menos movimiento)');
    ok(/new T\.TorusGeometry\(0\.36, 0\.025, 6, 32\)/.test(mu) && /inf\.userData\.haz\.position\.y = 0\.3 \+ 0\.9 \* \(\(t \* 0\.35\) % 1\);/.test(mu) && /dm\.position\.y = anda \? Math\.abs\(Math\.sin\(dm\.userData\.fase\)\) \* 0\.08 : 0\.3 \+ \(_reducido\(\) \? 0 : Math\.sin\(t \* 1\.6\) \* 0\.05\);/.test(t3), 'Delfi flota sobre una base luminosa con halo (sin escritorio)');
    ok(/function caminoLuz\(_r, t\)/.test(mu) && /for\(var i = 1; i < r\.length; i \+= 2\)/.test(mu) && /f\.visible = f\.userData\.i >= hechos;/.test(mu) && /m\.opacity = quieto\(\) \? 0\.8 : 0\.3 \+ 0\.7 \* Math\.max\(0, Math\.sin\(t \* 6 - k \* 2\.1\)\)/.test(mu), 'camino de luz: flechas que fluyen en el piso hasta donde vas y se apagan al llegar');
    ok(/var vivo = !!\(global\.Mundo3d && global\.Mundo3d\.vida && global\.Mundo3d\.vida\(_r, t, dt\)\);/.test(t3), 'las animaciones de la entrada corren siempre que estás cerca (aunque Delfi esté hablando)');
    ok(/var canto = new T\.Mesh\(new T\.CylinderGeometry\(0\.05, 0\.05, L \+ 0\.1, 12\), mat\('g2'\)\)/.test(cj) && /\[0\.07, 0\.07, L \+ 0\.27, 0\.06, 2\.7, L \/ 2\]/.test(cj), 'caja premium: tapa clara con canto redondeado y marco de luz CAJA sobre la U');
    ok(/h\.texto\('PAGA AQUÍ  ›'/.test(cj) && /new T\.CylinderGeometry\(0\.3, 0\.34, 0\.95, 24\)/.test(cj) && /_torres\.forEach\(function\(rg, i\)\{ rg\.rotation\.y \+= dt \* \(i % 2 \? -0\.5 : 0\.5\); \}\);/.test(cj) && !/cajas\.push\(\[largo - 0\.1, alto, 0\.6/.test(cj), 'fila: carril de luz «PAGA AQUÍ» y torres redondas con productos que giran (sin los muebles largos)');
  }
};

