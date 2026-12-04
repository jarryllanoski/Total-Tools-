"use strict";

const BASE = "https://total-tools-24ce8.web.app";
const MAX_TOKENS = 5;
const DIAS_SUSCRIPCION = 120;
const TOKEN = /^[A-Za-z0-9_:-]{20,4096}$/;
const SEG = /^t1_[A-Za-z0-9_-]{10,60}$/;
const ESTADOS_RECLAMO = {
  "RECIBIDO": "Recibimos tu solicitud de garantía",
  "EN REVISIÓN": "Tu caso de garantía está en revisión",
  "APROBADO": "¡Tu solicitud de garantía fue aprobada!",
  "RECHAZADO": "Tu solicitud de garantía no procede",
  "RESUELTO": "Tu caso de garantía está resuelto",
};

function _txt(v) {
  return typeof v === "string" ? v.trim() : "";
}

function _status(p) {
  return _txt(p && p.status).toUpperCase();
}

function codigo(p) {
  const nro = _txt(p && p.nroComprobante).replace(/[^A-Za-z0-9-]/g, "");
  return nro || _txt(p && p.id).slice(-4).toUpperCase();
}

function _esDelivery(p) {
  return /DELIVERY|MOTORIZADO/i.test(_txt(p && p.courier));
}

function textoEstado(p) {
  const st = _status(p);
  if (st === "POR ALISTAR" || st === "ALISTADO") {
    return ["Estamos preparando tu pedido",
      "Lo estamos empacando con cuidado."];
  }
  if (st === "ENVIADO") {
    return ["¡Tu pedido va en camino!", "Ya salió de nuestra tienda."];
  }
  if (st === "LLEGÓ A DESTINO") {
    return _esDelivery(p) ?
      ["¡El motorizado está llegando!", "Ten tu DNI a la mano."] :
      ["¡Tu pedido llegó a destino!", "Ya puedes recogerlo con tu DNI."];
  }
  if (st === "PENDIENTE DE PAGO") {
    return ["Falta completar el pago", "Revisa tu seguimiento."];
  }
  if (st === "ENTREGADO" || st === "FINALIZADO") {
    return ["¡Tu pedido fue entregado!",
      "Gracias por tu compra. Cuéntanos qué tal te fue."];
  }
  if (st === "CANCELADO") {
    return ["Tu pedido fue cancelado", "Si tienes dudas, escríbenos."];
  }
  return null;
}

function foto(p) {
  const r = p && p.reclamo && typeof p.reclamo === "object" ? p.reclamo : {};
  return {s: _status(p), r: _txt(r.estado), p: _txt(r.respuesta).slice(0, 300)};
}

function mensaje(ultimo, pedido) {
  const u = ultimo && typeof ultimo === "object" ? ultimo : null;
  if (!u) return null;
  const a = foto(pedido);
  const cod = " Pedido #" + codigo(pedido) + ".";
  if (a.r && u.r && (a.r !== u.r || a.p !== u.p) &&
      Object.prototype.hasOwnProperty.call(ESTADOS_RECLAMO, a.r)) {
    return {titulo: a.r !== u.r ? ESTADOS_RECLAMO[a.r] :
      "Total Tools respondió tu solicitud de garantía",
    cuerpo: "Toca para ver el detalle." + cod, tag: "garantia"};
  }
  if (a.s && a.s !== u.s) {
    const t = textoEstado(pedido);
    if (t) return {titulo: t[0], cuerpo: t[1] + cod, tag: "pedido"};
  }
  return null;
}

function tokenValido(t) {
  return typeof t === "string" && TOKEN.test(t) ? t : "";
}

function agregar(lista, t, ahoraMs) {
  const v = (Array.isArray(lista) ? lista : [])
      .filter((x) => x && tokenValido(x.t) && x.t !== t);
  return v.concat([{t: t, ts: ahoraMs}]).slice(-MAX_TOKENS);
}

function quitar(lista, t) {
  return (Array.isArray(lista) ? lista : [])
      .filter((x) => x && tokenValido(x.t) && x.t !== t);
}

function url(trackToken) {
  const t = _txt(trackToken);
  return SEG.test(t) ? BASE + "/seguimiento.html?seg=" + t : "";
}

function activos(cfg) {
  return !(cfg && cfg.avisos && cfg.avisos.activos === false);
}

function tokenMuerto(error) {
  const c = error && error.code ? String(error.code) : "";
  return c === "messaging/registration-token-not-registered" ||
    c === "messaging/invalid-registration-token" ||
    c === "messaging/invalid-argument";
}

function vigentes(suscritos, ahoraMs) {
  const s = suscritos && typeof suscritos === "object" ? suscritos : {};
  const limite = ahoraMs - DIAS_SUSCRIPCION * 86400000;
  return Object.keys(s).filter((k) => /^[A-Za-z0-9_-]{2,64}$/.test(k) &&
    Number(s[k]) > limite);
}

module.exports = {BASE, MAX_TOKENS, DIAS_SUSCRIPCION, ESTADOS_RECLAMO, codigo,
  textoEstado, foto, mensaje, tokenValido, agregar, quitar, url, activos,
  tokenMuerto, vigentes};
