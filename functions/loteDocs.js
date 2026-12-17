"use strict";

const MAX = 10;
const GUIA = /^(?:[0-9]{8}|1[0-9]{8})$/;
const ID = /^[A-Za-z0-9_-]{1,80}$/;

function _txt(v) {
  return v === null || v === undefined ? "" : String(v).trim();
}

const TIPOS = ["rotulo", "ticket", "comprobante"];
const MAX_DE = {comprobante: 5};

function tipoDe(t) {
  return TIPOS.indexOf(t) >= 0 ? t : "rotulo";
}

function maxDe(tipo) {
  return MAX_DE[tipo] || MAX;
}

function ids(lista) {
  const out = [];
  (Array.isArray(lista) ? lista : []).forEach((x) => {
    const t = _txt(x);
    if (ID.test(t) && out.indexOf(t) < 0) out.push(t);
  });
  return out;
}

function preparar(pedidos) {
  const guias = [];
  const sinGuia = [];
  const noShalom = [];
  (Array.isArray(pedidos) ? pedidos : []).forEach((p) => {
    if (!p || typeof p !== "object") return;
    const nombre = _txt(p.name).slice(0, 60) || "Pedido";
    if (!/SHALOM/i.test(_txt(p.courier))) {
      noShalom.push(nombre);
      return;
    }
    const g = _txt(p.trackingOrderNumber || p.shalomGuia);
    if (!GUIA.test(g)) {
      sinGuia.push(nombre);
      return;
    }
    if (guias.indexOf(g) < 0) guias.push(g);
  });
  return {guias, sinGuia, noShalom};
}

function rutaPdf(tipo, ahora, azar) {
  const d = new Date(ahora);
  const dia = isFinite(d.getTime()) ? d.toISOString().slice(0, 10) :
    "sin-fecha";
  const t = {ticket: "tickets", comprobante: "comprobantes"}[tipo] ||
    "rotulos";
  return "lotes/" + dia + "/" + t + "-" + _txt(azar).replace(/[^A-Za-z0-9-]/g,
      "").slice(0, 40) + ".pdf";
}

module.exports = {MAX, TIPOS, tipoDe, maxDe, ids, preparar, rutaPdf};
