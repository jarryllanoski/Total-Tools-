"use strict";

const ID_PEDIDO = /^[A-Za-z0-9_-]{1,80}$/;
const registroShalom = require("./registroShalom");

const TIPOS = {
  ticket: {campo: "docGuia", archivo: "guia", nombreArchivo: "ticket-shalom",
    nombre: "ticket", deLaGuia: false, trasDejar: true},
  rotulo: {campo: "docRotulo", archivo: "rotulo",
    nombreArchivo: "rotulo-shalom", nombre: "rótulo", deLaGuia: true,
    trasDejar: false},
  comprobante: {campo: "docComprobanteShalom", archivo: "comprobante-shalom",
    nombreArchivo: "comprobante-shalom", nombre: "comprobante",
    deLaGuia: true, trasDejar: true},
};

async function jalar(datos, deps) {
  const d = datos || {};
  const pid = String(d.pedidoId || "").trim();
  if (!ID_PEDIDO.test(pid)) {
    return {ok: false, motivo: "SIN_DATO", detalle: "pedido no válido"};
  }
  const pedido = await deps.leerPedido(pid);
  if (!pedido) {
    return {ok: false, motivo: "NO_ENCONTRADO", detalle: "el pedido no existe"};
  }
  if (!/SHALOM/i.test(String(pedido.courier || ""))) {
    return {ok: false, motivo: "SIN_DATO",
      detalle: "el ticket de Shalom es solo para pedidos de Shalom"};
  }
  const tipo = TIPOS[d.tipo] ? d.tipo : "ticket";
  const def = TIPOS[tipo];
  const guiaPedido = String(pedido.trackingOrderNumber || pedido.shalomGuia ||
      "").trim();
  const guia = String(d.orderNumber || "").trim();
  if (def.deLaGuia && guia !== guiaPedido) {
    return {ok: false, motivo: "SIN_DATO",
      detalle: "el " + def.nombre + " es de la guía guardada en el pedido"};
  }
  if (def.trasDejar && guia === guiaPedido) {
    const sit = registroShalom.situacion(pedido,
        deps.ahora ? deps.ahora() : Date.now());
    if (sit.tipo === "porDejar" || sit.tipo === "vencida") {
      return {ok: false, motivo: sit.tipo === "porDejar" ? "POR_DEJAR" :
        "VENCIDA"};
    }
  }
  const instanceId = String((deps.instancia && await deps.instancia()) || "")
      .trim();
  if (!instanceId) {
    return {ok: false, motivo: "SIN_INSTANCIA",
      detalle: "Conecta tu cuenta de Shalom Pro en Config"};
  }
  let r = await deps.descargar({orderNumber: guia, instanceId: instanceId},
      tipo);
  if (r && !r.ok && r.motivo === "NO_ENCONTRADO" && deps.rastrear) {
    const codigo = String(d.orderCode || (guia === guiaPedido ?
      (pedido.trackingOrderCode || pedido.shalomCodigo) : "") || "").trim();
    const ids = await deps.rastrear(guia, codigo);
    let r2 = null;
    if (ids && ids.oseId) {
      r2 = await deps.descargar({oseId: ids.oseId, instanceId: instanceId},
          tipo);
    }
    if ((!r2 || !r2.ok) && tipo === "comprobante" && ids && ids.serie &&
        ids.numero) {
      r2 = await deps.descargar({serie: ids.serie, numero: ids.numero,
        instanceId: instanceId}, tipo);
    }
    if (r2 && (r2.ok || r2.motivo !== "NO_ENCONTRADO")) r = r2;
  }
  if (def.trasDejar && r && !r.ok && r.motivo === "NO_ENCONTRADO" &&
      deps.esPendiente && await deps.esPendiente(guia) === true) {
    return {ok: false, motivo: "POR_DEJAR"};
  }
  if (!r || !r.ok) {
    return {ok: false, motivo: (r && r.motivo) || "ERROR_SHALOM",
      detalle: (r && r.detalle) || ""};
  }
  const ext = {"application/pdf": "pdf", "image/jpeg": "jpg",
    "image/webp": "webp", "image/gif": "gif"}[r.tipo] || "png";
  const ruta = "shipments/" + pid + "/" + def.archivo + "." + ext;
  const url = await deps.subir(ruta, r.bytes, r.tipo);
  const doc = {d: url, n: def.nombreArchivo + "." + ext, t: r.tipo,
    storage: true, path: ruta, origen: "shalom"};
  doc.guia = def.deLaGuia ? guiaPedido : guia;
  const campos = {};
  campos[def.campo] = doc;
  await deps.guardar(campos);
  return {ok: true, doc: doc, tipo: tipo};
}

module.exports = {ID_PEDIDO, TIPOS, jalar};
