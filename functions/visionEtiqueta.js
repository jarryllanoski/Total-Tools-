"use strict";

const MAX_BYTES = 1500000;
const TOPE_DIA = 1000;
const TOPE_MAX = 5000;
const URL_VISION = "https://vision.googleapis.com/v1/images:annotate";
const URL_TOKEN = "http://metadata.google.internal/computeMetadata/v1/" +
  "instance/service-accounts/default/token";
const PARECIDOS = {O: "0", Q: "0", D: "0", I: "1", L: "1", S: "5", Z: "2",
  B: "8", G: "6"};

function validarImagen(b64) {
  const s = String(b64 || "").replace(/^data:image\/[a-z]+;base64,/, "");
  if (!s || !/^[A-Za-z0-9+/=]+$/.test(s)) {
    return {ok: false, motivo: "SIN_DATO"};
  }
  const buf = Buffer.from(s, "base64");
  if (!buf.length || buf.length > MAX_BYTES) {
    return {ok: false, motivo: "IMAGEN_GRANDE"};
  }
  const jpg = buf[0] === 0xff && buf[1] === 0xd8;
  const png = buf[0] === 0x89 && buf[1] === 0x50;
  const webp = buf.slice(8, 12).toString("ascii") === "WEBP";
  if (!jpg && !png && !webp) return {ok: false, motivo: "SIN_DATO"};
  return {ok: true, b64: s};
}

function limpiarCodigos(lista) {
  return (Array.isArray(lista) ? lista : []).map((c) =>
    String(c || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 30))
      .filter((c) => c.length >= 3).slice(0, 80);
}

function _forma(t) {
  return String(t || "").toUpperCase().replace(/[^A-Z0-9]/g, "")
      .replace(/[OQDILSZBG]/g, (c) => PARECIDOS[c]);
}

function _distancia(a, b) {
  const m = a.length;
  const n = b.length;
  const d = [];
  for (let i = 0; i <= m; i++) d.push([i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1,
          d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
  }
  return d[m][n];
}

function coincidir(texto, codigos) {
  const palabras = String(texto || "").toUpperCase()
      .split(/[^A-Z0-9-]+/).filter((w) => w.length >= 4);
  let mejor = null;
  limpiarCodigos(codigos).forEach((c) => {
    const fc = _forma(c);
    palabras.forEach((w) => {
      const fw = _forma(w);
      const dist = fw === fc ? 0 : _distancia(fw, fc);
      const tope = fc.length >= 8 ? 2 : 1;
      if (dist <= tope && (!mejor || dist < mejor.dist)) {
        mejor = {codigo: c, leido: w, dist: dist};
      }
    });
  });
  return mejor;
}

function eans(texto) {
  const out = [];
  const t = String(texto || "").replace(/(\d)[ \t]+(?=\d)/g, "$1");
  (t.match(/\b\d{13}\b|\b\d{8}\b/g) || []).forEach((x) => {
    if (out.indexOf(x) < 0) out.push(x);
  });
  return out.slice(0, 5);
}

function cuerpo(b64, documento) {
  return {requests: [{image: {content: b64},
    features: [{type: documento ? "DOCUMENT_TEXT_DETECTION" : "TEXT_DETECTION",
      maxResults: 1}],
    imageContext: {languageHints: ["en", "es"]}}]};
}

function textoDe(json) {
  const r = json && Array.isArray(json.responses) ? json.responses[0] : null;
  if (!r) return "";
  if (r.fullTextAnnotation && r.fullTextAnnotation.text) {
    return String(r.fullTextAnnotation.text).slice(0, 4000);
  }
  const a = Array.isArray(r.textAnnotations) ? r.textAnnotations[0] : null;
  return a ? String(a.description || "").slice(0, 4000) : "";
}

function topeDe(seg) {
  const t = Math.floor(Number(seg && seg.visionTope) || 0);
  return t >= 100 && t <= TOPE_MAX ? t : TOPE_DIA;
}

function cuota(reg, hoy, tope) {
  const r = reg && typeof reg === "object" ? reg : {};
  const n = r.dia === hoy ? (Number(r.n) || 0) : 0;
  const max = tope || TOPE_DIA;
  return {permitido: n < max, siguiente: {dia: hoy, n: n + 1}, usadas: n,
    tope: max};
}

async function leer(b64, deps, documento) {
  const tk = await deps.fetch(URL_TOKEN,
      {headers: {"Metadata-Flavor": "Google"}});
  if (!tk.ok) return {ok: false, motivo: "SIN_PERMISO_NUBE"};
  const tok = (await tk.json()).access_token;
  const r = await deps.fetch(URL_VISION, {method: "POST",
    headers: {"Authorization": "Bearer " + tok,
      "Content-Type": "application/json"},
    body: JSON.stringify(cuerpo(b64, documento))});
  if (r.status === 403) return {ok: false, motivo: "VISION_APAGADA"};
  if (!r.ok) return {ok: false, motivo: "ERROR_VISION"};
  return {ok: true, texto: textoDe(await r.json())};
}

module.exports = {MAX_BYTES, TOPE_DIA, TOPE_MAX, topeDe,
  validarImagen, limpiarCodigos, coincidir,
  eans, cuerpo, textoDe, cuota, leer};
