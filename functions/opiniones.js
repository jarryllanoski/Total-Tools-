"use strict";

const MAX_PUBLICAS = 20;
const MAX_MOSTRAR = 6;
const MIN_TEXTO = 3;

function _txt(v, max) {
  if (typeof v !== "string") return "";
  return Array.from(v.replace(/[\r\n\t]+/g, " "))
      .filter((c) => c.charCodeAt(0) >= 32 && c !== "<" && c !== ">")
      .join("").replace(/ +/g, " ").trim().slice(0, max);
}

function _estrellas(v) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : 0;
}

function nombre(n) {
  const p = _txt(n, 60).split(" ")[0] || "";
  return p ? (p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
      .slice(0, 20) : "Cliente";
}

function pendiente(pedido, resena, ahoraMs) {
  const p = pedido || {};
  const r = resena || {};
  const id = _txt(p.id, 64);
  const texto = _txt(r.texto, 300);
  const estrellas = _estrellas(r.estrellas);
  if (r.publicar !== true || !estrellas || texto.length < MIN_TEXTO ||
      !/^[A-Za-z0-9_-]{2,64}$/.test(id)) {
    return null;
  }
  return {id, n: nombre(p.name), estrellas, texto,
    fecha: new Date(ahoraMs).toISOString()};
}

function item(o) {
  const x = o && typeof o === "object" ? o : {};
  const estrellas = _estrellas(x.estrellas);
  const texto = _txt(x.texto, 300);
  if (!estrellas || texto.length < MIN_TEXTO) return null;
  const fecha = /^\d{4}-\d{2}/.test(String(x.fecha || "")) ?
    String(x.fecha).slice(0, 7) : "";
  return {n: _txt(x.n, 20) || "Cliente", estrellas, texto, mes: fecha};
}

function publico(stats, publicas) {
  const s = stats && typeof stats === "object" ? stats : {};
  const total = Number.isInteger(s.total) && s.total > 0 ? s.total : 0;
  const suma = Number(s.suma) || 0;
  const lista = (publicas && Array.isArray(publicas.lista) ?
    publicas.lista : []).map(item).filter(Boolean).slice(0, MAX_MOSTRAR);
  if (!total && !lista.length) return null;
  const promedio = total ?
    Math.round(Math.min(5, Math.max(1, suma / total)) * 10) / 10 : 0;
  return {promedio, total, lista};
}

function cambiarVisible(lista, pedidoId, pedido, mostrar, ahoraMs) {
  const actual = (Array.isArray(lista) ? lista : []).filter((x) =>
    x && typeof x === "object" && x.id !== pedidoId);
  if (!mostrar) return {ok: true, lista: actual};
  const p = pedido && typeof pedido === "object" ? pedido : null;
  if (!p) return {ok: false, motivo: "NO_ENCONTRADO"};
  const r = p.resena && typeof p.resena === "object" ? p.resena : {};
  if (r.publicar !== true) return {ok: false, motivo: "SIN_PERMISO_CLIENTE"};
  const it = pendiente(Object.assign({}, p, {id: pedidoId}), r,
      Date.parse(String(r.fecha || "")) || ahoraMs);
  if (!it) return {ok: false, motivo: "SIN_COMENTARIO"};
  if (actual.length >= MAX_PUBLICAS) return {ok: false, motivo: "LLENO"};
  return {ok: true, lista: [it].concat(actual)};
}

function linkLibro(cfg) {
  const s = cfg && typeof cfg.link === "string" ? cfg.link.trim() : "";
  let u;
  try {
    u = new URL(s);
  } catch (e) {
    return "";
  }
  if (u.protocol !== "https:" || u.username || u.password ||
      s.length > 500 || /["'<>\s]/.test(s)) {
    return "";
  }
  return u.toString();
}

module.exports = {MAX_PUBLICAS, MAX_MOSTRAR, MIN_TEXTO, nombre, pendiente,
  item, publico, linkLibro, cambiarVisible};
