'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const S = require('../functions/tiendaSala.js');

function cliente() {
  const w = {document: {getElementById: () => null, addEventListener: () => {}}, localStorage: {getItem: () => '', setItem: () => {}}, crypto: {getRandomValues: (a) => a}};
  vm.runInNewContext(E.leerReal('cliente/tienda-sala.js'), {window: w, Date, setTimeout, clearTimeout, Math, Uint8Array});
  return w.Sala;
}
const id = (n) => 'p_' + String(n).padStart(14, 'A');

module.exports = async ({bloque, ok}) => {
  bloque('Tienda en vivo: quién está y dónde');
  {
    const st = S.crear();
    const t0 = 1800000000000;
    const a = S.latido(st, {id: id(1), sala: 'total', x: 3, y: 4, dir: 1, look: 'soldador', apodo: 'Pedro'}, t0);
    ok(a.ok && a.gente === 1 && a.otros.length === 0 && a.sala === 1, 'el primero entra a la sala 1 y está solo');
    const b = S.latido(st, {id: id(2), sala: 'total', x: 99, y: -5, dir: -1, look: 'hacker', apodo: 'Rosa<script>'}, t0 + 100);
    ok(b.otros.length === 1 && b.otros[0].apodo === 'Pedro' && b.otros[0].x === 3 && b.otros[0].look === 'soldador', 've al otro con su personaje y lugar');
    const a2 = S.latido(st, {id: id(1), sala: 'total', x: 3, y: 4}, t0 + 200);
    const rosa = a2.otros[0];
    ok(rosa.x === 80 && rosa.y === 0 && rosa.look === 'maestro' && rosa.apodo === 'Rosascript', 'posición, personaje y apodo se limpian en el servidor');
    ok(rosa.id !== id(2) && rosa.id.length === 8, '⚠️ nadie ve el código secreto de otro, solo uno público');
    ok(!S.latido(st, {id: 'malo', sala: 'total'}, t0).ok && !S.latido(st, {id: id(3), sala: '../x'}, t0).ok, 'datos raros se rechazan');
    const otra = S.latido(st, {id: id(4), sala: 'otra-tienda', x: 1, y: 1}, t0 + 300);
    ok(otra.gente === 1 && otra.otros.length === 0, 'cada tienda tiene sus propias salas');
    const st3 = S.crear();
    S.latido(st3, {id: id(8), sala: 'total', x: 2, y: 2}, t0 + 400);
    S.latido(st3, {id: id(9), sala: 'total', x: 2, y: 2}, t0 + 400);
    const cambia = S.latido(st3, {id: id(9), sala: 'nueva', x: 2, y: 2}, t0 + 500);
    ok(cambia.otros.length === 0 && cambia.gente === 1, 'si abre otra tienda, se cambia de sala');
    const tarde = S.latido(st, {id: id(1), sala: 'total', x: 3, y: 4}, t0 + 200 + S.VENCE_MS + 1);
    ok(tarde.otros.length === 0 && tarde.gente === 1, 'quien cierra la página desaparece a los ' + S.VENCE_MS / 1000 + ' s');
    const st2 = S.crear();
    for (let i = 0; i < S.CUPO + 3; i++) S.latido(st2, {id: id(100 + i), sala: 'total', x: 1, y: 1}, t0);
    const ultimo = S.latido(st2, {id: id(100 + S.CUPO + 2), sala: 'total', x: 1, y: 1}, t0);
    ok(ultimo.sala === 2 && ultimo.gente === 3, 'salas de ' + S.CUPO + ': al llenarse se abre otra igual');
  }

  bloque('Tienda en vivo: chat seguro');
  {
    ok(S.revisarMensaje('Hola, ¿alguien sabe de amoladoras?').ok, 'mensajes normales pasan');
    ['Llámame al 987 654 321', 'mi correo es juan@gmail.com', 'entra a www.otra-tienda.com', 'mira https://x.y', 'mi dni 12345678', '9-8-7-6-5-4-3-2-1', 'nueve9 8a 7b 6c 5d 4e 3f 2g'].forEach((m) =>
      ok(S.revisarMensaje(m).motivo === 'privado', '⚠️ no deja compartir datos personales ni links: «' + m + '»'));
    ['eres un huevon', 'p u t o', 'Mierdaaa', 'CTM', 'puuuuto'].forEach((m) => ok(S.revisarMensaje(m).motivo === 'groseria', 'frena groserías: «' + m + '»'));
    ok(S.revisarMensaje('   ').motivo === 'vacio', 'vacío no');
    ok(S.apodo('Puto') === 'Visitante' && S.apodo('') === 'Visitante', 'apodos groseros o vacíos quedan como «Visitante»');
    const st = S.crear();
    const t0 = 1800000000000;
    S.latido(st, {id: id(1), sala: 'total', x: 1, y: 1, apodo: 'Pedro'}, t0);
    const m1 = S.latido(st, {id: id(1), sala: 'total', x: 1, y: 1, msg: 'Hola a todos'}, t0 + 10);
    ok(m1.chat.length === 1 && m1.chat[0].a === 'Pedro' && m1.chat[0].de === m1.yo && !m1.rechazo, 'el mensaje llega a la sala con el apodo');
    const m2 = S.latido(st, {id: id(1), sala: 'total', x: 1, y: 1, msg: 'otra vez', desde: t0 + 10}, t0 + 500);
    ok(m2.rechazo === 'rapido' && m2.chat.length === 0, 'freno: un mensaje cada 3 s');
    const m3 = S.latido(st, {id: id(1), sala: 'total', x: 1, y: 1, msg: 'mi cel 999888777', desde: t0 + 10}, t0 + 5000);
    ok(m3.rechazo === 'privado' && m3.chat.length === 0, 'lo rechazado no se publica');
    const b = S.latido(st, {id: id(2), sala: 'total', x: 1, y: 1, desde: 0}, t0 + 5100);
    ok(b.chat.length === 1 && b.chat[0].t === 'Hola a todos', 'quien llega ve los mensajes recientes');
    let t = t0 + 6000;
    for (let i = 0; i < 40; i++) { S.latido(st, {id: id(1), sala: 'total', x: 1, y: 1, msg: 'm' + i}, t); t += 3100; }
    ok(S.latido(st, {id: id(2), sala: 'total', x: 1, y: 1, desde: 0}, t).chat.length <= S.MAX_CHAT, 'solo se guardan los últimos ' + S.MAX_CHAT + ' (en memoria, no en la base)');
  }

  bloque('Tienda en vivo: carritos y reacciones');
  {
    const st = S.crear();
    const t0 = 1800000000000;
    S.latido(st, {id: id(1), sala: 'total', x: 1, y: 1, carro: 250, ver: ['TID11001', 'malo<b>', 'TAG10011', 'TMT1', 'TMT2', 5]}, t0);
    const b = S.latido(st, {id: id(2), sala: 'total', x: 1, y: 1}, t0 + 10);
    ok(b.otros[0].carro === 99 && b.otros[0].ver.join() === 'TID11001,TAG10011,TMT1', 'se ve la cantidad de su carrito (tope 99) y hasta 3 productos, solo códigos válidos');
    const c = S.latido(st, {id: id(3), sala: 'total', x: 1, y: 1, carro: 'x'}, t0 + 20);
    ok(c.otros.every((o) => Array.isArray(o.ver)) && S.latido(st, {id: id(2), sala: 'total', x: 1, y: 1}, t0 + 30).otros.find((o) => o.carro === 0 && o.ver.length === 0), 'sin carrito o sin permiso, no se ve nada');
    ok(S.revisarMensaje(':hola:').ok && S.revisarMensaje(':bien:').ok, 'las reacciones rápidas pasan por el chat');
    const cs = E.leerReal('cliente/tienda-sala.js');
    ok(/ver: mostrarCarro\(\) \? car\.slice\(-3\)\.map/.test(cs) && /function mostrarCarro\(\)\{ return _ls\('td_vercarro'\) === '1'; \}/.test(cs), '⚠️ lo que llevas solo se muestra si tú lo activas (apagado de entrada)');
    const g = E.leerReal('cliente/tienda-3d-gente.js');
    ok(/el\.innerHTML = reac \? global\.Sala\.ICONOS\[it\.t\] : esc\(it\.t\);/.test(g), '⚠️ las burbujas de otros se escapan');
    const w = {document: {getElementById: () => null}};
    vm.runInNewContext(g, {window: w, Math});
    const G = w.Gente3d;
    ok(G.nivel(3, 0) === 'completo' && G.nivel(10, 0) === 'silueta' && G.nivel(20, 0) === 'oculto' && G.nivel(1, G.MAX_VISIBLES) === 'oculto', 'cerca se ven completos, lejos como silueta, muy lejos o demasiados, no se dibujan');
    const orden = G.ordenarPorCercania([{id: 'a', x: 9, y: 9}, {id: 'b', x: 1, y: 1}], 0, 0);
    ok(orden[0].o.id === 'b', 'primero los más cercanos');
  }

  bloque('Tienda en vivo: el navegador y el servidor');
  {
    const C = cliente();
    const otros = C.mezclar([], [{id: 'aaa', x: 1, y: 1, dir: 1, look: 'maestro', apodo: 'Ana'}], 1);
    ok(otros.length === 1 && otros[0].tx === 1, 'llega alguien nuevo');
    const mov = C.mezclar(otros, [{id: 'aaa', x: 2, y: 1, dir: 1, look: 'maestro', apodo: 'Ana'}], 2);
    ok(mov[0] === otros[0] && mov[0].x === 1 && mov[0].tx === 2, 'se mueve suave hacia su nuevo lugar (no salta)');
    C.acercar(mov, 0.1);
    ok(mov[0].x > 1 && mov[0].x < 2, 'avanza de a poco');
    ok(C.mezclar(mov, [], 3).length === 0, 'quien se fue, desaparece');
    const src = E.leer('functions/index.js');
    const i = src.indexOf('exports.tiendaSala');
    const t = src.slice(i, i + 1100);
    ok(/maxInstances: 1,/.test(t) && /concurrency: 500/.test(t), 'una sola instancia en memoria: todos se ven sin usar la base de datos');
    ok(/if \(await _cerradoPublico\(req, res\)\) return;/.test(t) && /checkRateLimit\("tiendaSala", req\)/.test(t) && />\s*2048/.test(t), 'botón de apagar todo, freno por IP y cuerpo pequeño');
    const cs = E.leerReal('cliente/tienda-sala.js');
    ok(/esc\(m\.a\) \+ '<\/b> ' \+ \(esReaccion\(m\.t\) \? '<i>' \+ REACCIONES\[m\.t\] \+ '<\/i>' : esc\(m\.t\)\)/.test(cs), '⚠️ los mensajes de otros se escapan');
    ok(/if\(!r \|\| global\.document\.hidden\)\{ _s\.timer = setTimeout\(_latir, LENTO\); return; \}/.test(cs) && /res\.status === 429 \|\| res\.status === 503/.test(cs), 'con la pestaña oculta no envía nada; si el servidor frena, espera más');
  }
};
