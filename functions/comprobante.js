"use strict";

const crypto = require("crypto");

const PARSER_VERSION = 5;
const ComprobanteTexto = require("./comprobanteTexto");

const hashUrl = (u) =>
  crypto.createHash("sha256").update(String(u)).digest("hex");

const buscarLink = (links) => {
  const arr = Array.isArray(links) ? links : [];
  for (let i = 0; i < arr.length; i++) {
    const u = (arr[i] && arr[i].u) || "";
    if (/apisale\.institucional\.pe/i.test(u)) return u;
  }
  return "";
};

const HOST_PERMITIDO = "apisale.institucional.pe";
const RUTA_PDF_RE =
  /^\/(sale|proforma)\/view\/logistico\/pdf\/[^/]+\/(ticket|A4)\/?$/i;
const MAX_BYTES = 8 * 1024 * 1024;
const TIMEOUT_MS = 20000;

const validarUrl = (url) => {
  let u;
  try {
    u = new URL(String(url || ""));
  } catch (e) {
    return {ok: false, motivo: "URL invalida"};
  }
  if (u.protocol !== "https:") return {ok: false, motivo: "Debe ser HTTPS"};
  if (u.hostname !== HOST_PERMITIDO) {
    return {ok: false, motivo: "Dominio no permitido: " + u.hostname};
  }
  if (!RUTA_PDF_RE.test(u.pathname)) {
    return {ok: false, motivo: "Ruta no corresponde a un PDF ticket/A4"};
  }
  return {ok: true, url: u.href};
};

const descargarPdf = async (url) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const resp = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {"User-Agent": "TotalTools/1.0 (comprobante)"},
    });
    if (!resp.ok) throw new Error("HTTP " + resp.status + " al descargar");
    const tipo = (resp.headers.get("content-type") || "").toLowerCase();
    const okTipo = !tipo || tipo.indexOf("pdf") >= 0 ||
      tipo.indexOf("octet-stream") >= 0;
    if (!okTipo) throw new Error("El contenido no es un PDF (" + tipo + ")");
    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.length > MAX_BYTES) throw new Error("PDF demasiado grande");
    if (buf.slice(0, 4).toString("latin1") !== "%PDF") {
      throw new Error("El archivo no tiene firma de PDF");
    }
    return buf;
  } finally {
    clearTimeout(timer);
  }
};

const extraerTexto = async (buf) => {
  const pdfParse = require("pdf-parse");
  const data = await pdfParse(buf);
  return (data && data.text) || "";
};

const parseComprobante = (raw) => ComprobanteTexto.parsear(raw);

const procesarUrl = async (url) => {
  const v = validarUrl(url);
  if (!v.ok) return {ok: false, motivo: v.motivo};
  const buf = await descargarPdf(v.url);
  const textoCrudo = await extraerTexto(buf);
  const productos = parseComprobante(textoCrudo);
  return {ok: true, textoCrudo: textoCrudo, productos: productos};
};

module.exports = {
  validarUrl,
  descargarPdf,
  extraerTexto,
  parseComprobante,
  procesarUrl,
  hashUrl,
  buscarLink,
  montos: ComprobanteTexto.montos,
  PARSER_VERSION,
};
