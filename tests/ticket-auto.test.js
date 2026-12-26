'use strict';
const E = require('./_entorno.js');
const T = require('../functions/ticketAuto.js');

const AHORA = 1e12;
const base = (extra) => Object.assign({courier: 'SHALOM', trackingOrderNumber: '109754322', trackingStatus: 'En tránsito'}, extra || {});

module.exports = async ({bloque, ok}) => {
  bloque('Ticket automático: cuándo lo intenta el servidor');
  {
    ok(T.decidir(base(), AHORA).intentar === true, 'apenas Shalom muestra un estado del paquete, se intenta');
    ok(['En origen', 'En destino', 'En reparto', 'Entregado'].every((e) => T.decidir(base({trackingStatus: e}), AHORA).intentar), 'cualquier estado de Shalom vale');
    ok(T.decidir(base({trackingStatus: ''}), AHORA).motivo === 'no_aceptado' && T.decidir(base({trackingStatus: 'Registrado'}), AHORA).intentar === false, 'solo registrado: todavía no');
    ok(T.decidir(base({courier: 'OLVA'}), AHORA).motivo === 'courier' && T.decidir(base({trackingOrderNumber: '12'}), AHORA).motivo === 'sin_guia', 'solo Shalom y con guía válida');
    ok(T.decidir(base({docGuia: {d: 'https://x'}}), AHORA).motivo === 'ya_tiene', 'si ya tiene ticket, no hace nada');
    ok(T.decidir(base({ticketAuto: {estado: 'ok'}}), AHORA).intentar === false && T.decidir(base({ticketAuto: {estado: 'vencida'}}), AHORA).intentar === false, '⚠️ una sola vez: si salió bien (o venció), no vuelve');
    ok(T.decidir(base({ticketAuto: {en: AHORA - 60000}}), AHORA).motivo === 'en_curso' && T.decidir(base({ticketAuto: {en: AHORA - 6 * 60000}}), AHORA).intentar, 'candado: dos procesos no lo jalan a la vez (se libera a los 5 min)');
    ok(T.decidir(base({ticketAuto: {estado: 'error', n: 3}}), AHORA).motivo === 'agotado', 'máximo 3 intentos con error');
    ok(T.decidir(base({ticketAuto: {estado: 'error', n: 1, ts: AHORA - 60000}}), AHORA).motivo === 'espera' && T.decidir(base({ticketAuto: {estado: 'error', n: 1, ts: AHORA - 30 * 60000}}), AHORA).intentar, 'tras un error espera ~25 min');
    const pd = {estado: 'por_dejar', guia: '109754322', estadoShalom: 'En tránsito'};
    ok(T.decidir(base({ticketAuto: pd}), AHORA).motivo === 'sin_cambio' && T.decidir(base({ticketAuto: pd, trackingStatus: 'En destino'}), AHORA).intentar, '«por dejar»: espera al siguiente cambio de estado');
  }

  bloque('Ticket automático: qué guarda');
  {
    const p = base({ticketAuto: {n: 1}});
    const ok1 = T.resultado({ok: true}, p, AHORA);
    ok(ok1.estado === 'ok' && ok1.en === null && ok1.guia === '109754322' && ok1.ts === AHORA, 'éxito: queda listo y se suelta el candado');
    ok(T.resultado({ok: false, motivo: 'POR_DEJAR'}, p, AHORA).estado === 'por_dejar' && T.resultado({ok: false, motivo: 'POR_DEJAR'}, p, AHORA).n === 1, 'por dejar no cuenta como error');
    ok(T.resultado({ok: false, motivo: 'VENCIDA'}, p, AHORA).estado === 'vencida', 'vencida: se detiene');
    const er = T.resultado({ok: false, motivo: 'ERROR_SHALOM'}, p, AHORA);
    ok(er.estado === 'error' && er.n === 2 && er.motivo === 'ERROR_SHALOM', 'error: suma un intento');
    ok(T.candado(p, AHORA).en === AHORA && T.candado(p, AHORA).n === 1, 'el candado marca la hora');
    const lista = Array.from({length: 10}, (_, i) => base({id: 'p' + i}));
    ok(T.elegir(lista.concat([base({courier: 'OLVA'})]), AHORA).length === 6, 'cada barrido procesa como máximo 6');
  }

  bloque('Ticket automático: conectado en el servidor');
  {
    const idx = E.leer('functions/index.js');
    ok(/async function _ticketAuto\(pid\) \{[\s\S]*?db\.runTransaction[\s\S]*?ticketAuto\.decidir\(d, ahora\)\.intentar[\s\S]*?tx\.set\(ref, \{ticketAuto: ticketAuto\.candado\(d, ahora\)\}/.test(idx),
       'toma el candado en una transacción antes de pedir a Shalom');
    ok(/await ref\.set\(_conMts\(\{ticketAuto: ticketAuto\.resultado\(r, p, Date\.now\(\)\)\}\),/.test(idx), 'guarda el resultado con marca para que el panel lo vea');
    ok(/escritos\+\+;\n\s*try \{\n\s*await _ticketAuto\(p\.id\);/.test(idx), 'cuando llega un aviso de Shalom con cambio, lo intenta enseguida');
    ok(/for \(const p of ticketAuto\.elegir\(docs, Date\.now\(\)\)\) \{\n\s*if \(Date\.now\(\) - arranque > TOPE_MS - 90000\) break;/.test(idx), 'y el barrido programado recoge los que falten, sin pasarse de tiempo');
    ok(/const salida4 = await ticketShalom\.jalar\(paso\.datos,\s*_depsTicket\(pid\)\);/.test(idx), 'el botón 🧾 manual usa lo mismo');
  }
};
