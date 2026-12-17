"use strict";

const OCULTAR =
  /token|password|contrase|clave|secret|hash|api.?key|firma|signature/i;
const ESTADOS = ["SUCCESS", "FAILED", "PENDING", "CANCELLED"];

function _txt(v) {
  return v === null || v === undefined ? "" : String(v).trim();
}

function _limpio(v, max) {
  return _txt(v).split("").map((c) => (c.charCodeAt(0) < 32 ||
    c.charCodeAt(0) === 127 ? " " : c)).join("")
      .replace(/sk_[A-Za-z0-9_-]{6,}/g, "sk_***").slice(0, max || 120);
}

function _primero(o, ks) {
  if (!o || typeof o !== "object") return undefined;
  for (let i = 0; i < ks.length; i++) {
    if (o[ks[i]] !== undefined && o[ks[i]] !== null && o[ks[i]] !== "") {
      return o[ks[i]];
    }
  }
  return undefined;
}

function _lista(j, ks) {
  if (Array.isArray(j)) return j;
  if (!j || typeof j !== "object") return null;
  for (let i = 0; i < ks.length; i++) {
    const v = j[ks[i]];
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object") {
      for (let k = 0; k < ks.length; k++) {
        if (Array.isArray(v[ks[k]])) return v[ks[k]];
      }
    }
  }
  return null;
}

function _fecha(v) {
  const t = Date.parse(_txt(v));
  return isFinite(t) ? new Date(t).toISOString() : "";
}

function _guia(x) {
  const d = x && typeof x.data === "object" && x.data ? x.data : {};
  const p = x && typeof x.payload === "object" && x.payload ? x.payload : {};
  const pd = typeof p.data === "object" && p.data ? p.data : {};
  return _txt(_primero(x, ["orderNumber", "guia", "numero"]) ||
    _primero(d, ["orderNumber", "guia"]) || _primero(pd, ["orderNumber"]))
      .replace(/\D/g, "").slice(0, 12);
}

function traducirWebhook(j, urlEsperada) {
  if (!j || typeof j !== "object") {
    return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  }
  const w = [j.webhook, j.data, j].find((o) => o && typeof o === "object" &&
    _primero(o, ["url", "webhookUrl", "endpoint"]) !== undefined) || null;
  const url = w ? _txt(_primero(w, ["url", "webhookUrl", "endpoint"])) : "";
  let host = "";
  try {
    host = url ? new URL(url).host : "";
  } catch (e) {
    host = "";
  }
  const activo = w && typeof w.active === "boolean" ? w.active :
    (w && typeof w.activo === "boolean" ? w.activo : null);
  return {ok: true, configurado: !!url && activo !== false,
    host: _limpio(host, 80), esEste: !!url && url === _txt(urlEsperada),
    activo: activo};
}

function traducirEntregas(j) {
  const lista = _lista(j, ["data", "items", "deliveries", "entregas",
    "results"]);
  if (!lista) return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  const cuenta = {SUCCESS: 0, FAILED: 0, PENDING: 0, CANCELLED: 0};
  const fallos = [];
  let ultima = null;
  lista.forEach((x) => {
    if (!x || typeof x !== "object") return;
    const est = _txt(_primero(x, ["status", "estado"])).toUpperCase();
    if (ESTADOS.indexOf(est) < 0) return;
    cuenta[est]++;
    const fecha = _fecha(_primero(x, ["createdAt", "created_at", "fecha",
      "deliveredAt", "lastAttemptAt", "updatedAt"]));
    const http = Number(_primero(x, ["responseStatus", "response_status",
      "statusCode", "http", "httpStatus"]));
    const fila = {estado: est, fecha: fecha,
      http: isFinite(http) && http > 0 ? http : null, guia: _guia(x)};
    if (!ultima || (fecha && fecha > ultima.fecha)) ultima = fila;
    if (est === "FAILED" && fallos.length < 5) fallos.push(fila);
  });
  const total = Number(_primero(j, ["total", "count"]));
  return {ok: true, revisadas: cuenta.SUCCESS + cuenta.FAILED +
    cuenta.PENDING + cuenta.CANCELLED, total: isFinite(total) ? total : null,
  exitosas: cuenta.SUCCESS, fallidas: cuenta.FAILED,
  pendientes: cuenta.PENDING, canceladas: cuenta.CANCELLED,
  ultima: ultima, fallos: fallos};
}

function traducirDetalle(j) {
  if (!j || typeof j !== "object") {
    return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  }
  const msn = _limpio(_primero(j, ["msn", "message", "mensaje"]), 200);
  const data = j.data;
  if (j.valor === false || j.success === false || !data ||
      typeof data !== "object") {
    return {ok: false, motivo: /no (se )?encontr|not found|no existe/i
        .test(msn) || j.valor === false ? "NO_ENCONTRADO" :
      "FORMATO_DESCONOCIDO", detalle: msn};
  }
  const campos = [];
  const visitar = (o, ruta, prof) => {
    Object.keys(o).forEach((k) => {
      if (campos.length >= 40 || OCULTAR.test(k)) return;
      const v = o[k];
      const r = ruta ? ruta + " › " + k : k;
      if (v && typeof v === "object") {
        if (prof < 2 && !Array.isArray(v)) visitar(v, r, prof + 1);
        return;
      }
      const t = typeof v === "boolean" ? (v ? "sí" : "no") : _limpio(v);
      if (t) campos.push({k: _limpio(r.replace(/_/g, " "), 60), v: t});
    });
  };
  visitar(data, "", 0);
  if (!campos.length) return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  return {ok: true, campos: campos, msn: msn};
}

function traducirHistorial(j) {
  const lista = _lista(j, ["data", "items", "envios", "historial", "results",
    "shipments"]);
  if (!lista) return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  const filas = [];
  lista.forEach((x) => {
    if (!x || typeof x !== "object" || filas.length >= 50) return;
    const guia = _txt(_primero(x, ["guideNumber", "numero", "orderNumber",
      "guia", "service_order_guia_empresarial"])).replace(/\D/g, "");
    if (!guia) return;
    const dest = _primero(x, ["destination", "destino",
      "destination_station"]);
    const rec = _primero(x, ["receiver", "destinatario", "cliente"]);
    filas.push({
      guia: guia.slice(0, 12),
      fecha: _limpio(_primero(x, ["deliveredAt", "fecha_entrega",
        "updatedAt", "fecha", "createdAt", "date"]), 30),
      destino: _limpio(dest && typeof dest === "object" ?
        _primero(dest, ["name", "nombre", "ter_nombre"]) : dest, 60),
      cliente: _limpio(rec && typeof rec === "object" ?
        _primero(rec, ["name", "nombre", "full_name"]) : rec, 60),
      estado: _limpio(_primero(x, ["status", "estado"]), 30),
    });
  });
  const ult = Number(_primero(j, ["last_page", "lastPage", "total_pages",
    "pages"]) || (j && j.meta && j.meta.last_page));
  return {ok: true, filas: filas, ultimaPagina: isFinite(ult) && ult > 0 ?
    Math.min(ult, 500) : 1};
}

module.exports = {traducirWebhook, traducirEntregas, traducirDetalle,
  traducirHistorial, OCULTAR};
