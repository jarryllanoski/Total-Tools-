'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const F = require('../functions/catalogoFotos.js');

function tienda(ls) {
  const datos = Object.assign({}, ls || {});
  const w = {document: {getElementById: () => null}, localStorage: {getItem: (k) => (k in datos ? datos[k] : null), setItem: (k, v) => { datos[k] = v; }}, navigator: {}};
  vm.runInNewContext(E.leerReal('cliente/tienda.js'), {window: w, Date, setTimeout, clearTimeout, URL, encodeURIComponent});
  return w.Tienda;
}

module.exports = async ({bloque, ok}) => {
  bloque('Fotos livianas en el servidor');
  {
    const mapa = {B2: {t: 'u', m: 'u'}, A1: {t: 'u', m: 'u', z: 1}, C3: {x: 1}, 'd 4': {t: 'u', m: 'u'}, E5: {t: 'u'}};
    ok(F.porOptimizar(mapa).join() === 'B2', 'solo las fotos de Safari que faltan aligerar (sin repetir ni tocar códigos raros)');
    ok(F.porOptimizar(Object.fromEntries(Array.from({length: 60}, (_, i) => ['Z' + (100 + i), {t: 'u', m: 'u'}]))).length === F.MAX_OPTIMIZAR, 'de a pocas por llamada');
    ok(F.rutaDe('https://firebasestorage.googleapis.com/v0/b/x/o/catalogo%2Fimg%2FTAC061251-t.png?alt=media&v=1') === 'catalogo/img/TAC061251-t.png' && F.rutaDe('https://x/o/catalogo%2Fimg%2FZZ1-m-abc12.webp?alt=media') === 'catalogo/img/ZZ1-m-abc12.webp', 'entiende las fotos de Safari y las subidas a mano');
    ok(F.rutaDe('https://x/o/..%2Fsecreto?alt=media') === '' && F.rutaDe('https://x/o/catalogo%2Ffichas%2FA1.json') === '' && F.rutaDe('https://x/o/%E0%A4%A') === '' && F.rutaDe('') === '', 'nunca toca archivos fuera de la carpeta de fotos');
    const grande = Buffer.alloc(5000, 1);
    const l = await F.liviana(grande, 't', async (b, t) => Buffer.alloc(t === 't' ? 100 : 300, 2));
    ok(l && l.buf.length === 100 && l.tipo === 'image/webp' && l.ext === 'webp', 'devuelve la versión liviana en webp');
    ok((await F.liviana(Buffer.alloc(50, 1), 't', async () => Buffer.alloc(80, 2))) === null && (await F.liviana(grande, 't', async () => { throw new Error('x'); })) === null, 'si no queda más liviana o falla, se queda la original');
    ok(F.TAM.t === 400 && F.TAM.m === 1000, 'miniatura de 400 px y foto grande de 1000 px');
    const U = 'https://firebasestorage.googleapis.com/v0/b/x/o/';
    const cat = {p: [{c: 'TAC1', t: U + 'catalogo%2Fimg%2FTAC1-t.png?alt=media', m: U + 'catalogo%2Fimg%2FTAC1-m.png?alt=media'}, {c: 'TAC2', t: U + 'catalogo%2Fimg%2FTAC2-t-abc12.webp?alt=media', m: 'x'}, {c: 'TAC3', t: U + 'catalogo%2Fimg%2FTAC3-t.png'}, {c: 'TAC4', t: U + 'catalogo%2Fimg%2FOTRO-t.png'}]};
    const nn = F.fotosAlDia(cat, {TAC1: {t: 'T1', m: 'M1', z: 1}, TAC2: {t: 'no', m: 'no'}, TAC3: {t: 'a'}, TAC4: {t: 'b', m: 'b'}});
    ok(nn === 1 && cat.p[0].t === 'T1' && cat.p[0].m === 'M1' && /abc12/.test(cat.p[1].t) && /TAC3-t\.png/.test(cat.p[2].t) && /OTRO/.test(cat.p[3].t), 'la tienda usa sola la foto de Safari más nueva (nunca toca las fotos subidas a mano)');
    const ix0 = E.leer('functions/index.js');
    ok(!/bucket\.file\(ruta\)\.delete\(\)/.test(ix0.slice(ix0.indexOf('async function _optimizarFotos'), ix0.indexOf('async function _fichasMarcar'))), 'aligerar una foto ya no borra la original (ninguna foto publicada se rompe)');
    const ix = E.leer('functions/index.js');
    const op = ix.slice(ix.indexOf('async function _optimizarFotos'), ix.indexOf('async function _fichasMarcar'));
    ok(/catalogoFotos\.rutaDe\(e\[tipo\]\)/.test(op) && /cacheControl: _CACHE_FOTO/.test(op) && /new FieldPath\("m", c\)/.test(op) && /z: 1, ts: Date\.now\(\)/.test(op), 'optimizar: solo rutas válidas, guarda con caché de un año y cambia solo esos códigos');
    const fo = ix.slice(ix.indexOf('exports.catalogoFotos'), ix.indexOf('const _CACHE_FOTO'));
    ok(fo.indexOf('_adminDe(req, res)') < fo.indexOf('req.body.optimizar') && /req\.body\.cache\.slice\(0, 4\)/.test(fo) && /memory: "512MiB"/.test(fo), 'optimizar y caché solo para administradores, con límites');
    const pk = JSON.parse(E.leer('functions/package.json'));
    ok(pk.dependencies.sharp, 'usa sharp para achicar las fotos');
  }

  bloque('Panel: las fotos se aligeran solas con el servicio de fotos');
  {
    const src = E.leerReal('panel/config/catalogo.js');
    ok(!/data-optimizar|Optimizar fotos|function optimizarFotos/.test(src), 'ya no hay botón «Optimizar fotos»: el servicio /img entrega cada foto liviana');
    ok(/_cachear\(\['catalogo\/img\/' \+ it\.c \+ '-t-' \+ v \+ '\.webp'/.test(src), 'las fotos que subes a mano también quedan guardadas en el celular');
  }

  bloque('Tienda: catálogo primero y el 3D solo si lo pides');
  {
    const src = E.leerReal('cliente/tienda.js');
    ok(/if\(_ls\('td_modo'\) !== 'tienda'\) return false;/.test(src), 'el visitante nuevo ve el catálogo al instante; solo quien eligió el 3D entra directo');
    ok(/data-entrar3d><b>Recorre la tienda en 3D<\/b>/.test(src) && /data-inv-no aria-label="Ocultar invitación"/.test(src) && /_ls\('td_inv', 'no'\)/.test(src), 'invitación al 3D que se puede ocultar para siempre');
    ok(/i < 6 && !_v\.prod \? 'fetchpriority="' \+ \(i < 2 \? 'high' : 'auto'\)/.test(src) && /width="400" height="400"/.test(src), 'las primeras fotos bajan con prioridad y sin saltos de diseño');
    ok(/var p = cargarEstilos\(\)\.then\(function\(\)\{ return puede3d\(\)/.test(src) && /_cargaAs = cargarEstilos\(\)\.then/.test(src), 'los estilos del 3D y del chat se bajan solo al abrirlos');
    const css = E.leerReal('cliente/tienda.css'), extra = E.leerReal('cliente/tienda-extra.css');
    ok(!/^\.(t3|rc|jg|as)-/m.test(css) && /^\.t3-/m.test(extra) && /^\.as-chat/m.test(extra), 'la hoja principal quedó solo con el catálogo');
    const html = E.leerReal('tienda.html');
    ok(!/three\.min\.js|tienda-3d\.js/.test(html) && /<link rel="preconnect" href="https:\/\/us-central1-total-tools-24ce8\.cloudfunctions\.net" crossorigin>/.test(html), 'el motor 3D no se carga al abrir y la conexión al catálogo se prepara antes');
    const T = tienda({});
    ok(typeof T.entrarTienda === 'function', 'entrar a la tienda 3D sigue disponible');
    const t3 = E.leerReal('cliente/tienda-3d-mundo.js');
    ok(/if\(guardado && P\(\)\.PERSONAJES\.some\(function\(p\)\{ return p\.id === guardado; \}\)\)\{ _ls\('td_modo', 'tienda'\); montar\(/.test(t3) && /Math\.floor\(Math\.random\(\) \* P\(\)\.PERSONAJES\.length\)/.test(t3), 'quien ya eligió personaje entra directo; el nuevo tiene uno ya elegido');
  }

  bloque('Guardado de la tienda (visitas instantáneas y sin conexión)');
  {
    const L = {};
    const self = {addEventListener: (n, f) => { L[n] = f; }, location: {origin: 'https://total-tools-24ce8.web.app'}, clients: {claim: () => Promise.resolve()}, skipWaiting: () => {}};
    vm.runInNewContext(E.leerReal('cliente/tienda-sw.js'), {self, URL, caches: {open: () => Promise.resolve({match: () => Promise.resolve(null), put: () => Promise.resolve(), keys: () => Promise.resolve([])})}, fetch: () => Promise.resolve({ok: true, clone() { return this; }}), Headers: Map, Response: function() {}, setTimeout, Promise});
    const maneja = (url, extra) => { let r = false; L.fetch(Object.assign({request: Object.assign({url, method: 'GET', mode: 'cors'}, extra || {}), respondWith: () => { r = true; }}, {})); return r; };
    ok(maneja('https://total-tools-24ce8.web.app/img/512/webp/A1-m.png?v=1') && maneja('https://firebasestorage.googleapis.com/v0/b/x/o/catalogo%2Fimg%2FA1-t.png?alt=media'), 'guarda las fotos');
    ok(maneja('https://us-central1-total-tools-24ce8.cloudfunctions.net/catalogoPublico?c=total') && maneja('https://firebasestorage.googleapis.com/v0/b/x/o/catalogo%2Ftotal.json?alt=media') && maneja('https://firebasestorage.googleapis.com/v0/b/x/o/catalogo%2Ffichas%2FA1.json?alt=media&v=a'), 'guarda el catálogo y las fichas');
    ok(maneja('https://total-tools-24ce8.web.app/cliente/tienda.js?v=abc') && maneja('https://total-tools-24ce8.web.app/tienda.html?c=total', {mode: 'navigate'}), 'guarda la página y sus archivos con versión');
    ok(!maneja('https://total-tools-24ce8.web.app/index.html', {mode: 'navigate'}) && !maneja('https://total-tools-24ce8.web.app/panel/config/catalogo.js?v=1') && !maneja('https://us-central1-total-tools-24ce8.cloudfunctions.net/formApi?action=tchat') && !maneja('https://total-tools-24ce8.web.app/cliente/tienda.js') && !maneja('https://total-tools-24ce8.web.app/img/512/webp/A1-m.png', {method: 'POST'}), 'nunca toca el panel, el chat ni los envíos (POST), ni archivos sin versión');
    const sw = E.leerReal('cliente/tienda-sw.js');
    ok(/var MAX_FOTOS = 400;/.test(sw) && /h\.set\('x-tt-guardado', '1'\); h\.set\('Access-Control-Expose-Headers', 'x-tt-guardado'\);/.test(sw) && /var ESPERA_RED = 3500;/.test(sw) && /n\.indexOf\('tt-tienda-'\) === 0 && n\.indexOf\(VERSION\) !== 0/.test(sw), 'catálogo fresco si hay señal (espera 3,5 s), guardado si no (y la página puede leer la marca aunque venga de otro dominio), hasta 400 fotos y limpia versiones viejas');
    const t = E.leerReal('cliente/tienda.js');
    ok(/n\.serviceWorker\.register\('cliente\/tienda-sw\.js', \{scope: 'tienda'\}\)/.test(t) && /!\/\^https:\$\/\.test\(global\.location\.protocol\)/.test(t) && /if\(_v\.guardado\) toast\('Sin conexión: estás viendo el catálogo guardado\. Se actualiza solo al volver la señal\.', 7000\);/.test(t), 'solo en https y solo para la tienda; avisa cuando muestra lo guardado');
    const fb = JSON.parse(E.leer('firebase.json'));
    const h = (fb.hosting.headers.find((g) => g.source === 'cliente/tienda-sw.js') || {headers: []}).headers;
    ok(h.some((x) => x.key === 'Cache-Control' && x.value === 'no-cache') && h.some((x) => x.key === 'Service-Worker-Allowed' && x.value === '/'), 'el guardado siempre se actualiza y puede atender la página de la tienda');
  }

  bloque('Fotos perdidas: se reparan solas al completar el catálogo');
  {
    const F2 = require('../functions/catalogoFotos.js');
    const u = (f) => 'https://firebasestorage.googleapis.com/v0/b/x/o/' + encodeURIComponent('catalogo/img/' + f) + '?alt=media';
    const mapa = {A1: {t: u('A1-t.png'), m: u('A1-m.png')}, B2: {t: u('B2-t.png'), m: u('B2-m.png'), z: 1}, C3: {t: u('C3-t.png'), m: u('C3-m.png')}, D4: {t: u('D4-t.png'), m: u('D4-m.png')}, E5: {t: 'https://otra.example/x.jpg'}};
    const hay = new Set(['catalogo/img/A1-t.png', 'catalogo/img/A1-m.png', 'catalogo/img/B2-t.png', 'catalogo/img/D4-m.png']);
    const r = F2.reparar(mapa, (x) => hay.has(x));
    ok(!('A1' in r.cambios) && !('E5' in r.cambios), 'las que están completas o no son de Safari no se tocan');
    ok(r.cambios.B2.m === mapa.B2.t && !('z' in r.cambios.B2) && r.cambios.D4.t === mapa.D4.m, 'si falta una de las dos, se usa la otra');
    ok(r.cambios.C3 === null && r.quitadas === 1 && r.arregladas === 2, 'si faltan las dos, se quita para volver a traerla');
    const ix = E.leerReal('functions/index.js'), fi = E.leerReal('panel/config/fichas.js'), t = E.leerReal('cliente/tienda.js');
    ok(/if \(req\.body && req\.body\.reparar === true\)/.test(ix) && /r\.cambios\[c\] === null \? FieldValue\.delete\(\) : r\.cambios\[c\]/.test(ix), 'el servidor revisa los archivos una vez y corrige el mapa');
    ok(/if\(_C\(\)\.repararFotos\) await _C\(\)\.repararFotos\(\);\n    await _C\(\)\.traerFotos\(\);/.test(fi), '«Completar catálogo» repara primero y después trae las que faltan');
    ok(/if\(i\.getAttribute\('data-respaldo'\)\)\{ i\.classList\.add\('td-sinfoto'\); i\.removeAttribute\('src'\); return; \}/.test(t), 'en la tienda, una foto que falta deja un espacio limpio (no una imagen rota)');
  }

  bloque('Al publicar, las primeras fotos quedan listas en el servidor más cercano');
  {
    const w = {document: {getElementById: () => null}, localStorage: {getItem: () => ''}, fetch: (u, o) => { w.pedidas.push([u, o.mode]); return Promise.resolve({}); }, pedidas: []};
    vm.runInNewContext(E.leerReal('panel/config/catalogo.js'), {window: w, Date, setTimeout, clearTimeout, URL, Promise});
    const u = (f, v) => 'https://firebasestorage.googleapis.com/v0/b/x/o/' + encodeURIComponent('catalogo/img/' + f) + '?alt=media' + (v ? '&v=' + v : '');
    const lista = [{m: u('A1-m-abc.webp')}, {t: u('B2-t.png', 'k9')}, {t: 'https://otra.example/x.jpg'}].concat(Array.from({length: 40}, (_, i) => ({m: u('Z' + (100 + i) + '-m.webp')})));
    const n = w.Catalogo.calentar(lista);
    await new Promise((ok) => setTimeout(ok, 30));
    ok(n === 30 * 6 - 6, 'las primeras 30 (menos las que no son del catálogo) en 3 tamaños y 2 formatos: ' + n);
    ok(w.pedidas.some((x) => x[0] === 'https://total-tools-24ce8.web.app/img/640/avif/B2-t.png?v=k9') && w.pedidas.every((x) => x[1] === 'no-cors' && !/otra\.example/.test(x[0])), 'mismas direcciones que usa la tienda; nunca otros dominios');
    ok(w.pedidas.length === n, 'de a 3 a la vez, hasta terminar');
    ok(/calentar\(json\.p\);/.test(E.leerReal('panel/config/catalogo.js')), 'se hace solo después de publicar');
  }
};
