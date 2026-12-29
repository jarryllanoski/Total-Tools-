'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const RU = require('../functions/tiendaRuleta.js');

function cliente() {
  const wP = {};
  vm.runInNewContext(E.leerReal('cliente/tienda-plano.js'), {window: wP, Math});
  const w = {document: {getElementById: () => null, addEventListener: () => {}}, localStorage: {getItem: () => ''}, Plano: wP.Plano};
  vm.runInNewContext(E.leerReal('cliente/tienda-juegos.js'), {window: w, Math, Date});
  return {J: w.Juegos, P: wP.Plano};
}

module.exports = async ({bloque, ok}) => {
  bloque('Ruleta del día: el servidor decide');
  {
    const cfg = {ruleta: {activa: true, premios: [{t: '5% en accesorios', peso: 30}, {t: '<b>Envío</b> gratis', peso: 20}, {t: 'Sigue intentando', peso: 50, sin: true}, {t: 'Cero', peso: 0}]}};
    const c = RU.limpiarConfig(cfg);
    ok(c.activa && c.premios.length === 3 && c.premios[1].t === 'bEnvío/b gratis', 'opciones limpias, sin las de chance 0');
    ok(!RU.limpiarConfig({ruleta: {activa: true, premios: [{t: 'Nada', peso: 10, sin: true}, {t: 'Tampoco', peso: 10, sin: true}]}}).activa && !RU.limpiarConfig({ruleta: {activa: true, premios: [{t: 'Solo uno', peso: 10}]}}).activa && !RU.limpiarConfig(null).activa, 'no se activa sin al menos 2 opciones y un premio real');
    ok(JSON.stringify(RU.publica(cfg)) === JSON.stringify({activa: true, premios: ['5% en accesorios', 'bEnvío/b gratis', 'Sigue intentando']}), 'al cliente solo le llegan los textos (no las chances)');
    const cuenta = [0, 0, 0];
    let x = 0.123;
    for (let i = 0; i < 3000; i++) { x = (x * 9301 + 49297) % 233280; cuenta[RU.elegir(c.premios, () => x / 233280)]++; }
    ok(Math.abs(cuenta[0] / 3000 - 0.3) < 0.04 && Math.abs(cuenta[2] / 3000 - 0.5) < 0.04, 'respeta las chances: ' + cuenta.join('/'));
    ok(RU.elegir(c.premios, () => 0) === 0 && RU.elegir(c.premios, () => 0.9999) === 2, 'los extremos caen en una opción válida');
    ok(/^RU-[A-HJ-NP-Z2-9]{6}$/.test(RU.codigo([1, 2, 3, 4, 5, 6])), 'código de premio legible (sin 0/O ni 1/I)');
    ok(RU.dispositivo('p_AbCdEfGh1234x') && !RU.dispositivo('x') && !RU.dispositivo('p_../../a'), 'solo dispositivos válidos');
    const t = Date.UTC(2026, 11, 29, 3, 0);
    ok(RU.dia(t) === '20261228', 'el día cuenta en hora de Lima');
    ok(RU.idGiro(t, 'p_AbCdEfGh1234x', false) !== RU.idGiro(t, 'p_AbCdEfGh1234x', true), 'el giro extra es aparte');
    const src = E.leer('functions/index.js');
    const ic = src.indexOf('async function _ruletaCfg');
    const memo = src.slice(ic, ic + 500);
    ok(ic > 0 && !/guardia\.cacheado/.test(src.slice(src.indexOf('_ruletaMemo') - 200, ic + 500)) && /_ruletaMemo\.v = s\.exists \? s\.data\(\) : null;/.test(memo), '⚠️ la configuración de la ruleta se guarda tal cual en memoria (no se pierde la lista de premios)');
    const i = src.indexOf('async function handleRuleta');
    const h = src.slice(i, i + 1800);
    ok(/await giro\.create\(/.test(h) && /status: "ya_giro"/.test(h), '⚠️ un giro por día por dispositivo (el servidor no deja repetir)');
    ok(/checkRateLimit\("formApi_ruleta", req\)/.test(h) && /formApi_ruleta: \{windowMs: 24 \* 3600000, max: 4, memoria: true\}/.test(src), 'y un tope por IP al día');
    ok(/crypto\.randomBytes\(4\)/.test(h) && /if \(!cfg\.activa\)/.test(h), 'el sorteo usa azar del servidor y respeta si está apagada');
  }

  bloque('Ruleta y Tobys en la tienda 3D');
  {
    const {J, P} = cliente();
    const n = 3;
    ok(J.angulo(0, n) % 360 === 300 && J.angulo(1, n) % 360 === 180, 'la ruleta frena justo en el premio que salió');
    const m = P.armarPlano([{id: 'a', n: 'A'}, {id: 'b', n: 'B'}], [{c: 'A1A', n: 'a', k: 'a'}, {c: 'B1B', n: 'b', k: 'b'}]);
    const l1 = J.lugaresToby(m, '2026-12-29'), l2 = J.lugaresToby(m, '2026-12-29'), l3 = J.lugaresToby(m, '2026-12-30');
    ok(l1.length === 3 && JSON.stringify(l1) === JSON.stringify(l2) && JSON.stringify(l1) !== JSON.stringify(l3), '3 Tobys por día, en el mismo lugar para todos ese día y en otro lugar al día siguiente');
    const dias = Array.from({length: 60}, (_, i) => J.lugaresToby(m, '2027-01-' + String(1 + (i % 28)).padStart(2, '0') + 'x' + i));
    ok(dias.every((l) => l.every((p) => P.libre(m, p.x, p.y) && p.y < m.muro)), 'escondidos dentro de la tienda, en lugares a los que se llega (60 días probados)');
    ok(dias.every((l) => l.every((p, i) => l.every((q, j) => i === j || Math.abs(p.x - q.x) + Math.abs(p.y - q.y) >= 5))), 'separados entre sí, para que haya que recorrer');
    const js = E.leerReal('cliente/tienda-juegos.js');
    ok(!/#[0-9a-f]{3,6}\b/i.test(js), 'colores de la paleta');
    ok(/esc\(t\.length > 18/.test(js) && /'¡Ganaste <b>' \+ esc\(p\.t\)/.test(js), '⚠️ los textos de los premios se escapan');
    const t = E.leerReal('cliente/tienda.js');
    ok(/\(premio && premio\.cod \? 'Premio de la ruleta: ' \+ premio\.t \+ ' \(código ' \+ premio\.cod \+ '\)\\n' : ''\)/.test(t), 'el código del premio va en el pedido de WhatsApp');
    const cat = E.leerReal('panel/config/catalogo.js');
    ok(/Pon al menos 2 opciones y un premio real para activar la ruleta/.test(cat) && /fsPatch\(_N\(\)\.RAIZ \+ '\/tiendaJuegos', \{ruleta:/.test(cat), 'en el panel configuras premios y chances, y ves los últimos giros');
  }
};
