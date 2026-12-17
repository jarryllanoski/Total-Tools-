'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const P = require('../functions/shalomPuerta.js');
const G = require('../functions/agenciasCerca.js');

module.exports = async ({bloque, ok}) => {
  bloque('Agencias cercanas: la ubicación');
  {
    const p = G.punto('-12.04637', '-77.04279');
    ok(p && p.la === -12.05 && p.lo === -77.04 && p.llave === '-12.05,-77.04', 'se redondea a 2 decimales (~1 km): no viaja la ubicación exacta');
    ok(G.punto('40.4', '-3.7') === null && G.punto('-12', '-90') === null && G.punto('x', '1') === null && G.punto('', '') === null,
       'fuera de Perú o inválida: no');
    ok(G.punto('0.5', '-77') === null && G.punto('-12', '-60') === null, 'ni al norte del ecuador ni al este de Perú');
    ok(G.punto('0', '-68').llave === '0.00,-68.00' && G.punto('-19', '-82') !== null, 'los bordes de Perú cuentan');
  }

  bloque('Agencias cercanas: qué se devuelve');
  {
    const f = G.filas({agencias: [
      {ter_id: 312, nombre: 'AGENCIA DEMO', direccion: 'Av. Demo 123', latitud: '-12.05', longitud: '-77.04', hora_domingo: '9-13', telefono: '999',
        usuario_interno: 'x', comision: 3, dni_encargado: '12345678'},
      {ter_id: 312, nombre: 'REPETIDA', latitud: '-12', longitud: '-77'},
      {ter_id: 0, nombre: 'SIN ID', latitud: '-12', longitud: '-77'},
      {id: '45', nombre: '<b>OTRA</b>\u0007', lat: -13.5, lng: -71.9},
      {ter_id: 9, nombre: 'FUERA', latitud: '40', longitud: '-3'},
      {ter_id: 10, latitud: '-12', longitud: '-77'},
      null,
    ]});
    ok(f.length === 2 && f[0].ter_id === 312 && f[1].ter_id === 45, 'solo agencias con id, nombre y coordenadas en Perú, sin repetir');
    ok(f[0].direccion === 'Av. Demo 123' && f[0].hora_domingo === '9-13' && f[0].latitud === '-12.05', 'en el mismo formato del catálogo');
    ok(!('usuario_interno' in f[0]) && !('comision' in f[0]) && !('dni_encargado' in f[0]), '⚠️ solo campos públicos de la lista blanca');
    ok(f[1].nombre === 'bOTRA/b' && f[1].latitud === '-13.5', 'texto limpio (sin < > ni caracteres de control)');
    ok(G.filas({data: {items: Array.from({length: 40}, (_, i) => ({ter_id: i + 1, nombre: 'A' + i, latitud: '-12', longitud: '-77'}))}}).length === G.MAX,
       'hasta 20');
    ok(G.filas(null).length === 0 && G.filas({x: 1}).length === 0, 'nada reconocible: lista vacía');
  }

  bloque('Agencias cercanas: cuándo se consulta');
  {
    const pt = G.punto('-12.05', '-77.04');
    ok(G.decidir({punto: null, appCheck: true}).motivo === 'SIN_DATO', 'sin ubicación válida: no');
    ok(G.decidir({punto: pt, appCheck: false}).motivo === 'SIN_APPCHECK', '⚠️ sin App Check: no (frena bots)');
    ok(G.decidir({punto: pt, appCheck: true, cache: {ts: 1000, filas: [{a: 1}]}, ahora: 1000 + G.CACHE_MS - 1}).accion === 'cache' &&
       G.decidir({punto: pt, appCheck: true, cache: {ts: 1000, filas: []}, ahora: 1000 + G.CACHE_MS}).accion === 'consultar',
       'la misma zona se responde de memoria durante 24 h');
    ok(G.decidir({punto: pt, appCheck: true, consultasHoy: G.LIMITE_DIA}).motivo === 'TOPE_DIA' &&
       G.decidir({punto: pt, appCheck: true, consultasHoy: G.LIMITE_DIA - 1}).accion === 'consultar', 'tope de 300 consultas al día');
    ok(P.PERMITIDAS.agenciasCerca.soloServidor && P.PERMITIDAS.agenciasCerca.ruta === '/agencies/search', 'la puerta del panel no la ofrece');
    const antes = global.fetch; let url = '';
    global.fetch = async (u) => { url = u; return {ok: true, status: 200, headers: {get: () => null}, text: async () => '{}'}; };
    let malo;
    try {
      await P.llamar('agenciasCerca', 'K', {near: '-12.05,-77.04', per_page: '20'});
      const u1 = url; url = '';
      malo = await P.llamar('agenciasCerca', 'K', {near: '-12.05,-77.04&x=1'});
      ok(u1 === 'https://shalomapi.webnova.pe/agencies/search?near=-12.05%2C-77.04&per_page=20', 'pide /agencies/search?near= ordenado por distancia');
    } finally { global.fetch = antes; }
    ok(malo.motivo === 'SIN_DATO' && url === '', 'un near raro no sale');
  }

  bloque('Agencias cercanas: el servidor');
  {
    const idx = E.leer('functions/index.js');
    const h = idx.slice(idx.indexOf('async function handleAgencias'), idx.indexOf('function _reniecFuera'));
    ok(/else if \(action === "agencias"\) await handleAgencias\(req, res\);/.test(idx), 'formApi?action=agencias');
    ok(/checkRateLimit\("formApi_agencias", req\)/.test(h) && /formApi_agencias: \{windowMs: 60000, max: 10, memoria: true\}/.test(idx), '10 por minuto por IP');
    ok(/appCheck: await appCheckOk\(req\)/.test(h) && /agenciasCerca\.decidir\(/.test(h), 'usa la regla probada con App Check');
    ok(/_agCerca\.get\(pt\.llave\)/.test(h) && /_agCerca\.set\(pt\.llave/.test(h) && /if \(pt && !memo\)/.test(h),
       'memoria por zona: si ya la tiene, ni lee el contador');
    ok(/FieldValue\.increment\(1\)/.test(h) && /panel\/agenciasCerca\/dias\//.test(h), 'cuenta las consultas del día');
    ok(/agenciasCerca\.filas\(r\.json\)/.test(h) && !/r\.json\)\s*\}/.test(h.replace(/agenciasCerca\.filas\(r\.json\)/, '')), 'al cliente solo van las filas limpias');
    ok(/SHALOM_API_KEY\.value\(\)/.test(h) && !/console\.[a-z]+\([^)]*(lat|lng|near)/.test(h), '⚠️ la clave queda en el servidor y la ubicación no va a los registros');
  }

  bloque('Agencias cercanas: el formulario');
  {
    const src = E.leerReal('cliente/form-agencias.js');
    const pedidos = [];
    const ctx = {window: {}, console, localStorage: {getItem: () => null, setItem() {}}, document: {querySelector: () => null},
      $: () => null, fetch: async () => ({ok: false}), _paso3Continuar() {},
      _api: async (a, p) => { pedidos.push([a, p]); return ctx._r; }};
    vm.runInNewContext(src + ';this.AgRespaldo=AgRespaldo;this.AgLista=AgLista;', ctx);
    const R = ctx.AgRespaldo;
    ok(R.necesita('SHALOM', []) && R.necesita('SHALOM', [{_distKm: 30}]) && !R.necesita('SHALOM', [{_distKm: 3}]) && !R.necesita('OLVA', []),
       'solo para Shalom, cuando el catálogo no tiene nada a menos de 25 km');
    const u = R.unir([{ter_id: 1, nombre: 'A'}], [{ter_id: 1, nombre: 'A2', latitud: '-12', longitud: '-77'}, {ter_id: 2, nombre: 'B', latitud: '-12', longitud: '-77'},
      {ter_id: 2, nombre: 'B2', latitud: '-12', longitud: '-77'}, {ter_id: 3, nombre: 'C'}, null]);
    ok(u.map((x) => x.ter_id).join() === '1,2', 'suma las nuevas sin repetir y sin las que no tienen coordenadas');
    ctx._r = {ok: true, agencias: [{ter_id: 5}]};
    const r = await R.pedir(-12.046371, -77.042793);
    ok(pedidos[0][0] === 'agencias' && pedidos[0][1].lat === '-12.05' && pedidos[0][1].lng === '-77.04' && r.length === 1,
       '⚠️ el navegador ya manda la ubicación redondeada');
    ctx._r = {ok: false};
    ctx._r = {ok: false, agencias: [{ter_id: 1}]};
    ok((await R.pedir(-12, -77)).length === 0, 'si falla, lista vacía (sigue el catálogo)');
    ctx._r = {ok: true, agencias: 'raro'};
    ok((await R.pedir(-12, -77)).length === 0, 'y si no es una lista, también');
    ctx._api = async () => { throw new Error('red'); };
    ok((await R.pedir(-12, -77)).length === 0, 'sin red tampoco rompe');
    const ub = E.leerReal('cliente/form-ubicacion.js');
    ok(/if\(AgRespaldo\.necesita\(key, cerca\)\) _agRespaldo\(key, la, lo\);/.test(ub), 'tras ubicar, consulta el respaldo solo si hace falta');
    ok(/var token=_cercaToken;[\s\S]{0,120}if\(!nuevas\.length \|\| token!==_cercaToken\) return;[\s\S]{0,80}if\(inp && inp\.value\) return;/.test(ub),
       'si la persona ya escribió o buscó otra cosa, no le cambia la lista');
    ok(/\(!_agTodas\(key\)\.length && key!=='SHALOM'\)/.test(ub), 'si el catálogo no cargó, Shalom igual busca por ubicación');
    ok(/const CON_APPCHECK = \{reniec: true, create: true, agencias: true\};/.test(E.leerReal('cliente/comun.js')), 'la consulta lleva App Check');
  }
};
