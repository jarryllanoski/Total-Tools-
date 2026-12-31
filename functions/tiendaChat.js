"use strict";

const MAX_MSGS = 60;
const MAX_TEXTO = 400;
const ESPERA_MS = 2500;
const POR_HORA = 30;
const AVISO_MS = 10 * 60000;

function idValido(id) {
  return typeof id === "string" && /^v_[A-Za-z0-9]{12,24}$/.test(id);
}

function texto(v, max) {
  if (typeof v !== "string") return "";
  return Array.from(v.replace(/[\r\n\t]+/g, " "))
      .filter((c) => c.charCodeAt(0) >= 32 && c !== "<" && c !== ">")
      .join("").replace(/ +/g, " ").trim().slice(0, max || MAX_TEXTO);
}

function apodo(v) {
  return texto(v, 40).replace(/[^\p{L}\p{N} ._-]+/gu, "").trim()
      .slice(0, 16) || "Cliente";
}

function codigo(v) {
  const c = texto(v, 40).toUpperCase();
  return /^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(c) ? c : "";
}

function categoria(v) {
  return typeof v === "string" && /^[a-z0-9-]{1,30}$/.test(v) ? v : "";
}

function lista(m) {
  return (Array.isArray(m) ? m : []).filter((x) => x &&
    (x.q === "c" || x.q === "a") && typeof x.t === "string" &&
    typeof x.ts === "number");
}

function agregar(doc, quien, t, ahora, extra) {
  const d = doc || {};
  const msgs = lista(d.m);
  const limpio = texto(t);
  if (!limpio) return {ok: false, motivo: "vacio"};
  if (quien === "c") {
    const mios = msgs.filter((x) => x.q === "c");
    const ult = mios.length ? mios[mios.length - 1].ts : 0;
    if (ahora - ult < ESPERA_MS) return {ok: false, motivo: "rapido"};
    const hora = mios.filter((x) => ahora - x.ts < 3600000).length;
    if (hora >= POR_HORA) return {ok: false, motivo: "limite"};
  }
  const e = extra || {};
  const msg = {q: quien, t: limpio, ts: ahora};
  if (quien === "c" && e.noHallado === true) msg.nh = 1;
  const nuevo = msgs.concat([msg]).slice(-MAX_MSGS);
  const out = {m: nuevo, ts: ahora, ult: quien};
  if (quien === "c") {
    out.apodo = apodo(e.apodo || d.apodo);
    out.nuevo = (Number(d.nuevo) || 0) + 1;
    const p = codigo(e.producto);
    if (p) out.prod = p;
    const cat = categoria(e.cat);
    if (cat) out.cat = cat;
    if (!d.creado) out.creado = ahora;
  }
  const ultCliente = msgs.filter((x) => x.q === "c").slice(-1)[0];
  const avisar = quien === "c" && (!ultCliente ||
    ahora - ultCliente.ts > AVISO_MS);
  return {ok: true, doc: out, msg: msg, avisar: avisar};
}

function desde(doc, ts) {
  const t = Number(ts) || 0;
  return lista((doc || {}).m).filter((x) => x.ts > t)
      .map((x) => ({q: x.q, t: x.t, ts: x.ts}));
}

module.exports = {idValido, texto, apodo, codigo, categoria, lista, agregar,
  desde,
  MAX_MSGS, ESPERA_MS, POR_HORA, AVISO_MS};
