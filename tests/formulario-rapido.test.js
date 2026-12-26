'use strict';
const E = require('./_entorno.js');

module.exports = async ({bloque, ok}) => {
  const fo = E.leerCrudo('formulario.html');
  const se = E.leerCrudo('seguimiento.html');

  bloque('El formulario no espera a reCAPTCHA');
  {
    const comun = E.leerReal('cliente/comun.js');
    ok(/const CON_APPCHECK = \{reniec: true, create: true, agencias: true\};/.test(comun) && /if\(CON_APPCHECK\[action\] && typeof window\._appCheckToken === 'function'\)/.test(comun),
       'App Check solo en la consulta de DNI, al enviar el pedido y en las agencias cercanas (las tres que el servidor verifica)');
    ok(/Promise\.race\(\[window\._appCheckToken\(\), new Promise\(\(r\)=>setTimeout\(\(\)=>r\(''\), APPCHECK_ESPERA_MS\)\)\]\)/.test(comun) && /const APPCHECK_ESPERA_MS = 2500;/.test(comun),
       'si reCAPTCHA tarda o esta bloqueado, se sigue sin el a los 2,5 s: nunca traba el envio');
    const fidx = E.leerReal('functions/index.js');
    ok((fidx.match(/await appCheckOk\(req\)/g) || []).length === 4, 'y el servidor lo verifica en esos tres lugares (y en modo bajo ataque lo exige)');
    const ac = E.leerReal('appcheck.js');
    ok(/getAttribute\('data-appcheck'\) === 'interaccion'\) _alInteractuar\(_init\)/.test(ac), 'reCAPTCHA llega con la primera interaccion');
    ok(/<html lang="es" data-appcheck="interaccion">/.test(fo), 'el formulario lo pide asi');
  }

  bloque('Un solo viaje al servidor para abrir el link');
  {
    const fidx = E.leerReal('functions/index.js');
    const tok = fidx.slice(fidx.indexOf('async function handleToken'), fidx.indexOf('function telefonoDe'));
    ok(/out\.cfg = soloCampos\(c\.data\(\), FORMCFG_PUBLICO\)/.test(tok), 'el link trae su configuracion');
    ok(/if \(!out\.cfg \|\| !telefonoDe\(out\.cfg\)\) out\.vivo = await configViva\(\);/.test(tok), 'y la general solo si le falta el celular');
    ok(/catch \(e\) \{\s*console\.warn\("token: sin config adjunta:/.test(tok), 'si falla esa lectura, el link igual responde');
    const fb = E.leerReal('cliente/form-base.js');
    ok(/if\(data\.cfg \|\| data\.vivo\) _cfgAdjunta = \{cfg: data\.cfg \|\| null, vivo: data\.vivo \|\| null\};/.test(fb), 'el formulario la guarda');
    ok(/if\(adj && adj\.cfg\)\{\s*cfg = adj\.cfg;\s*\} else if\(cfgId\)\{/.test(fb) && /const live = \(adj && adj\.vivo\) \|\| await/.test(fb),
       'y solo pide lo que falte (con un servidor viejo, todo sigue como antes)');
  }

  bloque('Nada bloquea el primer pintado del cliente');
  {
    const sinc = (h) => (h.match(/<script src="[^"]+"><\/script>/g) || []);
    ok(sinc(fo).length === 1 && /narrador\/loader\.js/.test(sinc(fo)[0]), 'formulario: solo la pantalla de carga va sincrona');
    ok(sinc(se).length === 1 && /loading-screen\.js/.test(sinc(se)[0]), 'seguimiento: igual');
    ok(fo.indexOf('functions/agencias.js') < fo.indexOf('cliente/comun.js') && fo.indexOf('cliente/comun.js') < fo.indexOf('cliente/form-arranque.js'),
       'el orden se mantiene (defer respeta el orden)');
    ok(/<main class="container" id="app">[\s\S]*?<\/main>/.test(fo) && /<main class="container" id="app">[\s\S]*?<\/main>/.test(se), 'contenido dentro de <main>');
  }

  bloque('Contraste y tamano legibles');
  {
    const css = E.leerReal('cliente/cliente.css');
    ok(/--text2:#7d8493/.test(css), 'gris secundario con contraste 5,3');
    const lum = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))).reduce((t, x, i) => t + x * [0.2126, 0.7152, 0.0722][i], 0);
    const wa = (/--wa:(#[0-9a-f]{6})/.exec(css) || [])[1] || '#ffffff';
    ok(/\.btn-wa\{[^}]*background:var\(--wa\);color:#fff/.test(css) && 1.05 / (lum(wa) + 0.05) >= 4.5 && !/#25d366|#0f7f3c/i.test(E.leerReal('cliente/seguimiento.js')),
       'botones de WhatsApp con texto blanco legible');
    ok(/\.brand-foot \.bf-soc \.bf-item\{font-size:12px\}/.test(css), 'pie a 12 px y sin transparencia');
  }
};
