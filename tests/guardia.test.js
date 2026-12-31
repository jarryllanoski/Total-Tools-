'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const G = require('../functions/guardia.js');

module.exports = async ({bloque, ok}) => {
  bloque('Guardia: botón de apagado');
  {
    ok(G.decidir({modo: 'apagado'}, true).pasa === false && G.decidir({modo: 'apagado'}, true).codigo === 503 && G.decidir({modo: 'apagado'}, true).motivo === 'mantenimiento', '🔴 Apagado: todo lo público responde «mantenimiento»');
    ok(G.decidir({modo: 'apagado'}, false).pasa === true, 'el panel (administradores) sigue funcionando para volver a encender');
    ok(G.decidir({modo: 'ataque'}, true).pasa && G.decidir(null, true).pasa && G.decidir({modo: 'hackeado<script>'}, true).pasa, 'normal, bajo ataque o un valor raro: sigue funcionando (un dato raro no apaga la tienda)');
    ok(G.normalizar({modo: 'zzz'}).modo === 'normal' && G.normalizar('x').modo === 'normal' && G.normalizar({motivo: 'a'.repeat(500)}).motivo.length === 200, 'datos raros del interruptor se limpian');
  }

  bloque('Guardia: modo bajo ataque');
  {
    ok(G.limite(10, 'ataque') === 2 && G.limite(3, 'ataque') === 1 && G.limite(10, 'normal') === 10, '🟡 límites 4 veces más bajos (nunca cero)');
    ok(G.pideAppCheck('ataque', 'create') && G.pideAppCheck('ataque', 'reniec') && !G.pideAppCheck('normal', 'create') && !G.pideAppCheck('ataque', 'track'),
       'exige App Check solo donde el formulario lo manda (crear, DNI, agencias); el seguimiento sigue');
    const comun = E.leerReal('cliente/comun.js');
    const envia = (/const CON_APPCHECK = \{([^}]*)\}/.exec(comun) || [])[1] || '';
    ok(['create', 'reniec', 'agencias'].every((a) => new RegExp(a + ': true').test(envia)), 'lo que se exige es exactamente lo que el navegador envía (nadie queda bloqueado sin querer)');
  }

  bloque('Guardia: avalanchas y cuerpos gigantes');
  {
    ok(G.tope(39).permitido && !G.tope(40).permitido && G.TOPE_CREAR_HORA === 40, 'tope global: 40 pedidos nuevos por hora entre todos los servidores');
    ok(G.horaDe(Date.UTC(2026, 11, 26, 5, 59)) === '2026122605', 'cuenta por hora');
    ok(G.cuerpoOk(1000) && G.cuerpoOk(G.MAX_CUERPO) && !G.cuerpoOk(G.MAX_CUERPO + 1), 'cuerpo de más de 256 KB: rechazado (413)');
    let lecturas = 0, t = 0;
    const leer = G.cacheado(async () => { lecturas++; return {modo: 'apagado'}; }, () => t);
    await Promise.all([leer(), leer(), leer()]);
    t = 19000; await leer();
    ok(lecturas === 1 && leer.ultimo().modo === 'apagado', 'el interruptor se lee como mucho 1 vez cada 20 s por servidor (miles de visitas = 1 lectura)');
    t = 21000; await leer();
    ok(lecturas === 2, 'y se refresca a los 20 s');
    const falla = G.cacheado(async () => { throw new Error('x'); });
    ok((await falla()).modo === 'normal', 'si la base falla al leer el interruptor, sigue normal (no se apaga sola)');
  }

  bloque('Guardia: conectado en el servidor');
  {
    const idx = E.leer('functions/index.js');
    ok(/const action = _texto\(req\.query\.action\);\n      if \(await _cerradoPublico\(req, res\)\) return;\n      if \(!guardia\.cuerpoOk/.test(idx), 'formApi: primero el interruptor y el tamaño, antes de cualquier acción');
    ok((idx.match(/if \(await _cerradoPublico\(req, res\)\) return;/g) || []).length === 5, 'también en agenciasOlva, olvaListar, la tienda en vivo y el catálogo público');
    ok(/if \(!\(await checkRateLimit\("olvaListar", req\)\)\)/.test(idx) && /Date\.now\(\) - _olvaMemo\.t > 6 \* 3600 \* 1000/.test(idx) && /if \(!_olvaMemo\.enCurso\)/.test(idx),
       '⚠️ olvaListar: freno por IP y listado guardado 6 horas (un ataque ya no llega a Olva)');
    ok(/const max = guardia\.limite\(cfg\.max, modoSeguridad\.ultimo\(\)\.modo\);/.test(idx) && /return !cfg\.cerrado;/.test(idx), 'los límites bajan en modo ataque; el DNI frena si la base falla');
    const iCre = idx.indexOf('async function handleCreate'), iTope = idx.indexOf('if (!(await _topeCrear()))'), iVenc = idx.indexOf('error: "Token vencido"');
    ok(iTope > iVenc && iVenc > iCre, 'el tope por hora se cuenta solo con links válidos (un robot con links falsos no gasta el cupo)');
    ok(/que: "Se pasó el tope de pedidos nuevos por hora"/.test(idx), 'al pasar el tope queda una alerta para el panel');
  }

  bloque('Guardia: panel, robots y referencias');
  {
    const w = {document: {getElementById: () => null}, localStorage: {getItem: () => 'ana.demo@x.com'}};
    vm.runInNewContext(E.leerReal('panel/config/seguridad.js'), {window: w, Date});
    const S = w.Seguridad;
    ok(S.cambio('apagado', 'prueba', 'ana', 5).modo === 'apagado' && S.cambio('raro') === null, 'solo los 3 modos válidos');
    const h = S.html(S.normalizar({modo: 'ataque', motivo: '<img src=x onerror=1>', alerta: {t: 1, que: 'tope'}, cuentasBorradas: 2}));
    ok(/data-seg="apagado"/.test(h) && /aria-pressed="true">🟡 Bajo ataque/.test(h) && /⚠️ tope/.test(h) && /<b>2<\/b>/.test(h) && !/<img/.test(h), 'muestra estado, alertas y cuentas borradas; escapa el texto');
    const nube = E.leerReal('panel/datos/nube.js');
    ok(/if\(!c \|\| \['normal', 'ataque', 'apagado'\]\.indexOf\(c\.modo\) < 0\) throw new Error\('modo'\);/.test(nube), 'el panel solo guarda modos válidos');
    ok(/Shalom\.modulo\('seguridad'\)\.then\(function\(\)\{Seguridad\.abrir\(\)\}/.test(E.leerReal('index.html')), 'botón 🛡 en Configuración');
    ok(E.leer('robots.txt').trim() === 'User-agent: *\nAllow: /tienda.html\nAllow: /cliente/tienda\nAllow: /panel/pantalla/tema.css\nAllow: /marca/\nDisallow: /', 'robots.txt: los buscadores solo ven la tienda pública (y lo que necesita para dibujarse)');
    const fb = JSON.parse(E.leer('firebase.json'));
    const nox = (src) => (fb.hosting.headers.find((g) => g.source === src) || {headers: []}).headers.some((x) => x.key === 'X-Robots-Tag' && /noindex/.test(x.value));
    ok(nox('**/!(tienda.html)') && nox('/') && !fb.hosting.headers.find((g) => g.source === '**').headers.some((x) => x.key === 'X-Robots-Tag'), 'cabecera X-Robots-Tag: noindex en todo salvo la tienda (la raíz también)');
    ok(fb.hosting.headers.some((g) => g.source === '/seguimiento.html' && g.headers.some((x) => x.key === 'Referrer-Policy' && x.value === 'no-referrer')) &&
       /<meta name="referrer" content="no-referrer">/.test(E.leerReal('seguimiento.html')), 'el link con token del seguimiento nunca se filtra a otros sitios');
    const comun = E.leerReal('cliente/comun.js');
    ok(/if\(r\.status === 503 \|\| r\.status === 403\)\{/.test(comun) && /Estamos en mantenimiento/.test(comun), 'formulario y seguimiento muestran «en mantenimiento» con calma');
  }
};
