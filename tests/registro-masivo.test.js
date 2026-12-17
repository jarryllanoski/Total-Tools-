'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const P = require('../functions/shalomPuerta.js');
const R = require('../functions/registroShalom.js');
const M = require('../functions/registroMasivo.js');

const CFG = {agenciaOrigen: {agenciaId: '576', agenciaCourier: 'SHALOM'}, instanceId: 'inst-12345678'};
const base = (i, extra) => Object.assign({
  id: 'id_' + i, name: 'CLIENTE DEMO ' + i, status: 'POR ALISTAR', courier: 'SHALOM',
  agenciaId: String(300 + i), agenciaCourier: 'SHALOM', agenciaNombre: 'AGENCIA DEMO ' + i,
  dni: String(40000000 + i), phone: '90000000' + i, shalomClave: String(1000 + i),
  pkgLargo: 30, pkgAncho: 20, pkgAlto: 12, pkgPeso: 1.5,
  reniec: {nombres: 'NOMBRE' + i, apePaterno: 'PATERNO', apeMaterno: 'MATERNO'},
}, extra || {});

module.exports = async ({bloque, ok}) => {
  bloque('Registro masivo: qué pedidos van');
  {
    const prep = M.preparar([base(1), base(2), base(3, {shalomGuia: '101035310'}), base(4, {dni: ''}),
      base(5, {shalomLote: {id: 'x', estado: 'duda', en: 1}}), base(6, {courier: 'DELIVERY'}), null, {id: '../x'}], CFG);
    ok(prep.listos.map((x) => x.id).join() === 'id_1,id_2', 'solo los que pasan las mismas reglas del registro individual');
    ok(prep.fuera.map((x) => x.id).join() === 'id_3,id_4,id_5,id_6', 'y dice cuáles no van');
    ok(/ya tiene guía/.test(prep.fuera[0].motivo) && /registro masivo/.test(prep.fuera[2].motivo), 'con el motivo (ya registrado, en otro lote...)');
    const it = prep.listos[0].item;
    ok(it.destino === 301 && it.documento === '40000001' && it.phone === '900000001' && it.clave === '1001' && it.content === 'PAQUETE S' &&
       it.name === 'NOMBRE1' && it.firstname === 'PATERNO' && it.lastname === 'MATERNO' && it.cantidad === 1,
       'cada pedido con su destino, DNI, teléfono, clave y contenido, igual que el individual');
    ok(!('instanceId' in it) && !('origen' in it), 'la cuenta y el origen van una sola vez en el lote');
    const c = M.cuerpoLote(prep.listos, CFG);
    ok(c.instanceId === 'inst-12345678' && c.origen === 576 && c.pedidos.length === 2 && c.enviar === true && c.limpiar_previos === false,
       '⚠️ se envía de verdad, sin tocar otros lotes que tengas preparados en Shalom');
    ok(M.ids(['a', 'a', '../x', ' b ', null]).join() === 'a,b' && M.MAX === 20, 'ids limpios, hasta 20 por registro');
  }

  bloque('Registro masivo: la revisión tiene que ser la misma que se confirma');
  {
    const a = M.preparar([base(1), base(2)], CFG).huella;
    ok(a === M.preparar([base(1), base(2)], CFG).huella, 'misma lista, misma huella');
    ok(a !== M.preparar([base(1), base(2, {shalomClave: '9999'})], CFG).huella, 'si cambia una clave, cambia la huella');
    ok(a !== M.preparar([base(1), base(2, {agenciaId: '999'})], CFG).huella, 'si cambia un destino, también');
    ok(a !== M.preparar([base(1)], CFG).huella && /-2$/.test(a), 'y si cambia cuántos van');
    ok(a !== M.preparar([base(2), base(1)], CFG).huella, 'y si cambia el orden');
  }

  bloque('Registro masivo: qué respondió Shalom');
  {
    const L = M.preparar([base(1), base(2)], CFG).listos;
    ok(M.resultadoLote({ok: true, json: {success: true}}, L).estado === 'exito', 'sin errores: llegó');
    let r = M.resultadoLote({ok: true, json: {success: false, errores: [{indice: 1, fila: 3, error: 'DNI inválido'}]}}, L);
    ok(r.estado === 'fallo' && r.errores[0].id === 'id_2' && r.errores[0].nombre === 'CLIENTE DEMO 2' && /fila 3: DNI inválido/.test(r.errores[0].detalle),
       'con errores: todo o nada, no se envió ninguno, y dice qué fila falló');
    r = M.resultadoLote({ok: false, http: 422, json: {errors: {'2': 'teléfono'}}}, L);
    ok(r.estado === 'fallo' && r.errores[0].id === '' && /teléfono/.test(r.errores[0].detalle), 'errores en otras formas, sin inventar a qué pedido van');
    r = M.resultadoLote({ok: true, json: {errores: [{indice: 5, error: 'x'}, {indice: -1, error: 'y'}]}}, L);
    ok(r.errores[0].id === '' && r.errores[1].id === '', 'un índice fuera de la lista no se asigna a nadie');
    ok(M.resultadoLote({ok: false, http: 422, motivo: 'PETICION_INVALIDA', detalle: 'pedidos: faltan'}, L).estado === 'fallo', 'un 4xx: no se creó nada');
    ok(M.resultadoLote({ok: false, motivo: 'PUERTA_CERRADA'}, L).estado === 'fallo' && M.resultadoLote({ok: false, motivo: 'SIN_DATO'}, L).estado === 'fallo',
       'si ni salió hacia Shalom: no se creó nada');
    ok(M.resultadoLote({ok: false, http: 500}, L).estado === 'duda' && M.resultadoLote({ok: false, motivo: 'SIN_RED'}, L).estado === 'duda' &&
       M.resultadoLote({ok: false, http: 408}, L).estado === 'duda' && M.resultadoLote(null, L).estado === 'duda',
       '⚠️ un 5xx, un corte o un tiempo agotado: EN DUDA (puede haberse creado)');
    ok(M.resultadoLote({ok: true, json: {success: false, message: 'raro'}}, L).estado === 'duda', 'un «no» sin errores tampoco se da por fallido');
  }

  bloque('Registro masivo: traer las guías');
  {
    const L = M.preparar([base(1), base(2), base(3)], CFG).listos;
    const fila = (doc, dest, guia) => ({guideNumber: guia, code: 'AB12', destination: {id: dest}, receiver: {document: doc}, price: 12});
    const pend = {envios: [fila('40000001', 301, '90000001'), fila('40000002', 302, '90000002'), fila('40000002', 302, '90000099'),
      fila('40000003', 303, '90000003')]};
    let h = M.conciliar(L, pend.envios, ['90000003']);
    ok(h.id_1 && h.id_1.guideNumber === '90000001', 'casa por DNI y destino');
    ok(!h.id_2, '⚠️ si hay dos posibles, no elige ninguno (se recupera a mano)');
    ok(!h.id_3, 'no usa guías que ya tiene otro pedido');
    const dobles = M.preparar([base(1), base(7, {dni: '40000001', agenciaId: '301'})], CFG).listos;
    h = M.conciliar(dobles, [fila('40000001', 301, '90000001')], []);
    ok(Object.keys(h).length === 0, 'dos pedidos del mismo cliente al mismo destino en el lote: ninguno se adivina');
    const c = R.deEnvio(fila('40000001', 301, '90000001'), '2026-12-17T10:00:00.000Z', base(1));
    ok(c.shalomGuia === '90000001' && c.shalomCodigo === 'AB12' && c.shalomEstado === 'REGISTRADO' && c.shalomRegistradoEn === '2026-12-17T10:00:00.000Z',
       'con la guía, el pedido queda registrado como uno individual');
    ok(M.marca('abcdef12345', 'duda', 5).id === 'abcdef12345' && M.marca('x', 'enviado', 7).estado === 'enviado', 'la marca dice qué lote y en qué estado');
  }

  bloque('El candado del lote vale también para el registro individual');
  {
    ok(R.enLote({shalomLote: {estado: 'enviado'}}) && !R.enLote({shalomLote: null}) && !R.enLote({shalomLote: {estado: ''}}) && !R.enLote({}),
       'un pedido está en lote solo si la marca tiene estado');
    const f = R.faltantes(base(1, {shalomLote: {estado: 'duda'}}), CFG);
    ok(f.length === 1 && /registro masivo/.test(f[0]) && /Recuperar/.test(f[0]), '⚠️ un pedido en lote no se puede registrar uno por uno');
    ok(R.faltantes(base(1, {shalomLote: null}), CFG).length === 0, 'liberado, vuelve a poder registrarse');
    const guardado = [];
    const rr = await R.recuperarEnvio({pedidoId: 'id_1'}, {leerPedido: async () => base(1, {shalomLote: {estado: 'enviado'}}),
      leerConfig: async () => CFG, pendientes: async () => [{guideNumber: '90000001', code: 'AB12', destination: {id: 301}, receiver: {document: '40000001'}}],
      guardar: async (c) => guardado.push(c)});
    ok(rr.ok && guardado[0].shalomLote === null && guardado[0].shalomGuia === '90000001', 'al recuperar la guía de un pedido en lote, se le quita la marca');
  }

  bloque('Registro masivo: el servidor');
  {
    ok(P.PERMITIDAS.registerBulk.soloServidor && P.PERMITIDAS.registerBulk.ruta === '/account/register-bulk' && P.esperaDe('registerBulk') === 100000,
       'solo el servidor, con espera larga');
    ok(P.PERMITIDAS.registerBulk.cuerpoCampos.join() === 'instanceId,origen,pedidos,enviar,limpiar_previos', 'sin campos de más (ni el PIN)');
    ok(P.ORQUESTADAS.registrarLote && P.ORQUESTADAS.liberarLote, 'el panel las pide como operaciones del servidor');
    const idx = E.leer('functions/index.js');
    const fn = idx.slice(idx.indexOf('async function _registroMasivo'), idx.indexOf('async function _avisosActivos'));
    ok(/if \(d\.confirmar !== true\) \{\s*return \{ok: true, simulacro: simulacro, huella: prep\.huella,/.test(fn), 'sin confirmar, solo devuelve la revisión');
    const antesDe = (t) => { const i = fn.indexOf(t); return i >= 0 && i < fn.indexOf('_porLaPuerta("registerBulk"'); };
    ok(antesDe('if (simulacro) return {ok: false, motivo: "SIMULACRO"};'), 'en modo simulación nunca llama a Shalom');
    ok(antesDe('const mal = _pinDe(correo, d.pin, cfgDoc);\n  if (mal) return {ok: false, motivo: mal};'), 'pide PIN antes');
    const pinFn = idx.slice(idx.indexOf('function _pinDe'), idx.indexOf('async function _registroMasivo'));
    ok(/if \(claveRecojo\.pinFrenado\(_pinFallos\.get\(correo\), ahora\)\) \{\s*return "PIN_FRENADO";/.test(pinFn) &&
       /claveRecojo\.anotarFallo/.test(pinFn) && /_pinFallos\.delete\(correo\)/.test(pinFn), 'el PIN comparte el freno de 5 intentos');
    ok(/prep\.huella !== String\(d\.huella \|\| ""\)/.test(fn) && /prep\.fuera\.length/.test(fn), 'si algo cambió desde la revisión, no envía');
    ok(/db\.runTransaction/.test(fn) && /!registroShalom\.enLote\(s\.data\(\)\)/.test(fn) && fn.indexOf('runTransaction') < fn.indexOf('_porLaPuerta("registerBulk"'),
       '⚠️ antes de enviar marca los pedidos en una transacción: dos clics no crean dos lotes');
    ok(/res\.estado === "fallo"\) \{\s*await marcarTodos\(null\);/.test(fn), 'si Shalom no aceptó, se liberan');
    ok(/res\.estado === "duda"\) \{\s*await marcarTodos\(registroMasivo\.marca\(loteId, "duda"/.test(fn), 'si quedó en duda, quedan bloqueados (no se reintenta solo)');
    ok(/Date\.now\(\) - t0 < 70000/.test(fn) && /registroMasivo\.conciliar\(prep\.listos, pend, conocidas\)/.test(fn), 'trae las guías si sobra tiempo');
    ok(/where\("shalomGuia", "!=", ""\)\s*\.select\("shalomGuia"\)/.test(fn), 'para no confundir guías, lee solo el campo guía de los pedidos');
    ok(/_conMts\(c\)/.test(fn) && /_conMts\(\{shalomLote: valor\}\)/.test(fn), 'todo con _conMts para que el panel sincronice');
    ok(/if \(!p \|\| !registroShalom\.enLote\(p\) \|\| registroShalom\.estaRegistrado\(p\)\)/.test(fn) && /shalomLote: null/.test(fn),
       'liberar: con PIN, solo un pedido en lote y sin guía');
    ok(!/console\.(log|warn|error)\([^)]*(pin|clave|documento|dni)/i.test(fn), '⚠️ ni PIN, ni claves, ni DNI en los registros');
  }

  bloque('Registro masivo: el panel');
  {
    const src = E.leerReal('panel/shalom/registro-masivo.js');
    const els = {};
    const hoja = {id: 'regMasivoHoja', innerHTML: '', addEventListener(t, f) { this.tecla = f; }, classList: {on: false, add() { this.on = true; }, remove() { this.on = false; }}, setAttribute() {},
      querySelector: () => null};
    const hecho = {toasts: [], llamadas: [], pin: false, confirmar: true};
    const S = {shipments: [{id: 'id_1'}, {id: 'id_2'}]};
    const w = {S, toast: (t) => hecho.toasts.push(t), confirm: () => hecho.confirmar, render() {},
      openPin: (cb) => { hecho.pin = true; cb(); },
      LoteDocs: {marcadosDe: () => w._marcados},
      document: {getElementById: (id) => (id === 'regMasivoHoja' && els.hoja ? hoja : els[id] || null),
        createElement: (t) => { if (t === 'style') return {}; els.hoja = true; return hoja; }, head: {appendChild(x) { els.estilos = x; }}, body: {appendChild() {}}},
      Shalom: {textoMotivo: (m) => 'motivo ' + m, registrarLote: async (ids, o) => { hecho.llamadas.push([ids.join(), o]); return w._r.shift(); },
        liberarLote: async (id, pin) => { hecho.llamadas.push(['lib', id, pin]); return w._r.shift(); }}};
    const ctx = {window: w, _pinEntry: '4821', _dirtyShips: new Set()};
    vm.runInNewContext(src, ctx);
    const V = w.RegistroMasivo;
    w._marcados = [];
    ok(await V.iniciar('SHALOM') === null && /Marca los pedidos/.test(hecho.toasts.pop()), 'sin marcados: lo dice');
    w._marcados = Array.from({length: 21}, (_, i) => 'p' + i);
    ok(await V.iniciar('SHALOM') === null && /Máximo 20/.test(hecho.toasts.pop()), 'más de 20: no');
    w._marcados = ['id_1', 'id_2'];
    ctx._dirtyShips.add('id_2');
    ok(await V.iniciar('SHALOM') === null && /se guarden/.test(hecho.toasts.pop()) && !hecho.llamadas.length, 'con cambios sin guardar: espera');
    ctx._dirtyShips.clear();
    const vistaR = {ok: true, simulacro: false, huella: 'h1-2', listos: [{id: 'id_1', nombre: '<b>ANA</b>', agencia: 'AG', contenido: 'PAQUETE S', clave: '1001'}],
      fuera: [{id: 'id_2', nombre: 'LUIS', motivo: 'Falta DNI'}]};
    w._r = [vistaR, vistaR];
    await V.iniciar('SHALOM');
    ok(hecho.llamadas[0][0] === 'id_1,id_2' && !hecho.llamadas[0][1].confirmar, 'primero pide la revisión (no registra)');
    ok(hoja.classList.on && /&lt;b&gt;ANA&lt;\/b&gt;/.test(hoja.innerHTML) && /Falta DNI/.test(hoja.innerHTML) && /no permite anularlos/.test(hoja.innerHTML) &&
       /Registrar 1 en Shalom/.test(hoja.innerHTML), 'muestra quiénes van, quiénes no y por qué, con la advertencia');
    hoja.tecla({key: 'Escape'});
    ok(!hoja.classList.on, 'Escape cierra el diálogo');
    await V.iniciar('SHALOM');
    ok(els.estilos && /\.rm-hoja\{position:fixed/.test(els.estilos.textContent), 'los estilos del diálogo llegan con el módulo (no pesan al abrir el panel)');
    ok(/role/.test(src) && /aria-modal/.test(src) && /aria-label="Cerrar"/.test(hoja.innerHTML), 'es un diálogo accesible');
    hecho.confirmar = false;
    V.confirmar();
    ok(!hecho.pin && hecho.llamadas.length === 2, 'si no confirma, nada');
    hecho.confirmar = true;
    w._r = [{ok: true, estado: 'exito', registrados: 1, conGuia: 1, campos: {id_1: {shalomGuia: '90000001', shalomLote: null}}, porRecuperar: []}];
    V.confirmar();
    await new Promise((r) => setImmediate(r));
    const c = hecho.llamadas[2];
    ok(hecho.pin && c[0] === 'id_1' && c[1].confirmar === true && c[1].huella === 'h1-2' && c[1].pin === '4821', 'confirma, pide PIN y manda solo los revisados con su huella');
    ok(S.shipments[0].shalomGuia === '90000001' && /Shalom recibió 1 envío/.test(hoja.innerHTML), 'aplica las guías y lo cuenta');
    ok(V.resultadoHtml({ok: false, estado: 'duda'}).indexOf('No los registres otra vez') >= 0, '⚠️ en duda: no registrar otra vez');
    ok(/no se registró ninguno/.test(V.resultadoHtml({ok: false, estado: 'fallo', errores: [{nombre: 'ANA', detalle: '<i>DNI</i>'}]})) &&
       /&lt;i&gt;DNI&lt;\/i&gt;/.test(V.resultadoHtml({ok: false, estado: 'fallo', errores: [{nombre: 'ANA', detalle: '<i>DNI</i>'}]})),
       'rechazado: no se registró ninguno, con los errores escapados');
    ok(/Ábrelo y pulsa «Recuperar»/.test(V.resultadoHtml({ok: true, registrados: 2, conGuia: 1, porRecuperar: [{nombre: 'LUIS'}]})), 'los que faltan, a recuperar');
    ok(/Modo simulación/.test(V.revisionHtml({simulacro: true, listos: [{id: 'a', nombre: 'A'}], fuera: []})) &&
       !/rm-ir/.test(V.revisionHtml({simulacro: true, listos: [{id: 'a', nombre: 'A'}], fuera: []})), 'en simulación no hay botón de registrar');
    w._r = [{ok: true}];
    S.shipments[1].shalomLote = {estado: 'duda'};
    await V.liberar('id_2');
    ok(hecho.llamadas.pop().join() === 'lib,id_2,4821' && S.shipments[1].shalomLote === null, 'liberar pide confirmación y PIN');
    const sr = E.leerReal('panel/shalom/shalom-registro.js');
    ok(/if\(R\.enLote && R\.enLote\(ped\)\)\{/.test(sr) && /recuperarEnvioPanel\(\)/.test(sr) && /RegistroMasivo\.liberar/.test(sr), 'en el pedido: Recuperar o Liberar');
    ok(/!\/\^\[A-Za-z0-9_-\]\{1,80\}\$\/\.test\(String\(p\.id \|\| ''\)\)\) return '';/.test(sr), 'el id va al onclick solo si es limpio');
    const li = E.leerReal('panel/pantalla/lista.js');
    ok(/aria-label="Registrar en Shalom los marcados" onclick="Shalom\.modulo\('registro-masivo'\)\.then/.test(li), 'botón 📤 en el grupo de Shalom, carga el módulo al usarlo');
  }
};
