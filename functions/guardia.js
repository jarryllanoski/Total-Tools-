"use strict";

const MODOS = ["normal", "ataque", "apagado"];
const CACHE_MS = 20000;
const MAX_CUERPO = 256 * 1024;
const TOPE_CREAR_HORA = 40;
const FACTOR_ATAQUE = 0.25;

function normalizar(doc) {
  const d = (doc && typeof doc === "object" && !Array.isArray(doc)) ? doc : {};
  const modo = MODOS.indexOf(d.modo) >= 0 ? d.modo : "normal";
  return {modo: modo, motivo: typeof d.motivo === "string" ?
    d.motivo.slice(0, 200) : "", t: Number(d.t) || 0};
}

function decidir(estado, publico) {
  const e = normalizar(estado);
  if (publico && e.modo === "apagado") {
    return {pasa: false, codigo: 503, motivo: "mantenimiento"};
  }
  return {pasa: true};
}

function limite(max, modo) {
  const m = Number(max) || 1;
  return modo === "ataque" ? Math.max(1, Math.floor(m * FACTOR_ATAQUE)) : m;
}

function cuerpoOk(largo, max) {
  return (Number(largo) || 0) <= (max || MAX_CUERPO);
}

function pideAppCheck(modo, accion) {
  return modo === "ataque" &&
    ["create", "reniec", "agencias"].indexOf(accion) >= 0;
}

function horaDe(ms) {
  const d = new Date(ms);
  const p = (n) => (n < 10 ? "0" : "") + n;
  return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) +
    p(d.getUTCHours());
}

function tope(conteo, max) {
  const n = Number(conteo) || 0;
  return {permitido: n < (max || TOPE_CREAR_HORA), siguiente: n + 1};
}

function cacheado(leer, ahoraFn) {
  let valor = null;
  let hasta = 0;
  let enCurso = null;
  const ahora = ahoraFn || Date.now;
  const fn = async () => {
    if (valor && ahora() < hasta) return valor;
    if (enCurso) return enCurso;
    enCurso = Promise.resolve().then(leer).then((d) => {
      valor = normalizar(d);
      hasta = ahora() + CACHE_MS;
      return valor;
    }, () => valor || normalizar(null)).finally(() => {
      enCurso = null;
    });
    return enCurso;
  };
  fn.ultimo = () => (valor || normalizar(null));
  return fn;
}

module.exports = {MODOS, CACHE_MS, MAX_CUERPO, TOPE_CREAR_HORA, normalizar,
  decidir, limite, cuerpoOk, pideAppCheck, horaDe, tope, cacheado};
