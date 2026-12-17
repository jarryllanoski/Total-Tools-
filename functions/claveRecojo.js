"use strict";

const ID_PEDIDO = /^[A-Za-z0-9_-]{1,80}$/;
const GUIA = /^(?:[0-9]{8}|1[0-9]{8})$/;
const CODIGO = /^[A-Za-z0-9]{4,8}$/;
const CLAVE = /^[0-9]{4}$/;
const INSTANCIA = /^[A-Za-z0-9-]{8,64}$/;
const PIN_DEFECTO = "1234";
const PIN_INTENTOS = 5;
const PIN_VENTANA_MS = 10 * 60 * 1000;
const HISTORIAL_MAX = 10;
const LINEA = "🔑 Clave Shalom:";

function _txt(v) {
  return v === null || v === undefined ? "" : String(v).trim();
}

function pinFrenado(reg, ahora) {
  const r = reg && typeof reg === "object" ? reg : null;
  if (!r || ahora - r.desde > PIN_VENTANA_MS) return false;
  return r.fallos >= PIN_INTENTOS;
}

function anotarFallo(reg, ahora) {
  const r = reg && typeof reg === "object" ? reg : null;
  if (!r || ahora - r.desde > PIN_VENTANA_MS) return {fallos: 1, desde: ahora};
  return {fallos: r.fallos + 1, desde: r.desde};
}

function notaConNuevaClave(previa, clave, guia) {
  const resto = _txt(previa).split("\n").filter((l) =>
    l.trim().indexOf(LINEA) !== 0).join("\n").trim();
  const linea = LINEA + " " + clave + (guia ? " · guía " + guia : "");
  return resto ? resto + "\n" + linea : linea;
}

function entregado(p) {
  return _txt(p.status).toUpperCase() === "FINALIZADO" ||
    /ENTREGADO/i.test(_txt(p.trackingStatus));
}

function resultadoShalom(r) {
  if (!r || !r.ok) {
    return {ok: false, motivo: (r && r.motivo) || "ERROR_SHALOM",
      detalle: (r && r.detalle) || ""};
  }
  const j = r.json && typeof r.json === "object" ? r.json : {};
  const d = j.data && typeof j.data === "object" ? j.data : {};
  const no = (x) => x.success === false || x.ok === false ||
    x.changed === false || x.cambiado === false;
  if (no(j) || no(d) || j.error || d.error) {
    const m = _txt(j.message || j.mensaje || j.error || d.message ||
      d.mensaje || d.error).slice(0, 200);
    return {ok: false, motivo: /no (se )?encontr|not found|no existe/i
        .test(m) ? "NO_ENCONTRADO" : "ERROR_SHALOM", detalle: m};
  }
  return {ok: true};
}

async function cambiar(datos, deps) {
  const d = datos && typeof datos === "object" ? datos : {};
  const pid = _txt(d.pedidoId);
  const clave = _txt(d.clave);
  if (!ID_PEDIDO.test(pid) || !CLAVE.test(clave)) {
    return {ok: false, motivo: "SIN_DATO",
      detalle: "La clave nueva son 4 dígitos."};
  }
  const ahora = deps.ahora ? deps.ahora() : Date.now();
  if (pinFrenado(deps.pinRegistro ? deps.pinRegistro() : null, ahora)) {
    return {ok: false, motivo: "PIN_FRENADO"};
  }
  const cfg = (await deps.leerConfig()) || {};
  const pin = _txt(cfg.statusPin) || PIN_DEFECTO;
  if (_txt(d.pin) !== pin) {
    if (deps.pinFallo) deps.pinFallo(ahora);
    return {ok: false, motivo: "PIN_MAL"};
  }
  const pedido = await deps.leerPedido(pid);
  if (!pedido) return {ok: false, motivo: "NO_ENCONTRADO"};
  if (!/SHALOM/i.test(_txt(pedido.courier))) {
    return {ok: false, motivo: "SIN_DATO",
      detalle: "Solo para pedidos de Shalom."};
  }
  const guia = _txt(pedido.trackingOrderNumber || pedido.shalomGuia);
  if (!GUIA.test(guia)) {
    return {ok: false, motivo: "SIN_GUIA"};
  }
  if (entregado(pedido)) return {ok: false, motivo: "ENTREGADO"};
  if (_txt(pedido.shalomClave) === clave) {
    return {ok: false, motivo: "SIN_CAMBIO"};
  }
  const inst = cfg.shalomInstancia && typeof cfg.shalomInstancia === "object" ?
    _txt(cfg.shalomInstancia.id) : "";
  if (!INSTANCIA.test(inst)) return {ok: false, motivo: "SIN_INSTANCIA"};
  const codigo = _txt(pedido.trackingOrderCode || pedido.shalomCodigo)
      .toUpperCase();
  const cuerpo = {instanceId: inst, guia: guia, clave: clave};
  if (CODIGO.test(codigo)) cuerpo.codigo = codigo;
  const res = resultadoShalom(await deps.llamar(cuerpo));
  if (!res.ok) return res;
  const previos = Array.isArray(pedido.shalomClaveCambios) ?
    pedido.shalomClaveCambios.filter((x) => x && typeof x === "object") : [];
  const campos = {
    shalomClave: clave,
    privateNote: notaConNuevaClave(pedido.privateNote, clave, guia),
    shalomClaveCambios: previos.concat([{ts: ahora, guia: guia,
      por: _txt(deps.correo).slice(0, 120)}]).slice(-HISTORIAL_MAX),
  };
  await deps.guardar(campos);
  return {ok: true, campos: campos};
}

module.exports = {cambiar, resultadoShalom, notaConNuevaClave, pinFrenado,
  anotarFallo, entregado, PIN_INTENTOS, PIN_VENTANA_MS, HISTORIAL_MAX};
