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
