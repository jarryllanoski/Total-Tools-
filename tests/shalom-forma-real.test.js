'use strict';
const P = require('../functions/shalomPuerta.js');
const R = require('../functions/registroShalom.js');

const PEDIDO = {
  id: 'id_9', status: 'ALISTADO', courier: 'SHALOM', shalomEstado: 'REGISTRADO',
  agenciaId: '312', agenciaCourier: 'SHALOM', dni: '40112233', phone: '900111222',
  pkgLargo: 30, pkgAncho: 20, pkgAlto: 12, pkgPeso: 1.5
};
const CFG = {agenciaOrigen: {agenciaId: '576', agenciaCourier: 'SHALOM'},
  instanceId: 'inst-prueba'};
const fila = (extra) => Object.assign({
  id: 77, guideNumber: '90000011', code: 'QWER',
  destination: {id: 312, name: 'AGENCIA PRUEBA'},
  receiver: {name: 'PERSONA INVENTADA', document: '40112233', phone: '900111222'},
  price: 14.5, createdAt: '2026-11-02 10:00:00'
}, extra || {});

module.exports = async ({bloque, ok}) => {
  bloque('Forma real: lista de seguimiento en "envios"');
  {
    const filas = P.filasDe({envios: [{guideNumber: '90000011'}], last_page: 1});
    ok(Array.isArray(filas) && filas.length === 1 && filas[0].guideNumber === '90000011',
       'las filas vienen en "envios" y se leen');
    ok(P.filasDe({items: [{a: 1}]}).length === 1, 'y la forma anterior (items) sigue sirviendo');
  }

  bloque('Forma real: DNI en "persona" con name, lastname y surname');
  {
    const r = P.traducirDni({success: true, persona: {type_document: 'DNI',
      document: '40112233', name: 'ANA', lastname: 'PEREZ', surname: 'QUISPE',
      full_name: 'ANA PEREZ QUISPE'}});
    ok(r.ok === true, 'la respuesta medida se entiende');
    ok(r.persona.nombres === 'ANA' && r.persona.apePaterno === 'PEREZ' &&
       r.persona.apeMaterno === 'QUISPE', 'nombres, paterno y materno en su sitio');
    ok(r.persona.dni === '40112233', 'y el número sale de "document"');
    const v = P.traducirDni({nombres: 'LUIS', apellidoPaterno: 'ROJAS', dni: '40112234'});
    ok(v.ok && v.persona.apePaterno === 'ROJAS', 'la forma anterior sigue sirviendo');
  }

  bloque('Forma real: agencias con hora_domingo');
  {
    const r = P.traducirAgencias({agencias: [{ter_id: 312, nombre: 'AGENCIA PRUEBA',
      hora_atencion: '08:00 - 20:00', hora_domingo: '09:00 - 13:00'}]});
    const a = (r.agencias || r.lista || [])[0] || {};
    ok(a.horarioDom === '09:00 - 13:00', 'el horario de domingo se lee de hora_domingo');
  }

  bloque('Forma real: lote con resultados[].ok:false');
  {
    const enviados = [{numero: '90000011'}, {numero: '90000012'}, {numero: '90000013'}];
    const j = {success: true, total: 3, exitosos: 1, fallidos: 2, resultados: [
      {entrada: '90000011', ok: true, success: true, numero: '90000011', estado: 'EN TRANSITO'},
      {entrada: '90000012', ok: false, mensaje: 'Guía no encontrada'},
      {entrada: '90000013', ok: false, message: 'timeout interno'}]};
    const r = P.partirLote(j, enviados);
    ok(r[0].ok === true, 'la que salió bien queda bien');
    ok(r[1].ok === false && r[1].motivo === 'NO_ENCONTRADO',
       'la que no existe se marca NO_ENCONTRADO — dio ' + r[1].motivo);
    ok(r[2].ok === false && r[2].motivo === 'ERROR_SHALOM',
       'otro fallo sin código se marca ERROR_SHALOM — dio ' + r[2].motivo);
    ok(r[1].http === null, 'sin código HTTP inventado');
    const c = P.partirLote({resultados: [{ok: false, status: 404, error: 'x'}]}, [{numero: '1'}]);
    ok(c[0].motivo === P.motivoDeHttp(404, 'x') && c[0].http === 404,
       'con código HTTP manda el código');
    const s = P.partirLote({resultados: [{success: false, mensaje: 'no existe'}]}, [{numero: '1'}]);
    ok(s[0].ok === false && s[0].motivo === 'NO_ENCONTRADO', 'success:false también es fallo');
    const m = P.partirLote({resultados: [{ok: true, message: 'Consulta exitosa'}]}, [{numero: '1'}]);
    ok(m[0].ok === true, 'un "message" en una fila buena no la vuelve fallo');
  }

  bloque('Forma real: pendientes sin clave, se reconoce por DNI y agencia');
  {
    const lista = [fila(), fila({guideNumber: '90000099', destination: {id: 999},
      receiver: {document: '40112233'}})];
    const e = R.buscarEnPendientes(lista, {documento: '40112233', destino: 312});
    ok(e && e.guideNumber === '90000011', 'casa por DNI de quien recibe y agencia de destino');
    ok(R.buscarEnPendientes(lista, {documento: '40112299', destino: 312}) === null,
       'otro DNI no casa');
    ok(R.buscarEnPendientes(lista, {documento: '40112233', destino: 313}) === null,
       'otra agencia no casa');
    ok(R.buscarEnPendientes(lista, {documento: '4011', destino: 312}) === null,
       'un DNI corto no basta');
    ok(R.buscarEnPendientes(lista, {documento: '40112233'}) === null,
       'sin agencia de destino no se adivina');
    const dos = [fila(), fila({guideNumber: '90000012'})];
    ok(R.buscarEnPendientes(dos, {documento: '40112233', destino: 312}) === null,
       '⚠️ si dos casan, no se elige ninguno');
    ok(R.buscarEnPendientes(dos, {documento: '40112233', destino: 312},
       ['90000012']).guideNumber === '90000011', 'salvo que la otra sea una guía ya conocida');
    ok(R.buscarEnPendientes({data: [fila()]}, {documento: '40112233', destino: 312}) !== null,
       'también dentro de "data"');
    const conClave = [fila({code_val: '1234'})];
    ok(R.buscarEnPendientes(conClave, {clave: '9999', documento: '40112233', destino: 312}) === null,
       'si la fila trae clave y no coincide, no casa aunque el DNI sí');
    ok(R.buscarEnPendientes(conClave, {clave: '1234', destino: 312}) !== null,
       'la forma anterior (clave de recojo) sigue sirviendo');
    ok(R.buscarEnPendientes(conClave, {documento: '40112233', destino: 312}) !== null,
       'si la fila trae clave pero el pedido no, se reconoce por DNI');
    const sinDoc = [fila({receiver: {name: 'SIN DOCUMENTO'}})];
    ok(R.buscarEnPendientes(sinDoc, {clave: '1234', destino: 312}) === null,
       '⚠️ sin clave en la fila ni DNI en el pedido, no se casa por vacío');
    ok(R.buscarEnPendientes([fila({destination: {id: 0}})], {documento: '40112233', destino: '0'}) === null,
       'una agencia 0 no es agencia');
    ok(R.enPendientes([fila()], '90000011') === true && R.enPendientes([fila()], '90000012') === false,
       'enPendientes reconoce guideNumber');
  }

  bloque('Forma real: guía, código y monto de la fila nueva');
  {
    const g = R.guiaDe({guideNumber: '90000011', code: 'QWER', price: 14.5});
    ok(g.guia === '90000011' && g.codigo === 'QWER', 'guideNumber y code se entienden');
    const visto = {registros: 0, guardado: null};
    const r = await R.recuperarEnvio({pedidoId: 'id_9'}, {
      leerPedido: async () => Object.assign({}, PEDIDO),
      leerConfig: async () => CFG,
      llamar: async () => { visto.registros++; return {ok: true}; },
      pendientes: async () => [fila()],
      guardar: async (c) => { visto.guardado = c; }
    });
    ok(visto.registros === 0, '⚠️ recuperar solo lee, nunca registra');
    ok(r.ok === true && visto.guardado.shalomGuia === '90000011', 'recupera la guía sin clave, por DNI');
    ok(visto.guardado.shalomCodigo === 'QWER', 'con su código');
    ok(visto.guardado.shalomMonto === 14.5, 'y el monto de "price"');
    const sinDni = await R.recuperarEnvio({pedidoId: 'id_9'}, {
      leerPedido: async () => Object.assign({}, PEDIDO, {dni: ''}),
      leerConfig: async () => CFG, pendientes: async () => [fila()],
      guardar: async () => { throw new Error('no debe guardar'); }
    });
    ok(sinDni.ok === false && sinDni.motivo === 'SIN_DATO', 'sin DNI ni clave pide el dato');
  }
};
