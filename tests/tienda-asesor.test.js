'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const C = require('../functions/tiendaChat.js');
const A = require('../functions/actividad.js');

function asesor() {
  const wT = {document: {getElementById: () => null}, localStorage: {getItem: () => ''}};
  vm.runInNewContext(E.leerReal('cliente/tienda.js'), {window: wT, Date, setTimeout, clearTimeout, URL, encodeURIComponent});
  const w = {document: {getElementById: () => null, addEventListener: () => {}}, localStorage: {getItem: () => ''}, Tienda: wT.Tienda, crypto: {getRandomValues: (a) => { for (let i = 0; i < a.length; i++) a[i] = (i * 37 + 11) % 256; return a; }}};
  vm.runInNewContext(E.leerReal('cliente/tienda-asesor.js'), {window: w, Date, setTimeout, clearTimeout, Math, Uint8Array, encodeURIComponent});
  return w.Asesor;
}

module.exports = async ({bloque, ok}) => {
  bloque('Asesor Toby: responde al instante sin inventar');
  {
    const S = asesor();
    const P = [{c: 'TAG10011', n: 'Amoladora angular 4 1/2', k: 'electricas'}, {c: 'TID11001', n: 'Taladro percutor', k: 'electricas'}];
    ok(S.entender('hola', P).tipo === 'saludo' && S.entender('buenas tardes', P).tipo === 'saludo', 'saluda');
    const r = S.entender('¿tienen esmeril?', P);
    ok(r.tipo === 'productos' && r.lista[0].c === 'TAG10011', 'encuentra el producto aunque lo pidan con otra palabra');
    ok(S.entender('hacen envíos a Arequipa?', P).tipo === 'humano' && S.entender('aceptan yape', P).tipo === 'humano' && S.entender('quiero hablar con una persona', P).tipo === 'humano', 'envíos, pagos y lo que no sabe con seguridad: pasa a una persona (no inventa reglas de la tienda)');
    ok(S.entender('motosierra a gasolina', P).tipo === 'nada', 'si no está en el catálogo, lo dice');
    ok(S.entender('   ', P).tipo === 'vacio', 'vacío no hace nada');
    const cats = [{id: 'inalambricas', n: 'Inalámbricas'}, {id: 'electricas', n: 'Eléctricas'}, {id: 'compresores', n: 'Compresores y lavado'}, {id: 'otros', n: 'Otros'}];
    const P2 = [{c: 'ZZA1', n: 'Sopladora 20V', k: 'inalambricas'}, {c: 'ZZA2', n: 'Taladro 20V', k: 'inalambricas', t: 'https://firebasestorage.googleapis.com/x', de: 1}, {c: 'ZZA3', n: 'Llave 20V', k: 'inalambricas', s: 0}, {c: 'ZZC1', n: 'Compresora de aire', k: 'compresores'}, {c: 'ZZE1', n: 'Esmeril de banco', k: 'electricas'}];
    const ci = S.entender('Inalámbricas', P2, cats);
    ok(ci.tipo === 'categoria' && ci.cat.id === 'inalambricas' && ci.n === 3 && ci.lista[0].c === 'ZZA2' && ci.lista[ci.lista.length - 1].c === 'ZZA3', 'entiende sus botones de categoría: cuántos hay y primero los destacados con foto (los agotados al final)');
    ok(['inalambricas', 'INALAMBRICO', 'herramientas inalámbricas', 'quiero ver inalambricas'].every((q) => S.entender(q, P2, cats).tipo === 'categoria') && S.entender('quiero ver eléctricas', P2, cats).cat.id === 'electricas', 'con o sin acento, singular o plural y frases comunes');
    ok(S.entender('compresores', P2, cats).tipo === 'productos' && S.entender('Compresores y lavado', P2, cats).cat.id === 'compresores', 'una palabra que es producto busca productos; el nombre completo de la categoría abre la categoría');
    ok(S.entender('Otros', [], cats).tipo === 'nada', 'una categoría vacía no se ofrece');
    ok(S.entender('sopladoras', P2, cats).lista[0].c === 'ZZA1' && S.entender('taladros', P2, cats).lista[0].c === 'ZZA2', 'entiende plurales («sopladoras» encuentra «sopladora»)');
    ok(S.parecidos('sopladorita', P2).map((x) => x.c).join() === 'ZZA1' && S.parecidos('xyz', P2).length === 0 && S.parecidos('ai', P2).length === 0, 'si no encuentra, sugiere lo parecido');
    const src = E.leerReal('cliente/tienda-asesor.js');
    const fin = src.slice(src.indexOf('    _a.fallos++;'), src.indexOf('  function _sugerencias'));
    ok(/if\(_a\.fallos >= 2\)\{ _a\.noHallado = true; _ofrecerHumano\(/.test(fin) && /No encontré «/.test(fin) && /_chips\(_sugerencias\(\)\);/.test(fin) && fin.indexOf('_ofrecerHumano') < fin.indexOf('No encontré'), 'a la primera falla da opciones; a la segunda ofrece una persona');
    ok(/_a\.fallos = 0; _a\.cat = r\.cat\.id;/.test(src) && /'Llévame al pasillo'/.test(src) && /R\.irAGondola\(id\)/.test(src) && /global\.Tienda\.verCategoria\(id\)/.test(src), '«Ver los N» filtra el catálogo; en la tienda 3D lleva al pasillo');
    const id = S.nuevoId();
    ok(C.idValido(id), 'cada chat tiene un código largo y difícil de adivinar: ' + id);
  }

  bloque('Chat con una persona: el servidor');
  {
    ok(C.idValido('v_AbCdEfGh1234') && !C.idValido('v_corto') && !C.idValido('x_AbCdEfGh1234') && !C.idValido('v_AbCd/fGh1234') && !C.idValido(123), 'solo códigos de chat válidos');
    const ahora = 1800000000000;
    const r1 = C.agregar(null, 'c', '  Hola <script>x</script>\ntengo duda ', ahora, {apodo: 'Juan<b>', producto: 'tag10011'});
    ok(r1.ok && r1.doc.m.length === 1 && r1.doc.m[0].t === 'Hola scriptx/script tengo duda' && r1.doc.apodo === 'Juanb' && r1.doc.prod === 'TAG10011' && r1.doc.creado === ahora, 'limpia el texto, el apodo y el producto');
    ok(r1.avisar, 'el primer mensaje avisa en la campana del panel');
    const r2 = C.agregar(r1.doc, 'c', 'otra', ahora + 1000, {});
    ok(!r2.ok && r2.motivo === 'rapido', 'freno: un mensaje cada 2,5 s');
    const r3 = C.agregar(r1.doc, 'c', 'otra', ahora + 5000, {});
    ok(r3.ok && !r3.avisar && r3.doc.nuevo === 2, 'mensajes seguidos no vuelven a avisar');
    const r4 = C.agregar(r3.doc, 'c', 'vuelvo', ahora + 5000 + C.AVISO_MS + 1, {});
    ok(r4.avisar, 'si vuelve a escribir luego de 10 min, avisa otra vez');
    let d = null;
    for (let i = 0; i < C.POR_HORA; i++) d = C.agregar(d, 'c', 'm' + i, ahora + i * 3000, {}).doc;
    ok(C.agregar(d, 'c', 'una más', ahora + C.POR_HORA * 3000, {}).motivo === 'limite', 'tope de ' + C.POR_HORA + ' mensajes por hora');
    let largo = null;
    for (let i = 0; i < 80; i++) largo = C.agregar(largo, i % 2 ? 'a' : 'c', 'x' + i, ahora + i * 3000, {}).doc || largo;
    ok(largo.m.length <= C.MAX_MSGS, 'guarda solo los últimos ' + C.MAX_MSGS + ' mensajes');
    ok(C.agregar(null, 'c', '   ', ahora, {}).motivo === 'vacio', 'no guarda vacíos');
    const cx = C.agregar(null, 'c', 'Inalámbricas', ahora, {cat: 'inalambricas', noHallado: true});
    ok(cx.doc.cat === 'inalambricas' && cx.msg.nh === 1, 'guarda qué categoría miraba y si Toby no lo encontró');
    ok(!C.agregar(null, 'c', 'x', ahora, {cat: '<b>x</b>', noHallado: 'si'}).doc.cat && !C.agregar(null, 'c', 'x', ahora, {cat: 'a'.repeat(31)}).doc.cat && !C.agregar(null, 'c', 'x', ahora, {noHallado: 1}).msg.nh, 'el contexto raro se descarta');
    ok(C.desde(cx.doc, 0).every((m) => !('nh' in m)) && !C.agregar(null, 'a', 'hola', ahora, {cat: 'x', noHallado: true}).msg.nh, 'el cliente no recibe esas notas internas');
    const ix = E.leer('functions/index.js');
    ok(/cat: body\.cat, noHallado: body\.nh === 1\}/.test(ix), 'el servidor solo acepta el aviso exacto');
    const pc = E.leerReal('panel/config/catalogo.js');
    ok(/'la categoría ' \+ nombreCat\(sel\.cat, propiasDe\(_v\.items\)\)/.test(pc) && /\(m\.nh \? 'Toby no lo encontró · ' : ''\)/.test(pc), 'el panel muestra qué miraba el cliente y qué no encontró Toby');
    const vista = C.desde({m: [{q: 'c', t: 'a', ts: 1}, {q: 'a', t: 'b', ts: 5, u: 'admin@x.com'}, {q: 'z', t: 'x', ts: 9}]}, 2);
    ok(vista.length === 1 && vista[0].t === 'b' && !vista[0].u, 'al cliente solo le llegan los mensajes nuevos, sin datos del equipo');
    const ev = A.evento('chat', {id: 'v_AbCdEfGh1234', name: 'juan'}, {s: 'hola'}, ahora);
    ok(A.texto(ev) === 'Juan pregunta en la tienda' && A.urgente(ev) && A.TIPOS.chat.grupo === 'tienda', 'en la campana: «Juan pregunta en la tienda», marcado como urgente');
  }

  bloque('Chat con una persona: endpoints protegidos');
  {
    const src = E.leer('functions/index.js');
    const i = src.indexOf('async function handleTiendaChat');
    const t = src.slice(i, i + 2600);
    ok(/if \(!tiendaChat\.idValido\(id\) \|\| !tiendaChat\.texto\(body\.texto\)\)/.test(t) && /checkRateLimit\("formApi_tchat", req\)/.test(t) && /db\.runTransaction/.test(t), 'valida, frena por IP y escribe en una transacción');
    ok(/checkRateLimit\("formApi_tleer", req\)/.test(t) && /ahora - memo\.t > 4000/.test(t), 'leer también tiene freno y memoria de 4 s (menos lecturas)');
    ok(/formApi_tchat: \{windowMs: 60000, max: 8, memoria: true\}/.test(src) && /formApi_tleer: \{windowMs: 60000, max: 40, memoria: true\}/.test(src), 'límites por minuto');
    ok(/else if \(action === "tchat"\) await handleTiendaChat\(req, res\);/.test(src), 'pasa por formApi (con el botón de apagar todo y el control de tamaño)');
    const cat = E.leerReal('panel/config/catalogo.js');
    ok(/appendMissingElements: \{values: \[N\.toFs\(\{q: 'a', t: t, ts: ahora\}\)\]\}/.test(cat) && /currentDocument: \{exists: true\}/.test(cat), 'el panel responde agregando el mensaje sin pisar la conversación');
    ok(/if\(!t \|\| !\/\^v_\[A-Za-z0-9\]\{12,24\}\$\/\.test\(id\)\) throw new Error\('dato'\);/.test(cat), 'el panel valida a quién responde');
    const camp = E.leerReal('panel/pedidos/actividad-campana.js');
    ok(/e\.t === 'chat' \? '<button class="act-btn act-btn-ver" onclick="ActividadCampana\.responder/.test(camp) && /Catalogo\.abrirChat\(id\)/.test(camp), 'desde la campana, «Responder» abre la conversación');
    const as = E.leerReal('cliente/tienda-asesor.js');
    ok(/esc\(m\.t\)\.replace\(\/\(https:/.test(as), '⚠️ la respuesta del equipo se escapa antes de convertir links');
    ok(/Date\.now\(\) - _a\.inicioPoll > POLL_MAX_MS \|\| global\.document\.hidden/.test(as), 'deja de preguntar si hay respuesta cuando no hace falta (pestaña oculta o 15 min)');
  }
};
