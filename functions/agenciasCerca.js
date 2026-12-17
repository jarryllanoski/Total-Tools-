"use strict";

const CACHE_MS = 24 * 3600 * 1000;
const LIMITE_DIA = 300;
const MAX = 20;
const CAMPOS = ["nombre", "lugar", "lugar_over", "zona", "ter_zona",
  "distrito", "provincia", "departamento", "direccion", "telefono",
  "hora_atencion", "hora_domingo", "referencia"];

function _txt(v, max) {
  const t = v === null || v === undefined ? "" : String(v);
  return t.split("").map((c) => (c.charCodeAt(0) < 32 ||
    c.charCodeAt(0) === 127 ? " " : c)).join("").replace(/[<>]/g, "")
      .trim().slice(0, max || 160);
}

function _enPeru(la, lo) {
  return isFinite(la) && isFinite(lo) && la >= -19 && la <= 0 &&
    lo >= -82 && lo <= -68;
}

function punto(lat, lng) {
  const la = parseFloat(lat);
  const lo = parseFloat(lng);
  if (!_enPeru(la, lo)) return null;
  const r = (x) => Math.round(x * 100) / 100;
  return {la: r(la), lo: r(lo), llave: r(la).toFixed(2) + "," +
    r(lo).toFixed(2)};
}

function _lista(j) {
  if (Array.isArray(j)) return j;
  if (!j || typeof j !== "object") return [];
  const ks = ["agencias", "data", "items", "results", "resultados"];
  for (let i = 0; i < ks.length; i++) {
    if (Array.isArray(j[ks[i]])) return j[ks[i]];
    if (j[ks[i]] && typeof j[ks[i]] === "object") {
      for (let k = 0; k < ks.length; k++) {
        if (Array.isArray(j[ks[i]][ks[k]])) return j[ks[i]][ks[k]];
      }
    }
  }
  return [];
}

function filas(j) {
  const out = [];
  const vistos = {};
  _lista(j).forEach((x) => {
    if (!x || typeof x !== "object" || out.length >= MAX) return;
    const id = parseInt(x.ter_id !== undefined ? x.ter_id : x.id, 10);
    const la = parseFloat(x.latitud !== undefined ? x.latitud : x.lat);
    const lo = parseFloat(x.longitud !== undefined ? x.longitud :
      (x.lng !== undefined ? x.lng : x.lon));
    if (!(id > 0) || vistos[id] || !_enPeru(la, lo)) return;
    const f = {ter_id: id, latitud: String(la), longitud: String(lo)};
    CAMPOS.forEach((k) => {
      const v = _txt(x[k]);
      if (v) f[k] = v;
    });
    if (!f.nombre) return;
    vistos[id] = true;
    out.push(f);
  });
  return out;
}

function decidir(e) {
  const o = e || {};
  if (!o.punto) {
    return {accion: "rechazar", motivo: "SIN_DATO",
      detalle: "Ubicación fuera de Perú o no válida."};
  }
  if (o.appCheck !== true) {
    return {accion: "rechazar", motivo: "SIN_APPCHECK",
      detalle: "Recarga la página e intenta de nuevo."};
  }
  const c = o.cache;
  if (c && Array.isArray(c.filas) && o.ahora - c.ts < CACHE_MS) {
    return {accion: "cache", filas: c.filas};
  }
  if ((Number(o.consultasHoy) || 0) >= LIMITE_DIA) {
    return {accion: "rechazar", motivo: "TOPE_DIA",
      detalle: "Busca tu agencia por nombre o distrito."};
  }
  return {accion: "consultar"};
}

module.exports = {punto, filas, decidir, CACHE_MS, LIMITE_DIA, MAX, CAMPOS};
