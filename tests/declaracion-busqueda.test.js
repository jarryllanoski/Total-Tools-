'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const R = require('../functions/registroShalom.js');
const P = require('../functions/shalomPuerta.js');
const M = require('../functions/registroMasivo.js');

const DEF = 'HERRAMIENTAS / FERRETERÍA (USO PERSONAL)';
const CFG = {agenciaOrigen: {agenciaId: '576', agenciaCourier: 'SHALOM'}, shalomInstancia: {id: 'inst-12345678'}};
const PED = {id: 'id_1', name: 'CLIENTE DEMO', status: 'POR ALISTAR', courier: 'SHALOM', agenciaId: '301', agenciaCourier: 'SHALOM',
  dni: '40000001', phone: '900000001', shalomClave: '1001', pkgLargo: 30, pkgAncho: 20, pkgAlto: 12, pkgPeso: 1.5,
  reniec: {nombres: 'NOMBRE', apePaterno: 'PATERNO', apeMaterno: 'MATERNO'}};

module.exports = async ({bloque, ok}) => {
  bloque('Declaración jurada: se elige en Configuración y viaja en cada registro');
  {
    ok(R.DECLARACIONES.length === 8 && R.DECLARACION_DEFECTO === DEF, 'las 8 opciones de Shalom, con Herramientas / Ferretería por defecto');
    ok(R.configDe(CFG).declaracion === DEF, 'sin elegir: Herramientas / Ferretería');
    ok(R.configDe(Object.assign({shalomDeclaracion: 'ropa (uso  personal)'}, CFG)).declaracion === 'ROPA (USO PERSONAL)', 'la elegida, sin importar mayúsculas ni espacios');
    ok(R.configDe(Object.assign({shalomDeclaracion: 'ARMAS (USO PERSONAL)'}, CFG)).declaracion === DEF, '⚠️ una que no está en la lista no se manda (vuelve a la de por defecto)');
    ok(R.configDe(Object.assign({shalomDeclaracion: 'LIBROS (USO PERSONAL)', shalomDeclaraciones: ['libros (uso personal)']}, CFG)).declaracion === 'LIBROS (USO PERSONAL)',
       'una nueva que trajo «Actualizar desde Shalom» sí vale');
    ok(R.cuerpo(PED, R.configDe(Object.assign({shalomDeclaracion: 'CALZADO (USO PERSONAL)'}, CFG))).declaracion_jurada === 'CALZADO (USO PERSONAL)', 'va en el registro de uno');
    const prep = M.preparar([PED], R.configDe(Object.assign({shalomDeclaracion: 'REPUESTOS (USO PERSONAL)'}, CFG)));
    ok(prep.listos[0].item.declaracion_jurada === 'REPUESTOS (USO PERSONAL)', 'y en el masivo, en cada pedido');
    ok(R.limpiarDeclaraciones(['  ropa  (uso personal)', 'ROPA (USO PERSONAL)', '<script>', 'x', 'A'.repeat(90), null, 5]).join() === 'ROPA (USO PERSONAL)',
       'la lista que llega se limpia: sin repetidas, sin código ni textos raros');
    ok(R.limpiarDeclaraciones(Array.from({length: 60}, (_, i) => 'OPCION ' + i)).length === 40, 'hasta 40 opciones');
  }

  bloque('Declaración jurada: lista desde Shalom');
  {
    ok(P.traducirDeclaraciones({declaraciones: ['Ropa (uso personal)', {nombre: 'Calzado (uso personal)'}, 3]}).declaraciones.join() === 'ROPA (USO PERSONAL),CALZADO (USO PERSONAL)',
       'entiende texto u objetos con nombre');
    ok(P.traducirDeclaraciones({data: [{label: 'DOCUMENTOS (USO PERSONAL)'}]}).ok && !P.traducirDeclaraciones({x: 1}).ok && !P.traducirDeclaraciones({data: ['<b>']}).ok,
       'otras formas; sin opciones válidas no se inventa');
    ok(P.traducir('declaraciones', {data: ['ROPA (USO PERSONAL)']}).ok, '«Medir la API» la entiende');
    ok(P.ORQUESTADAS.declaracionesShalom === true && P.PERMITIDAS.declaraciones.soloServidor, 'la pide el servidor, con tu cuenta');
    const idx = E.leer('functions/index.js');
    const b0 = idx.indexOf('if (paso.orquestar === "declaracionesShalom")');
    const b = idx.slice(b0, idx.indexOf('if (paso.orquestar ===', b0 + 10));
    ok(/_porLaPuerta\("declaraciones",\s*\{instanceId: inst12\}\)/.test(b) && /traducirDeclaraciones\(r12\.json\)/.test(b) && !/\.set\(/.test(b),
       'pasa por la puerta y no guarda nada en el servidor (lo guarda el panel al elegir)');
    ok(/shalomDeclaracion:data\.shalomDeclaracion\|\|'',\s*shalomDeclaraciones:Array\.isArray\(data\.shalomDeclaraciones\)\?data\.shalomDeclaraciones:\[\],/.test(E.leerReal('panel/datos/nube.js')),
       'se guarda en la configuración de la nube');
    ok(/shalomDeclaracion: S\.shalomDeclaracion \|\| ''/.test(E.leerReal('panel/datos/respaldo.js')), 'y en el respaldo');
  }

  bloque('Declaración jurada: la pantalla');
  {
    const src = E.leerReal('panel/shalom/shalom-declaracion.js');
    const sel = {value: '', innerHTML: '', opts: [], appendChild(o) { this.opts.push(o); }};
    const hecho = {toasts: [], guardado: 0, pin: 0};
    const S = {};
    const w = {S, RegistroShalom: R, toast: (t) => hecho.toasts.push(t), save: () => { hecho.guardado++; },
      openPin: (cb) => { hecho.pin++; if (w._pinOk) cb(); },
      document: {getElementById: (id) => (id === 'cfgDeclaracion' ? sel : {disabled: false}), createElement: () => ({})},
      Shalom: {declaraciones: async () => w._r, textoMotivo: (m) => 'motivo ' + m}};
    vm.runInNewContext(src, {window: w});
    const D = w.ShalomDeclaracion;
    D.pintar();
    ok(sel.opts.length === 8 && sel.value === DEF && sel.opts[0].textContent === 'Herramientas / Ferretería (Uso Personal)', 'muestra las opciones, con Herramientas elegida');
    sel.value = 'ROPA (USO PERSONAL)'; w._pinOk = false;
    D.cambiar();
    ok(hecho.pin === 1 && !S.shalomDeclaracion && sel.value === DEF && !hecho.guardado, '🔒 sin PIN no cambia');
    sel.value = 'ROPA (USO PERSONAL)'; w._pinOk = true;
    D.cambiar();
    ok(S.shalomDeclaracion === 'ROPA (USO PERSONAL)' && hecho.guardado === 1 && /Ropa/.test(hecho.toasts.pop()), 'con PIN se guarda y lo confirma');
    sel.value = 'INVENTADA'; D.cambiar();
    ok(S.shalomDeclaracion === 'ROPA (USO PERSONAL)' && hecho.pin === 2, 'una que no está en la lista se ignora');
    w._r = {ok: true, declaraciones: ['LIBROS (USO PERSONAL)', 'ROPA (USO PERSONAL)']};
    await D.actualizar();
    ok(S.shalomDeclaraciones.join() === 'LIBROS (USO PERSONAL),ROPA (USO PERSONAL)' && sel.opts.length >= 9 && hecho.guardado === 2, '🔄 suma las que trae Shalom');
    w._r = {ok: true, declaraciones: ['<img src=x>', 'ropa (uso personal)']};
    await D.actualizar();
    ok(S.shalomDeclaraciones.join() === 'ROPA (USO PERSONAL)', 'lo que llega se vuelve a limpiar antes de guardarlo');
    w._r = {ok: false, motivo: 'SIN_INSTANCIA'};
    await D.actualizar();
    ok(/motivo SIN_INSTANCIA/.test(hecho.toasts.pop()) && hecho.guardado === 3, 'si falla, lo dice y no toca nada');
    const html = E.leerReal('index.html');
    ok(/<select class="fs" id="cfgDeclaracion"/.test(html) && /aria-label="Actualizar la lista desde Shalom" title="Actualizar la lista desde Shalom">🔄<\/button>/.test(html),
       'en Configuración → Shalom, con nombre accesible');
    ok(/Shalom\.modulo\('shalom-declaracion'\)\.then\(function\(\)\{ShalomDeclaracion\.pintar\(\)\}/.test(E.leerReal('panel/config/configuracion.js')), 'se pinta al abrir Configuración');
  }

  bloque('Buscador: el número de WhatsApp pegado se limpia');
  {
    const li = E.leerReal('panel/pantalla/lista.js');
    const ctx = {normPeruPhone: (s) => { let v = String(s).replace(/\D/g, ''); if (v.startsWith('51') && v.length > 9) v = v.slice(2); return v.slice(0, 9); }};
    vm.runInNewContext(li.slice(li.indexOf('function telBusqueda'), li.indexOf('function buscarDebounce')) + ';this.f=telBusqueda;', ctx);
    ok(ctx.f('+51 987 654 321') === '987654321' && ctx.f('+51 (987) 654-321') === '987654321' && ctx.f('51987654321') === '987654321',
       '«+51 987 654 321» queda «987654321», como en el formulario');
    ok(ctx.f('987 654 321') === '987654321', 'sin +51 también se junta');
    ok(ctx.f('108241107') === '108241107' && ctx.f('40112233') === '40112233', 'una guía o un DNI no cambian');
    ok(ctx.f('Ana 987') === 'Ana 987' && ctx.f('Av. Lima 123') === 'Av. Lima 123' && ctx.f('') === '', 'nombres y direcciones no se tocan');
    ok(ctx.f('987 654') === '987 654' && ctx.f('4011 2233') === '4011 2233', 'menos de 9 dígitos (como un DNI con espacios): se deja');
    ok(/const el=\$\('fSearch'\);\s*if\(el\)\{ const n=telBusqueda\(el\.value\); if\(n!==el\.value\) el\.value=n; \}/.test(li), 'se aplica al escribir o pegar en el buscador');
  }

  bloque('La Ayuda se carga al abrirla');
  {
    const src = E.leerReal('panel/pantalla/ayuda-puerta.js');
    const hecho = {scripts: [], toasts: []};
    const w = {toast: (t) => hecho.toasts.push(t)};
    const doc = {createElement: () => ({}), head: {appendChild: (s) => hecho.scripts.push(s)}};
    vm.runInNewContext(src, {window: w, document: doc, Promise});
    const A = w.Ayuda;
    A.register('cotizacion', {titulo: 'C'});
    ok(w._ayudaCola.length === 1 && hecho.scripts.length === 0, 'al abrir el panel no se descarga: las secciones se anotan en espera');
    const abiertos = [];
    const p1 = A.abrir('envios'); A.abrir('envios');
    ok(hecho.scripts.length === 1 && /^panel\/pantalla\/ayuda\.js\?v=\d+$/.test(hecho.scripts[0].src), 'al tocar 📖 se descarga una sola vez');
    w.Ayuda = {abrir: (k) => abiertos.push(k)};
    hecho.scripts[0].onload();
    await p1;
    ok(abiertos[0] === 'envios', 'y abre la sección pedida');
    const w2 = {toast: (t) => hecho.toasts.push(t)};
    const sc2 = [];
    vm.runInNewContext(src, {window: w2, document: {createElement: () => ({}), head: {appendChild: (s) => sc2.push(s)}}, Promise});
    const p2 = w2.Ayuda.abrir('x');
    sc2[0].onerror();
    await p2;
    ok(/No se pudo abrir la ayuda/.test(hecho.toasts.pop()), 'sin conexión: lo dice');
    w2.Ayuda.abrir('x');
    ok(sc2.length === 2, 'y se puede reintentar');
    const ay = E.leerReal('panel/pantalla/ayuda.js');
    ok(/\(window\._ayudaCola \|\| \[\]\)\.forEach\(function\(x\)\{ Ayuda\.register\(x\[0\], x\[1\]\); \}\);/.test(ay), 'la Ayuda completa recoge las secciones en espera');
    ok(!/src="panel\/pantalla\/ayuda\.js/.test(E.leerReal('index.html')), 'el panel ya no la carga al abrir (26 KB menos)');
    ok(/<b>📝 Declaración jurada<\/b> 🔒/.test(ay), 'la Ayuda explica la declaración jurada');
  }
};
