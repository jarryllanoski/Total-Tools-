"use strict";

const registroShalom = require("./registroShalom");

const MAX = 20;
const ID = /^[A-Za-z0-9_-]{1,80}$/;
const SIN_SALIR = ["PUERTA_CERRADA", "APAGADA", "SIN_DATO", "NO_PERMITIDO"];

function _txt(v) {
  return v === null || v === undefined ? "" : String(v).trim();
}

function ids(lista) {
  const out = [];
  (Array.isArray(lista) ? lista : []).forEach((x) => {
    const t = _txt(x);
    if (ID.test(t) && out.indexOf(t) < 0) out.push(t);
  });
  return out;
}

function huella(listos) {
  const t = JSON.stringify((listos || []).map((x) => [x.id, x.item]));
  let h = 0x811c9dc5;
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return "h" + h.toString(16).padStart(8, "0") + "-" + (listos || []).length;
}

function itemDe(c) {
  return {
    destino: c.destino,
    content: c.content,
    cantidad: c.cantidad,
    documento: c.documento,
    phone: c.phone,
    name: c.name,
    firstname: c.firstname,
    lastname: c.lastname,
    clave: c.clave,
    declaracion_jurada: c.declaracion_jurada || "",
  };
}

function cajaGeneral(caja) {
  return registroShalom.tipoElegido({pkgCaja: caja});
}

function preparar(pedidos, cfg, caja) {
  const listos = [];
  const fuera = [];
  const general = cajaGeneral(caja);
  (Array.isArray(pedidos) ? pedidos : []).forEach((p0) => {
    if (!p0 || typeof p0 !== "object" || !ID.test(_txt(p0.id))) return;
    const p = general ? Object.assign({}, p0, {pkgCaja: general}) : p0;
    const nombre = _txt(p.name).slice(0, 60) || "Pedido";
    const faltan = registroShalom.faltantes(p, cfg);
    if (faltan.length) {
      fuera.push({id: p.id, nombre: nombre, motivo: faltan[0]});
      return;
    }
    const c = registroShalom.cuerpo(p, cfg);
    if (!c) {
      fuera.push({id: p.id, nombre: nombre, motivo: "Faltan datos."});
      return;
    }
    listos.push({id: p.id, nombre: nombre, item: itemDe(c),
      agencia: _txt(p.agenciaNombre).slice(0, 80)});
  });
  return {listos: listos, fuera: fuera, huella: huella(listos)};
}

function cuerpoLote(listos, cfg) {
  const c = cfg || {};
  return {
    instanceId: _txt(c.instanceId),
    origen: parseInt(_txt(c.agenciaOrigen && c.agenciaOrigen.agenciaId), 10),
    pedidos: (listos || []).map((x) => x.item),
    enviar: true,
    limpiar_previos: false,
  };
}

function _errores(j) {
  const e = j && typeof j === "object" ? (j.errores || j.errors ||
    (j.data && (j.data.errores || j.data.errors))) : null;
  if (Array.isArray(e)) return e;
  if (e && typeof e === "object") {
    return Object.keys(e).map((k) => ({fila: k, error: e[k]}));
  }
  return [];
}

function _texto(x) {
  if (typeof x === "string") return x;
  if (!x || typeof x !== "object") return "";
  const v = x.error || x.errores || x.mensaje || x.message || x.msg ||
    x.detalle;
  if (Array.isArray(v)) return v.map(_texto).filter(Boolean).join("; ");
  return typeof v === "string" ? v : "";
}

function _indice(x, n) {
  if (!x || typeof x !== "object") return -1;
  const v = x.indice !== undefined ? x.indice : x.index;
  const k = parseInt(v, 10);
  return isFinite(k) && k >= 0 && k < n ? k : -1;
}

function _filaTxt(x) {
  if (!x || typeof x !== "object") return "";
  const f = x.fila !== undefined ? x.fila : x.row;
  return f === undefined || f === null ? "" : "fila " + _txt(f).slice(0, 6);
}

function resultadoLote(r, listos) {
  const n = (listos || []).length;
  if (!r || typeof r !== "object") return {estado: "duda"};
  const errs = _errores(r.json);
  if (errs.length) {
    return {estado: "fallo", errores: errs.slice(0, MAX).map((x) => {
      const i = _indice(x, n);
      const fila = _filaTxt(x);
      return {id: i >= 0 ? listos[i].id : "",
        nombre: i >= 0 ? listos[i].nombre : "",
        detalle: ((fila ? fila + ": " : "") + (_texto(x) || "con error"))
            .slice(0, 200)};
    })};
  }
  if (!r.ok) {
    const http = Number(r.http) || 0;
    if (!http && SIN_SALIR.indexOf(r.motivo) >= 0) {
      return {estado: "fallo", motivo: r.motivo, detalle: _txt(r.detalle)
          .slice(0, 300), errores: []};
    }
    if (http >= 400 && http < 500 && http !== 408) {
      return {estado: "fallo", motivo: r.motivo || "PETICION_INVALIDA",
        detalle: _txt(r.detalle).slice(0, 300), errores: []};
    }
    return {estado: "duda", motivo: r.motivo || "ERROR_SHALOM"};
  }
  const j = r.json && typeof r.json === "object" ? r.json : {};
  if (j.success === false || j.ok === false) {
    return {estado: "duda", motivo: "FORMATO_DESCONOCIDO",
      detalle: _txt(j.message || j.mensaje).slice(0, 200)};
  }
  return {estado: "exito"};
}

function conciliar(listos, pendientes, conocidas) {
  const usadas = (Array.isArray(conocidas) ? conocidas : []).map(_txt)
      .filter(Boolean);
  const out = {};
  (listos || []).forEach((x) => {
    const env = registroShalom.buscarEnPendientes(pendientes, {
      documento: x.item.documento, destino: x.item.destino,
      clave: x.item.clave}, usadas);
    if (!env) return;
    const g = _txt(env.guideNumber || env.service_order_guia_empresarial ||
      env.guia || env.orderNumber);
    if (!g) return;
    out[x.id] = env;
  });
  const dobles = {};
  (listos || []).forEach((x) => {
    const k = x.item.documento + "|" + x.item.destino;
    dobles[k] = (dobles[k] || 0) + 1;
  });
  (listos || []).forEach((x) => {
    if (dobles[x.item.documento + "|" + x.item.destino] > 1) delete out[x.id];
  });
  return out;
}

function marca(loteId, estado, ahora) {
  return {id: _txt(loteId).slice(0, 40), estado: estado, en: ahora};
}

module.exports = {MAX, ids, huella, preparar,
  cajaGeneral, cuerpoLote, resultadoLote,
  conciliar, marca, itemDe};
