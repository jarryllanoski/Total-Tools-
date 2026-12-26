"use strict";

const MAX_INTENTOS = 3;
const CANDADO_MS = 5 * 60 * 1000;
const ESPERA_ERROR_MS = 25 * 60 * 1000;
const POR_TANDA = 6;
const ACEPTADO = /origen|tr[aá]nsito|destino|reparto|entregad|recib|camino/i;

function _guia(p) {
  return String((p && (p.trackingOrderNumber || p.shalomGuia)) || "").trim();
}

function aceptado(p) {
  return ACEPTADO.test(String((p && (p.trackingStatus || p.shalomEstado)) ||
    ""));
}

function decidir(p, ahora) {
  if (!p || typeof p !== "object") return {intentar: false, motivo: "sin"};
  if (!/SHALOM/i.test(String(p.courier || ""))) {
    return {intentar: false, motivo: "courier"};
  }
  if (!/^(?:[0-9]{8}|1[0-9]{8})$/.test(_guia(p))) {
    return {intentar: false, motivo: "sin_guia"};
  }
  if (p.docGuia && typeof p.docGuia === "object" && p.docGuia.d) {
    return {intentar: false, motivo: "ya_tiene"};
  }
  const t = (p.ticketAuto && typeof p.ticketAuto === "object") ?
    p.ticketAuto : {};
  if (t.estado === "ok" || t.estado === "vencida") {
    return {intentar: false, motivo: t.estado};
  }
  if (t.en && ahora - t.en < CANDADO_MS) {
    return {intentar: false, motivo: "en_curso"};
  }
  const n = Number(t.n) || 0;
  if (n >= MAX_INTENTOS) return {intentar: false, motivo: "agotado"};
  if (t.estado === "error" && t.ts && ahora - t.ts < ESPERA_ERROR_MS) {
    return {intentar: false, motivo: "espera"};
  }
  if (!aceptado(p)) return {intentar: false, motivo: "no_aceptado"};
  if (t.estado === "por_dejar" && t.guia === _guia(p) &&
      t.estadoShalom === String(p.trackingStatus || "")) {
    return {intentar: false, motivo: "sin_cambio"};
  }
  return {intentar: true, motivo: "aceptado"};
}

function candado(p, ahora) {
  const t = (p && p.ticketAuto && typeof p.ticketAuto === "object") ?
    p.ticketAuto : {};
  return Object.assign({}, t, {en: ahora});
}

function resultado(r, p, ahora) {
  const t = (p && p.ticketAuto && typeof p.ticketAuto === "object") ?
    p.ticketAuto : {};
  const base = {en: null, ts: ahora, guia: _guia(p),
    estadoShalom: String((p && p.trackingStatus) || "")};
  const n = Number(t.n) || 0;
  if (r && r.ok) return Object.assign(base, {estado: "ok", n: n});
  const m = (r && r.motivo) || "ERROR_SHALOM";
  if (m === "POR_DEJAR") {
    return Object.assign(base, {estado: "por_dejar", n: n});
  }
  if (m === "VENCIDA") return Object.assign(base, {estado: "vencida", n: n});
  return Object.assign(base, {estado: "error", motivo: String(m).slice(0, 40),
    n: n + 1});
}

function elegir(pedidos, ahora, max) {
  return (pedidos || []).filter((p) => decidir(p, ahora).intentar)
      .slice(0, max || POR_TANDA);
}

module.exports = {MAX_INTENTOS, CANDADO_MS, ESPERA_ERROR_MS, POR_TANDA,
  aceptado, decidir, candado, resultado, elegir};
