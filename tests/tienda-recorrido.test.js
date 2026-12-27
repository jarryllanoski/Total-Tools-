'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function cargar() {
  const w = {document: {getElementById: () => null}, localStorage: {getItem: () => ''}, navigator: {}};
  vm.runInNewContext(E.leerReal('cliente/tienda-recorrido.js'), {window: w, Math, Date, setTimeout, clearTimeout});
  return w.Recorrido;
}

module.exports = async ({bloque, ok}) => {
  const R = cargar();
  const cats = [{id: 'electricas', n: 'Eléctricas'}, {id: 'medicion', n: 'Medición'}, {id: 'manuales', n: 'Manuales'}, {id: 'vacia', n: 'Sin productos'}];
  const prods = [];
  for (let i = 0; i < 20; i++) prods.push({c: 'TID' + (1000 + i), n: 'Taladro ' + i, k: 'electricas', t: i % 2 ? 'https://firebasestorage.googleapis.com/x' : ''});
  prods.push({c: 'TMT1', n: 'Wincha', k: 'medicion', de: 1}, {c: 'THT1', n: 'Martillo', k: 'manuales'});
  const m = R.armarMapa(cats, prods);

  bloque('Tienda recorrible: el plano se arma solo con tus categorías');
  {
    ok(m.gondolas.length === 3 && !m.gondolas.some((g) => g.cat === 'vacia'), 'una góndola por categoría con productos');
    ok(m.gondolas[0].prods.length === 12 && m.gondolas[0].total === 20, 'cada góndola muestra hasta 12 productos (los demás, en el catálogo)');
    ok(m.gondolas[0].prods[0].t, 'en la góndola van primero los que tienen foto');
    ok(m.objetos.some((o) => o.tipo === 'mostrador' && o.prods.some((p) => p.c === 'TMT1')), 'los destacados van al mostrador de la entrada');
    ok(m.objetos.some((o) => o.tipo === 'caja'), 'hay una caja para cerrar la compra');
    ok(R.libre(m, m.inicio.x, m.inicio.y), 'se entra por un lugar libre');
    const ocupadas = m.objetos.every((o) => m.celdas[o.y][o.x] === 1);
    ok(ocupadas, 'góndolas, mostrador y caja no se pueden atravesar');
  }

  bloque('Tienda recorrible: caminar hasta el producto');
  {
    const g = m.gondolas[1];
    const meta = R.junto(m, g.x, g.y, m.inicio);
    ok(meta && R.libre(m, meta.x, meta.y) && Math.abs(meta.x - g.x) + Math.abs(meta.y - g.y) === 1, 'se para al lado del producto');
    const ruta = R.camino(m, m.inicio, meta);
    ok(Array.isArray(ruta) && ruta.length > 3, 'encuentra el camino: ' + (ruta && ruta.length) + ' pasos');
    ok(ruta.every((p, i) => R.libre(m, p.x, p.y) && (i === 0 ? Math.abs(p.x - m.inicio.x) + Math.abs(p.y - m.inicio.y) === 1 : Math.abs(p.x - ruta[i - 1].x) + Math.abs(p.y - ruta[i - 1].y) === 1)), 'paso a paso y sin atravesar góndolas');
    ok(ruta[ruta.length - 1].x === meta.x && ruta[ruta.length - 1].y === meta.y, 'termina donde debe');
    const directo = Math.abs(meta.x - m.inicio.x) + Math.abs(meta.y - m.inicio.y);
    ok(ruta.length >= directo && ruta.length <= directo + 8, 'por el camino corto');
    ok(R.camino(m, m.inicio, {x: g.x, y: g.y}) === null, 'no se puede caminar dentro de una góndola');
    const g0 = m.gondolas[0], abajo = {x: g0.x + 3, y: g0.y + 1}, arriba = {x: g0.x + 3, y: g0.y - 1};
    const rodeo = R.camino(m, abajo, arriba);
    ok(rodeo && rodeo.length >= 6 && rodeo.every((q) => R.libre(m, q.x, q.y)), 'para llegar detrás de una góndola, la rodea: ' + (rodeo && rodeo.length) + ' pasos');
    ok(R.camino(m, m.inicio, m.inicio).length === 0, 'si ya estás ahí, no camina');
    ok(R.dondeEsta(m, 'TMT1').tipo !== undefined && R.dondeEsta(m, 'TID1001') && R.dondeEsta(m, 'NOEXISTE') === null, 'sabe en qué góndola está cada producto');
  }

  bloque('Tienda recorrible: dibujo y seguridad');
  {
    const p = R.iso(5, 3), q = R.desdeIso(p.x, p.y);
    ok(Math.abs(q.x - 5) < 1e-9 && Math.abs(q.y - 3) < 1e-9, 'el toque en pantalla se convierte bien en un lugar del piso');
    ok(R.limpiarApodo('Juan<script>alert(1)</script>') === 'Juanscriptalert1' && R.limpiarApodo('  María  José  ') === 'María José', '⚠️ el apodo solo lleva letras, números y espacios (16 como máximo)');
    ok(R.PERSONAJES.length === 6 && new Set(R.PERSONAJES.map((x) => x.id)).size === 6, '6 personajes para elegir');
    const js = E.leerReal('cliente/tienda-recorrido.js');
    ok(!/#[0-9a-f]{3,6}\b/i.test(js), 'colores de la paleta (también los del dibujo)');
    ok(/if\(_reducido\(\)\)\{ var fin = _r\.ruta\[_r\.ruta\.length - 1\]; yo\.x = fin\.x; yo\.y = fin\.y;/.test(js), 'con «reducir movimiento», llega sin animación');
    ok(/Math\.min\(2, global\.devicePixelRatio \|\| 1\)/.test(js), 'nitidez limitada para que no se ponga lento');
    const t = E.leerReal('cliente/tienda.js');
    ok(/var RECORRIDO = 'cliente\/tienda-recorrido\.js\?v=\d+';/.test(t), 'la tienda recorrible se carga aparte y solo si se usa');
    ok(/if\(ruta\.p \|\| !_c \|\| !_c\.p\.length\) return false;/.test(t) && /n\.deviceMemory && n\.deviceMemory <= 2/.test(t), 'un link de producto abre el producto directo; celulares modestos empiezan en el catálogo');
  }
};
