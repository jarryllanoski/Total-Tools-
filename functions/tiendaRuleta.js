"use strict";

const MAX_PREMIOS = 8;
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function _txt(v, max) {
  if (typeof v !== "string") return "";
  return Array.from(v.replace(/[\r\n\t]+/g, " "))
      .filter((c) => c.charCodeAt(0) >= 32 && c !== "<" && c !== ">")
      .join("").replace(/ +/g, " ").trim().slice(0, max);
}

function limpiarConfig(cfg) {
  const r = (cfg && cfg.ruleta) || {};
  const premios = (Array.isArray(r.premios) ? r.premios : [])
      .map((p) => ({t: _txt(p && p.t, 40),
        peso: Math.max(0, Math.min(100, parseInt(p && p.peso, 10) || 0)),
        sin: !!(p && p.sin)}))
      .filter((p) => p.t && p.peso > 0).slice(0, MAX_PREMIOS);
  const conPremio = premios.some((p) => !p.sin);
  return {activa: !!r.activa && premios.length >= 2 && conPremio,
    premios: premios};
}

function publica(cfg) {
  const c = limpiarConfig(cfg);
  return {activa: c.activa, premios: c.activa ? c.premios.map((p) => p.t) : []};
}

function elegir(premios, aleatorio) {
  const total = premios.reduce((a, p) => a + p.peso, 0);
  if (!total) return -1;
  let x = aleatorio() * total;
  for (let i = 0; i < premios.length; i++) {
    x -= premios[i].peso;
    if (x < 0) return i;
  }
  return premios.length - 1;
}

function codigo(bytes) {
  let s = "";
  for (let i = 0; i < 6; i++) s += ALFABETO[bytes[i] % ALFABETO.length];
  return "RU-" + s;
}

function dispositivo(v) {
  return typeof v === "string" && /^[pv]_[A-Za-z0-9]{12,24}$/.test(v) ? v : "";
}

function dia(ahoraMs) {
  return new Date(ahoraMs - 5 * 3600000).toISOString().slice(0, 10)
      .replace(/-/g, "");
}

function idGiro(ahoraMs, dev, extra) {
  return dia(ahoraMs) + "_" + dev + (extra ? "_x" : "");
}

module.exports = {limpiarConfig, publica, elegir, codigo, dispositivo, dia,
  idGiro, MAX_PREMIOS};
