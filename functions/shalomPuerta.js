"use strict";

const shalomEstado = require("./shalomEstado");
const avisosEstado = require("./avisosEstado");
const registroShalom = require("./registroShalom");

const BASE = "https://shalomapi.webnova.pe";
const TIEMPO_MAX_MS = 20000;
const ESPERA_DOC_MS = 60000;
const ESPERA_LOTE_MS = 100000;
const AGENTE = "TotalToolsPanel/1.0 (+https://total-tools-24ce8.web.app)";

function cabeceras(clave) {
  const c = {"User-Agent": AGENTE,
    "Accept": "application/json, application/pdf"};
  if (clave) c["x-api-key"] = clave;
  return c;
}

function paginaDeBloqueo(texto) {
  const t = String(texto || "");
  if (!/^\s*(<!doctype html|<html)/i.test(t)) return null;
  const titulo = (/<title[^>]*>([^<]{0,120})<\/title>/i.exec(t) || [])[1] ||
    "";
  const codigo = (/\bError\s*(?:code\s*)?(\d{3,4})\b/i.exec(t) || [])[1] || "";
  const rayoM = /Ray ID:?\s*(?:<[^>]+>\s*)*([0-9a-f]{12,20})/i.exec(t);
  const rayo = (rayoM || [])[1] || "";
  const cf = /cloudflare|cf-ray|cf-error|__cf_/i.test(t) ||
    /no-js ie6 oldie/.test(t);
  return {cloudflare: cf, titulo: titulo.replace(/\s+/g, " ").trim(),
    codigo: codigo, rayo: rayo};
}

function detalleBloqueo(b) {
  return sanear((b.cloudflare ? "Cloudflare bloqueó la petición" :
    "El servidor de la API respondió con una página web") +
    (b.codigo ? " (error " + b.codigo + ")" : "") +
    (b.titulo ? ": " + b.titulo : "") +
    (b.rayo ? " · Ray ID " + b.rayo : ""));
}
const PROF_MAX = 8;

const PERMITIDAS = {
  validate: {metodo: "GET", ruta: "/validate"},
  track: {metodo: "POST", ruta: "/track",
    renombrar: {orderNumber: "numero", orderCode: "codigo"},
    cuerpoCampos: ["numero", "codigo"]},
  trackLote: {metodo: "POST", ruta: "/track/batch", soloServidor: true,
    espera: ESPERA_LOTE_MS, cuerpoCampos: ["envios"]},
  instanceList: {metodo: "GET", ruta: "/instance/list", soloServidor: true},
  instanceMe: {metodo: "GET", ruta: "/instance/me", soloServidor: true,
    consulta: {instanceId: /^[A-Za-z0-9-]{1,64}$/}},
  agencies: {metodo: "GET", ruta: "/agencies",
    consulta: {q: /^[A-Za-zÁÉÍÓÚÑáéíóúñ0-9 .-]{1,60}$/}},
  dni: {metodo: "POST", ruta: "/account/person/search",
    renombrar: {dni: "documento"}, fijos: {tipo_documento: "DNI"},
    cuerpoForma: {documento: /^[0-9]{8}$/},
    cuerpoCampos: ["documento", "tipo_documento"]},
  instanceLogin: {metodo: "POST", ruta: "/instance/login", espera: 60000,
    soloServidor: true,
    cuerpoCampos: ["instanceId", "username", "password"]},
  instanceCrear: {metodo: "POST", ruta: "/instance/create",
    soloServidor: true, cuerpoCampos: ["name"]},
  register: {metodo: "POST", ruta: "/account/register", soloServidor: true,
    espera: 60000,
    cuerpoCampos: ["instanceId", "origen", "destino", "documento", "name",
      "firstname", "lastname", "phone", "content", "cantidad", "clave",
      "declaracion_jurada"]},
  pendientes: {metodo: "POST", ruta: "/account/pending-shipments",
    soloServidor: true, fijos: {todas: true, completo: true},
    cuerpoForma: {instanceId: /^[A-Za-z0-9-]{1,64}$/},
    cuerpoCampos: ["instanceId", "todas", "completo"]},
  borrarPendiente: {metodo: "DELETE", ruta: "/account/pending-shipments",
    soloServidor: true,
    cuerpoForma: {instanceId: /^[A-Za-z0-9-]{1,64}$/},
    cuerpoCampos: ["instanceId", "guias", "simular"]},
  suscribir: {metodo: "POST", ruta: "/tracking/subscriptions",
    soloServidor: true, cuerpoCampos: ["orderNumber", "orderCode"]},
  avisosConfigurar: {metodo: "PUT", ruta: "/webhooks", soloServidor: true,
    cuerpoCampos: ["url", "rotateSecret"]},
  trackingList: {metodo: "GET", ruta: "/account/tracking-list",
    soloServidor: true,
    consulta: {instanceId: /^[A-Za-z0-9-]{1,64}$/, page: /^[0-9]{1,3}$/,
      per_page: /^[0-9]{1,3}$/}},
  quote: {metodo: "POST", ruta: "/account/quote", soloServidor: true,
    cuerpoForma: {instanceId: /^[A-Za-z0-9-]{8,64}$/,
      origen: /^[1-9][0-9]{0,5}$/, destino: /^[1-9][0-9]{0,5}$/},
    cuerpoCampos: ["instanceId", "origen", "destino"]},
  pickupCode: {metodo: "POST", ruta: "/shipments/pickup-code",
    soloServidor: true, espera: 60000,
    cuerpoForma: {instanceId: /^[A-Za-z0-9-]{8,64}$/,
      guia: /^(?:[0-9]{8}|1[0-9]{8})$/, clave: /^[0-9]{4}$/},
    cuerpoCampos: ["instanceId", "guia", "codigo", "clave"]},
  avisosVer: {metodo: "GET", ruta: "/webhooks", soloServidor: true},
  avisosEntregas: {metodo: "GET", ruta: "/webhooks/deliveries",
    soloServidor: true,
    consulta: {page: /^[0-9]{1,3}$/, per_page: /^[0-9]{1,2}$/,
      status: /^(SUCCESS|FAILED|PENDING|CANCELLED)$/}},
  desuscribir: {metodo: "DELETE", ruta: "/tracking/subscriptions",
    soloServidor: true, cuerpoCampos: [],
    consulta: {orderNumber: /^[0-9]{8,12}$/, orderCode: /^[A-Za-z0-9]{4,8}$/}},
  detalle: {metodo: "POST", ruta: "/track/detail",
    renombrar: {orderNumber: "numero", orderCode: "codigo"},
    cuerpoForma: {numero: /^(?:[0-9]{8}|1[0-9]{8})$/,
      codigo: /^[A-Za-z0-9]{4,8}$/},
    cuerpoCampos: ["numero", "codigo"]},
  agenciasCerca: {metodo: "GET", ruta: "/agencies/search", soloServidor: true,
    consulta: {near: /^-?[0-9]{1,2}\.[0-9]{1,4},-?[0-9]{2}\.[0-9]{1,4}$/,
      per_page: /^[0-9]{1,2}$/}},
  registerBulk: {metodo: "POST", ruta: "/account/register-bulk",
    soloServidor: true, espera: ESPERA_LOTE_MS,
    cuerpoForma: {instanceId: /^[A-Za-z0-9-]{8,64}$/,
      origen: /^[1-9][0-9]{0,5}$/},
    cuerpoCampos: ["instanceId", "origen", "pedidos", "enviar",
      "limpiar_previos"]},
  declaraciones: {metodo: "GET", ruta: "/pedidos/masivo/declaraciones-juradas",
    soloServidor: true, consulta: {instanceId: /^[A-Za-z0-9-]{8,64}$/}},
  historial: {metodo: "POST", ruta: "/account/history", soloServidor: true,
    cuerpoForma: {instanceId: /^[A-Za-z0-9-]{8,64}$/,
      page: /^[1-9][0-9]{0,2}$/},
    cuerpoCampos: ["instanceId", "page"]},
};

const ORQUESTADAS = {registrarEnvio: true, recuperarEnvio: true,
  conectarShalom: true, estadoShalom: true, jalarTicket: true,
  activarAvisos: true, medirApi: true, imprimirLote: true, cotizar: true,
  cambiarRecojo: true, revisarAvisos: true, historialShalom: true,
  registrarLote: true, liberarLote: true, declaracionesShalom: true,
  opinionVisible: true, leerEtiqueta: true};

function esperaDe(op) {
  const def = PERMITIDAS[op];
  return (def && def.espera) || TIEMPO_MAX_MS;
}

function textoDeError(json, texto) {
  const j = (json && typeof json === "object") ? json : null;
  if (j && Array.isArray(j.detail)) {
    const partes = j.detail.slice(0, 5).map((d) => {
      const loc = Array.isArray(d && d.loc) ? d.loc.filter((x) =>
        x !== "body" && x !== "query").join(".") : "";
      const msg = d && typeof d.msg === "string" ? d.msg : "";
      return (loc ? loc + ": " : "") + msg;
    }).filter(Boolean);
    if (partes.length) return partes.join("; ");
  }
  if (j) {
    const m = j.message || j.error || (typeof j.detail === "string" ?
      j.detail : "");
    if (m) return String(m);
  }
  return texto;
}

function sanear(texto) {
  return String(texto === null || texto === undefined ? "" : texto)
      .replace(/sk_[A-Za-z0-9_-]{6,}/g, "sk_***")
      .slice(0, 300);
}

function motivoDeHttp(status, texto) {
  if (/buscar[\s\S]*returned status 40[34]/i.test(String(texto || ""))) {
    return "SHALOM_SIN_RESPUESTA";
  }
  if ((status === 403 || status === 404) &&
      /instanc/i.test(String(texto || ""))) {
    return "SIN_INSTANCIA_VALIDA";
  }
  if (status === 401 || status === 403) return "BLOQUEADO";
  if (status === 429) return "LIMITE";
  if (status === 404) return "NO_ENCONTRADO";
  if (status === 400 || status === 422) return "PETICION_INVALIDA";
  return "ERROR_SHALOM";
}

const _SOLO_NUMEROS = /^[0-9][0-9\-/: .TZ+]*$/;

function _formaTexto(s) {
  if (s.length <= 40 && _SOLO_NUMEROS.test(s)) {
    return "string(" + s.replace(/[0-9]/g, "#") + ")";
  }
  return "string";
}

function forma(v, prof) {
  prof = prof || 0;
  if (v === null) return "null";
  if (Array.isArray(v)) {
    if (prof >= PROF_MAX) return "array";
    return "array[" + v.length + "] de " +
      (v.length ? JSON.stringify(forma(v[0], prof + 1)) : "?");
  }
  const t = typeof v;
  if (t === "string") return _formaTexto(v);
  if (t !== "object") return t;
  if (prof >= PROF_MAX) return "objeto";
  const o = {};
  Object.keys(v).slice(0, 40).forEach((k) => {
    o[k] = forma(v[k], prof + 1);
  });
  return o;
}

function _hoja(j, nombres, sirve) {
  const vale = sirve || (() => true);
  const lugares = [j, j && j.data, j && j.key, j && j.apiKey, j && j.plan,
    j && j.data && j.data.plan, j && j.usage, j && j.data && j.data.usage];
  for (let a = 0; a < lugares.length; a++) {
    const o = lugares[a];
    if (!o || typeof o !== "object" || Array.isArray(o)) continue;
    for (let b = 0; b < nombres.length; b++) {
      if (Object.prototype.hasOwnProperty.call(o, nombres[b]) &&
          vale(o[nombres[b]])) {
        return {hay: true, v: o[nombres[b]]};
      }
    }
  }
  return {hay: false, v: undefined};
}

function traducirValidate(j) {
  if (!j || typeof j !== "object" || Array.isArray(j)) {
    return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  }
  const esBool = (x) => typeof x === "boolean";
  const esNum = (x) => x === null || (typeof x === "number" && isFinite(x));
  const v = _hoja(j, ["valid", "valida", "isValid", "active", "activa",
    "success"], esBool);
  if (!v.hay) return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  if (!v.v) return {ok: false, motivo: "BLOQUEADO"};
  const num = (x) => (typeof x === "number" && isFinite(x) ? x : null);
  const lim = _hoja(j, ["limit", "monthly_limit", "monthlyLimit", "limite"],
      esNum);
  const uso = _hoja(j, ["currentUsage", "usage", "used", "requests",
    "usado"], esNum);
  const res = _hoja(j, ["remaining", "restante", "left"], esNum);
  const msj = _hoja(j, ["message", "mensaje"],
      (x) => typeof x === "string");
  const limite = num(lim.v);
  const usado = num(uso.v);
  let restante = num(res.v);
  if (restante === null && limite !== null && usado !== null) {
    restante = Math.max(0, limite - usado);
  }
  return {
    ok: true,
    valida: true,
    limite: limite,
    usado: usado,
    restante: restante,
    ilimitado: lim.hay && lim.v === null,
    mensaje: typeof msj.v === "string" ? msj.v : null,
  };
}

function filtrarCuerpo(def, cuerpo) {
  if (!def.cuerpoCampos) return cuerpo || {};
  const crudo = (cuerpo && typeof cuerpo === "object") ? cuerpo : {};
  const dentro = Object.assign({}, crudo);
  Object.keys(def.fijos || {}).forEach((k) => {
    dentro[k] = def.fijos[k];
  });
  Object.keys(def.renombrar || {}).forEach((viejo) => {
    if (Object.prototype.hasOwnProperty.call(crudo, viejo) &&
        !Object.prototype.hasOwnProperty.call(crudo, def.renombrar[viejo])) {
      dentro[def.renombrar[viejo]] = crudo[viejo];
    }
  });
  const out = {};
  def.cuerpoCampos.forEach((k) => {
    if (Object.prototype.hasOwnProperty.call(dentro, k)) out[k] = dentro[k];
  });
  return out;
}

async function llamar(op, clave, cuerpo) {
  const def = PERMITIDAS[op];
  if (!def) return {ok: false, motivo: "NO_PERMITIDO"};
  if (!clave) {
    return {ok: false, motivo: "BLOQUEADO", detalle: "sin clave"};
  }

  let ruta = def.ruta;
  if (def.consulta) {
    const qs = [];
    const ks = Object.keys(def.consulta);
    for (let i = 0; i < ks.length; i++) {
      const k = ks[i];
      if (!cuerpo || cuerpo[k] === undefined || cuerpo[k] === null ||
          cuerpo[k] === "") continue;
      const dato = String(cuerpo[k]).trim();
      if (!def.consulta[k].test(dato)) {
        return {ok: false, motivo: "SIN_DATO",
          detalle: sanear("el parametro '" + k + "' no tiene la forma pedida")};
      }
      qs.push(encodeURIComponent(k) + "=" + encodeURIComponent(dato));
    }
    if (qs.length) ruta += "?" + qs.join("&");
  }
  if (ruta.indexOf("{") >= 0 || ruta.indexOf("}") >= 0) {
    return {ok: false, motivo: "SIN_DATO", detalle: "ruta incompleta"};
  }
  if (def.cuerpoForma) {
    const listo = filtrarCuerpo(def, cuerpo);
    const ks = Object.keys(def.cuerpoForma);
    for (let i = 0; i < ks.length; i++) {
      const v = listo[ks[i]];
      if (v === undefined || v === null ||
          !def.cuerpoForma[ks[i]].test(String(v).trim())) {
        return {ok: false, motivo: "SIN_DATO",
          detalle: sanear("el dato '" + ks[i] + "' no tiene la forma pedida")};
      }
    }
  }

  let r;
  try {
    const opciones = {
      method: def.metodo,
      headers: cabeceras(clave),
      signal: AbortSignal.timeout(esperaDe(op)),
    };
    if (def.metodo !== "GET") {
      opciones.headers["Content-Type"] = "application/json";
      opciones.body = JSON.stringify(filtrarCuerpo(def, cuerpo));
    }
    r = await fetch(BASE + ruta, opciones);
  } catch (e) {
    const corte = e && (e.name === "TimeoutError" || e.name === "AbortError");
    return {
      ok: false,
      motivo: corte ? "ERROR_SHALOM" : "SIN_RED",
      detalle: sanear(e && e.message),
    };
  }

  let texto = "";
  try {
    texto = await r.text();
  } catch (e) {
    texto = "";
  }
  let json = null;
  try {
    json = JSON.parse(texto);
  } catch (e) {
    json = null;
  }

  const bloqueo = (!r.ok && json === null) ? paginaDeBloqueo(texto) : null;
  if (bloqueo) {
    return {ok: false, motivo: "CORTAFUEGOS", http: r.status,
      detalle: detalleBloqueo(bloqueo)};
  }
  if (!r.ok) {
    const txt = textoDeError(json, texto);
    return {
      ok: false,
      motivo: motivoDeHttp(r.status, txt),
      http: r.status,
      detalle: sanear(txt),
    };
  }
  if (json === null) {
    return {ok: false, motivo: "FORMATO_DESCONOCIDO", detalle: sanear(texto)};
  }
  return {ok: true, json: json};
}

const PASOS = [
  {clave: "origen", texto: "En origen", pasos: 0},
  {clave: "transito", texto: "En tránsito", pasos: 1},
  {clave: "destino", texto: "En destino", pasos: 2},
  {clave: "reparto", texto: "En reparto", pasos: 2},
  {clave: "entregado", texto: "Entregado", pasos: 3},
];

const ALIAS_ETAPA = {
  origen: "origen", en_origen: "origen", origin: "origen",
  transito: "transito", en_transito: "transito", transit: "transito",
  in_transit: "transito", camino: "transito", en_camino: "transito",
  ruta: "transito", en_ruta: "transito",
  destino: "destino", en_destino: "destino", destination: "destino",
  at_destination: "destino",
  reparto: "reparto", en_reparto: "reparto", out_for_delivery: "reparto",
  delivery: "reparto",
  entregado: "entregado", delivered: "entregado", entrega: "entregado",
  registrado: "registrado", registro: "registrado", registered: "registrado",
  demora: "demora", retraso: "demora", delayed: "demora",
};

function _claveEtapa(k) {
  const n = String(k || "").toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z]+/g, "_")
      .replace(/^_+|_+$/g, "");
  return ALIAS_ETAPA[n] || "";
}

function _fechaDe(rama) {
  if (typeof rama === "string") {
    return rama.trim() && isFinite(Date.parse(rama)) ? rama.trim() : null;
  }
  if (!rama || typeof rama !== "object" || Array.isArray(rama)) return null;
  const f = _primero(rama, ["fecha", "date", "at", "fecha_hora"]);
  return (typeof f === "string" && f.trim()) ? f.trim() : null;
}

function _etapasDe(o) {
  const e = _primero(o, ["etapas", "stages", "statuses"]);
  const out = {};
  const poner = (k, rama) => {
    const c = _claveEtapa(k);
    const f = _fechaDe(rama);
    if (c && f && !out[c]) out[c] = {fecha: f, rama: rama};
  };
  if (Array.isArray(e)) {
    e.forEach((x) => {
      if (x && typeof x === "object") {
        poner(_primero(x, ["etapa", "nombre", "name", "clave", "estado"]), x);
      }
    });
  } else if (e && typeof e === "object") {
    const fuente = (e.data && typeof e.data === "object" &&
      !Array.isArray(e.data)) ? e.data : e;
    Object.keys(fuente).forEach((k) => poner(k, fuente[k]));
  }
  return out;
}

function _nucleoTrack(j) {
  const d = j && j.data;
  const cands = [j, d, j && j.tracking, d && d.tracking, j && j.result,
    j && j.resultado];
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (c && typeof c === "object" && !Array.isArray(c) &&
        (typeof c.estado === "string" || c.etapas || c.stages)) {
      return c;
    }
  }
  return null;
}

function _recibioDe(n, etapas) {
  const ent = etapas.entregado && etapas.entregado.rama;
  const orden = (n.orden && typeof n.orden === "object") ? n.orden : {};
  const cands = [ent && ent.cliente, ent && ent.recibio, orden.recibio,
    orden.destinatario, orden.cliente_destino];
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (c && typeof c === "object" && !Array.isArray(c)) {
      const nombre = _primero(c, ["nombre", "name", "nombres"]);
      const doc = _primero(c, ["documento", "dni", "document_number"]);
      if (typeof nombre === "string" || typeof doc === "string") {
        return {nombre: typeof nombre === "string" ? nombre : null,
          documento: typeof doc === "string" ? doc : null};
      }
    }
  }
  return null;
}

function traducirTrack(j) {
  const raro = {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  if (!j || typeof j !== "object" || Array.isArray(j)) return raro;
  const msj = sanear(_primero(j, ["message", "mensaje", "error", "detail"]));
  if (j.success === false || j.found === false || j.encontrado === false) {
    return {ok: false, motivo: "NO_ENCONTRADO", detalle: msj};
  }
  const n = _nucleoTrack(j);
  if (!n) {
    return /no (se )?encontr|not found|no existe|sin resultado/i.test(msj) ?
      {ok: false, motivo: "NO_ENCONTRADO", detalle: msj} : raro;
  }

  const etapas = _etapasDe(n);
  const arbol = {};
  let alcanzado = null;
  PASOS.forEach((p) => {
    if (etapas[p.clave]) {
      arbol[p.clave] = etapas[p.clave].fecha;
      alcanzado = p;
    }
  });
  const textoEstado = typeof n.estado === "string" ? n.estado.trim() : "";
  const ultima = _fechaDe(_primero(n, ["ultima_fecha", "ultimaFecha",
    "last_update", "statusAt"]));
  const r = shalomEstado.rango(textoEstado);
  if (r !== null && r > 0) {
    const porTexto = PASOS.find((p) => p.pasos === r &&
      (r !== 2 || (p.clave === "reparto") === shalomEstado.fase(textoEstado)
          .reparto));
    if (porTexto && (!alcanzado || porTexto.pasos > alcanzado.pasos)) {
      alcanzado = porTexto;
      if (!arbol[porTexto.clave] && ultima) arbol[porTexto.clave] = ultima;
    }
  }
  if (n.entregado === true && (!alcanzado || alcanzado.pasos < 3)) {
    alcanzado = PASOS[4];
    if (!arbol.entregado && ultima) arbol.entregado = ultima;
  }
  if (!alcanzado && r === 0 && /ORIGEN/i.test(textoEstado.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, ""))) {
    alcanzado = PASOS[0];
    if (!arbol.origen && ultima) arbol.origen = ultima;
  }
  const reg = etapas.registrado ? etapas.registrado.fecha :
    (/REGISTR/i.test(textoEstado) ? ultima : null);
  if (!alcanzado) {
    if (reg || /REGISTR/i.test(textoEstado)) {
      return {ok: false, motivo: "SOLO_REGISTRADO",
        registrado: {fecha: reg || null}};
    }
    return {ok: false, motivo: "SIN_DATO", detalle: sanear(textoEstado)};
  }
  const demoraF = etapas.demora ? etapas.demora.fecha : null;
  const hayDemora = !!demoraF || n.delayed === true || n.demora === true ||
    shalomEstado.esDemora(textoEstado);

  return {
    ok: true,
    estado: alcanzado.texto,
    pasos: alcanzado.pasos,
    fecha: arbol[alcanzado.clave] || ultima || null,
    demora: hayDemora ? {fecha: demoraF || ultima || null} : null,
    registrado: reg ? {fecha: reg} : null,
    recibio: alcanzado.clave === "entregado" ? _recibioDe(n, etapas) : null,
    arbol: arbol,
  };
}

const LOTE_MAX = 20;

function prepararLote(items) {
  const unicos = [];
  const visto = {};
  (Array.isArray(items) ? items : []).forEach((x) => {
    const numero = String((x && (x.numero || x.orderNumber)) || "")
        .replace(/\D/g, "");
    const codigo = String((x && (x.codigo || x.orderCode)) || "").trim()
        .toUpperCase();
    if (!/^[0-9]{8,12}$/.test(numero) || !/^[A-Z0-9]{3,8}$/.test(codigo)) {
      return;
    }
    const k = numero + "|" + codigo;
    if (visto[k]) return;
    visto[k] = true;
    unicos.push({numero: numero, codigo: codigo});
  });
  const lotes = [];
  for (let i = 0; i < unicos.length; i += LOTE_MAX) {
    lotes.push(unicos.slice(i, i + LOTE_MAX));
  }
  return lotes;
}

function partirLote(j, enviados) {
  const n = Array.isArray(enviados) ? enviados.length : 0;
  const todos = (m) => enviados.map(() => ({ok: false, motivo: m}));
  const cands = [j, j && j.results, j && j.resultados, j && j.data,
    j && j.envios, j && j.items, j && j.data && j.data.results];
  let lista = null;
  for (let i = 0; i < cands.length; i++) {
    if (Array.isArray(cands[i])) {
      lista = cands[i];
      break;
    }
  }
  if (!lista || lista.length !== n) return todos("FORMATO_DESCONOCIDO");
  return lista.map((x, i) => {
    if (!x || typeof x !== "object" || Array.isArray(x)) {
      return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
    }
    const num = String(_primero(x, ["numero", "orderNumber"]) || "")
        .replace(/\D/g, "");
    if (num && num !== enviados[i].numero) {
      return {ok: false, motivo: "FORMATO_DESCONOCIDO",
        detalle: "el lote volvió en otro orden"};
    }
    const campoError = _primero(x, ["error", "errores"]);
    const err = campoError || _primero(x, ["mensaje", "message"]);
    const st = Number(_primero(x, ["status", "http", "statusCode"]));
    const conCodigo = isFinite(st) && st >= 400;
    if (x.ok === false || x.success === false || conCodigo || campoError) {
      const txt = typeof err === "string" ? err :
        (err && typeof err === "object" ? (err.message || err.detail || "") :
          "");
      const motivo = conCodigo ? motivoDeHttp(st, txt) :
        (/no (se )?encontr|not found|no existe|sin resultado/i.test(txt) ?
          "NO_ENCONTRADO" : "ERROR_SHALOM");
      return {ok: false, motivo: motivo, http: conCodigo ? st : null,
        detalle: sanear(txt)};
    }
    return {ok: true, json: x};
  });
}

function esAdminDe(usuario, admins) {
  const correo = String((usuario && usuario.email) || "").toLowerCase();
  if (!correo) return false;
  if (usuario.email_verified !== true) return false;
  const lista = (admins || []).map((x) => String(x).toLowerCase());
  return lista.indexOf(correo) >= 0;
}

async function barreras(entrada, deps) {
  const cortar = (http, motivo) => ({corte: {http: http, motivo: motivo}});

  if (entrada.metodo !== "POST") return cortar(405, "NO_PERMITIDO");
  const bearer = String(entrada.authorization || "").match(/^Bearer\s+(.+)$/i);
  if (!bearer) return cortar(401, "SIN_SESION");
  let usuario;
  try {
    usuario = await deps.verificar(bearer[1]);
  } catch (e) {
    return cortar(401, "SIN_SESION");
  }

  if (!esAdminDe(usuario, deps.admins, deps.legado)) {
    return cortar(403, "SIN_PERMISO");
  }
  const correo = String((usuario && usuario.email) || "").toLowerCase();

  const cuerpo = (entrada.cuerpo && typeof entrada.cuerpo === "object") ?
    entrada.cuerpo : {};
  const op = String(cuerpo.op || "");

  if (Object.prototype.hasOwnProperty.call(ORQUESTADAS, op)) {
    return {ok: true, orquestar: op, datos: cuerpo.datos, correo: correo};
  }

  const diagnostico = op === "esquema";
  const destino = diagnostico ? String(cuerpo.de || "") : op;
  if (!Object.prototype.hasOwnProperty.call(PERMITIDAS, destino)) {
    return cortar(200, "NO_PERMITIDO");
  }
  if (PERMITIDAS[destino].soloServidor) {
    return cortar(200, "NO_PERMITIDO");
  }
  if (!diagnostico && PERMITIDAS[destino].soloMedir) {
    return cortar(200, "SIN_TRADUCTOR");
  }

  return {ok: true, destino: destino, diagnostico: diagnostico,
    datos: cuerpo.datos, correo: correo};
}

const _ID_INST = ["instanceId", "instance_id", "id"];
const _USUARIO_INST = ["username", "usuario", "user", "email", "correo",
  "shalomUser", "shalom_user"];
const _SESION_INST = ["isLoggedIn", "loggedIn", "logged_in", "logueado",
  "conectada", "authenticated", "sessionActive", "session_active", "alive",
  "activa"];

function _primero(o, nombres) {
  if (!o || typeof o !== "object") return undefined;
  for (let i = 0; i < nombres.length; i++) {
    if (Object.prototype.hasOwnProperty.call(o, nombres[i])) {
      return o[nombres[i]];
    }
  }
  return undefined;
}

function _sesionDe(o) {
  const b = _primero(o, _SESION_INST);
  if (typeof b === "boolean") return b;
  const ses = o && (o.session || o.sesion);
  if (ses && typeof ses === "object" && !Array.isArray(ses)) {
    const b2 = _primero(ses, _SESION_INST.concat(["active", "valid"]));
    if (typeof b2 === "boolean") return b2;
  }
  const st = _primero(o, ["status", "estado", "state", "sessionStatus"]);
  if (typeof st === "string") {
    const u = st.toUpperCase();
    if (/LOGGED[_ ]?IN|CONECTAD|ACTIV|ONLINE|AUTENTICAD|VIVA/.test(u) &&
        !/NO[_ ]|INACTIV|OFF/.test(u)) {
      return true;
    }
    if (/LOGGED[_ ]?OUT|DESCONECT|INACTIV|OFFLINE|EXPIR|SIN[_ ]SESION|MUERT/
        .test(u)) {
      return false;
    }
  }
  return null;
}

function _listaInstancias(j) {
  const cands = [j, j && j.instances, j && j.instancias, j && j.data,
    j && j.data && j.data.instances, j && j.items];
  for (let i = 0; i < cands.length; i++) {
    if (Array.isArray(cands[i])) return cands[i];
  }
  return null;
}

function traducirInstancias(j) {
  const raro = {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  if (!j || typeof j !== "object") return raro;
  const lista = _listaInstancias(j);
  if (!Array.isArray(lista)) return raro;

  const tx = (x) => (typeof x === "string" && x.trim() ? x.trim() :
    (typeof x === "number" && isFinite(x) ? String(x) : null));
  const instancias = lista
      .filter((x) => x && typeof x === "object" && !Array.isArray(x))
      .map((x) => ({
        id: tx(_primero(x, _ID_INST)),
        nombre: tx(_primero(x, ["name", "nombre"])),
        usuario: tx(_primero(x, _USUARIO_INST)),
        conectada: _sesionDe(x) === true,
      }))
      .filter((x) => x.id);

  if (!instancias.length) {
    return {ok: false, motivo: "SIN_INSTANCIA", instancias};
  }
  if (instancias.length > 1) {
    return {ok: false, motivo: "VARIAS_INSTANCIAS", instancias};
  }
  const it = instancias[0];
  return {
    ok: true,
    sesion: {conocido: true, conectada: it.conectada, usuario: it.usuario,
      nombre: it.nombre, id: it.id},
    instancias,
  };
}

function traducirInstanceMe(j) {
  const raro = {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  if (!j || typeof j !== "object" || Array.isArray(j)) return raro;
  const fuente = (j.instance && typeof j.instance === "object") ? j.instance :
    ((j.data && typeof j.data === "object" && !Array.isArray(j.data)) ?
      j.data : j);
  let conectada = _sesionDe(fuente);
  if (conectada === null && fuente !== j) conectada = _sesionDe(j);
  if (conectada === null) return raro;
  const tx = (x) => (typeof x === "string" && x.trim() ? x.trim() : null);
  return {
    ok: true,
    sesion: {
      conocido: true,
      conectada: conectada,
      usuario: tx(_primero(fuente, _USUARIO_INST)) ||
        tx(_primero(j, _USUARIO_INST)),
      nombre: tx(_primero(fuente, ["name", "nombre"])),
      id: tx(_primero(fuente, _ID_INST)),
    },
  };
}

function _txt(v) {
  if (v === null || v === undefined) return "";
  if (typeof v === "number") return isFinite(v) ? String(v) : "";
  if (typeof v === "string") return v.trim();
  return "";
}

function _listaDe(j, nombres) {
  if (Array.isArray(j)) return j;
  if (!j || typeof j !== "object") return null;
  for (let i = 0; i < nombres.length; i++) {
    const v = j[nombres[i]];
    if (Array.isArray(v)) return v;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (let k = 0; k < nombres.length; k++) {
        if (Array.isArray(v[nombres[k]])) return v[nombres[k]];
      }
    }
  }
  return null;
}

function traducirAgencias(j) {
  const raro = {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  if (!j || typeof j !== "object") return raro;
  if (j.success === false) return raro;
  const lista = _listaDe(j, ["data", "agencias", "agencies", "items",
    "results", "resultados"]);
  if (!lista) return raro;
  const t = (a, ks) => _txt(_primero(a, ks));

  const agencias = [];
  let sinId = 0;
  lista.forEach((a) => {
    if (!a || typeof a !== "object" || Array.isArray(a)) {
      sinId++;
      return;
    }
    const id = t(a, ["ter_id", "terId", "id", "agencia_id", "agenciaId"]);
    if (!id) {
      sinId++;
      return;
    }
    agencias.push({
      ter_id: id,
      nombre: t(a, ["nombre", "name"]) || t(a, ["lugar_over", "lugar"]),
      departamento: t(a, ["departamento", "department"]),
      provincia: t(a, ["provincia", "province"]),
      distrito: t(a, ["zona", "distrito", "district"]) || t(a, ["ter_zona"]),
      direccion: t(a, ["direccion", "address"]),
      referencia: t(a, ["referencia", "reference"]),
      telefono: t(a, ["telefono", "phone"]),
      horario: t(a, ["hora_atencion", "horario", "schedule"]),
      horarioDom: t(a, ["hora_domingo", "hora_atencion_domingo",
        "horario_domingo"]),
      latitud: t(a, ["latitud", "lat", "latitude"]),
      longitud: t(a, ["longitud", "lng", "lon", "longitude"]),
    });
  });

  if (!agencias.length) return raro;

  return {ok: true, agencias: agencias, total: agencias.length, sinId: sinId};
}

function traducirDni(j) {
  const raro = {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  if (!j || typeof j !== "object" || Array.isArray(j)) return raro;
  if (j.success === false || j.found === false) {
    return {ok: false, motivo: "NO_ENCONTRADO",
      detalle: sanear(_primero(j, ["message", "mensaje", "error"]))};
  }
  const cands = [j.data, j.persona, j.person, j.result, j];
  let d = null;
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (c && typeof c === "object" && !Array.isArray(c) &&
        typeof _primero(c, ["nombres", "names", "nombre", "first_name",
          "name"]) === "string") {
      d = c;
      break;
    }
  }
  if (!d) return raro;
  const txt = (x) => (typeof x === "string" ? x.trim() : "");
  const nombres = txt(_primero(d, ["nombres", "names", "nombre",
    "first_name", "name"]));
  if (!nombres) return raro;
  const pat = txt(_primero(d, ["apellidoPaterno", "apellido_paterno",
    "apePaterno", "ape_paterno", "paternal_surname", "first_last_name",
    "last_name", "lastname"]));
  const mat = txt(_primero(d, ["apellidoMaterno", "apellido_materno",
    "apeMaterno", "ape_materno", "maternal_surname", "second_last_name",
    "sur_name", "surname"]));
  return {
    ok: true,
    persona: {
      dni: txt(String(_primero(d, ["dni", "documento", "numero",
        "document_number", "numeroDocumento", "document"]) || "")),
      nombres: nombres,
      apePaterno: pat,
      apeMaterno: mat,
      completo: [nombres, pat, mat].filter(Boolean).join(" "),
    },
  };
}

function listaPendientes(j) {
  return _listaDe(j, ["items", "data", "pendientes", "envios", "shipments",
    "results"]) || [];
}

function resultadoBorrado(j, guia) {
  const g = String(guia || "").replace(/\D/g, "");
  const tiene = (ks) => {
    const l = _listaDe(j, ks) || [];
    return l.some((x) => String(x && typeof x === "object" ?
      (_primero(x, ["guia", "numero", "service_order_guia_empresarial",
        "orderNumber"]) || "") : x).replace(/\D/g, "") === g);
  };
  if (!g || !j || typeof j !== "object") {
    return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  }
  if (tiene(["no_encontrados", "noEncontrados", "not_found"])) {
    return {ok: false, motivo: "NO_ENCONTRADO"};
  }
  if (tiene(["no_eliminados", "noEliminados", "fallidos", "failed"])) {
    return {ok: false, motivo: "ERROR_SHALOM"};
  }
  if (tiene(["eliminados", "eliminadas", "a_eliminar", "se_eliminarian",
    "deleted", "borrados"])) {
    return {ok: true};
  }
  return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
}

async function borrarSeguro(llamarBorrar, instanceId, guia) {
  const g = String(guia || "").replace(/\D/g, "");
  if (!/^[0-9]{8,12}$/.test(g)) return {ok: false, motivo: "SIN_DATO"};
  const base = {instanceId: instanceId, guias: [g]};
  const prueba = await llamarBorrar(Object.assign({simular: true}, base));
  if (!prueba || !prueba.ok) return prueba || {ok: false, motivo: "SIN_RED"};
  const vista = resultadoBorrado(prueba.json, g);
  if (!vista.ok) return vista;
  const r = await llamarBorrar(Object.assign({simular: false}, base));
  if (!r || !r.ok) return r || {ok: false, motivo: "SIN_RED"};
  return resultadoBorrado(r.json, g);
}

function traducirCon(op, json, datos) {
  const t = traducir(op, json);
  if (op === "dni" && t && t.ok && t.persona) {
    const pedido = String((datos && (datos.dni || datos.documento)) || "")
        .replace(/\D/g, "");
    const vino = String(t.persona.dni || "").replace(/\D/g, "");
    if (vino && vino !== pedido) {
      return {ok: false, motivo: "FORMATO_DESCONOCIDO",
        detalle: "Shalom devolvió otra persona"};
    }
    if (!vino && /^[0-9]{8}$/.test(pedido)) t.persona.dni = pedido;
  }
  return t;
}

const _TIPO_TARIFA = ["tipo", "tipo_paquete", "paquete", "type", "nombre",
  "name", "descripcion", "description", "producto"];
const _PRECIO_TARIFA = ["precio", "price", "tarifa", "monto", "costo", "total",
  "amount", "flete", "importe"];

function _precio(v) {
  const n = typeof v === "number" ? v :
    parseFloat(String(v === undefined || v === null ? "" : v)
        .replace(/[^0-9.,]/g, "").replace(",", "."));
  return isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) / 100 : null;
}

function traducirTarifas(j) {
  const raro = {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  if (!j || typeof j !== "object") return raro;
  const filas = [];
  const lista = _listaDe(j, ["tarifas", "data", "items", "precios", "rates",
    "resultados", "results", "paquetes"]);
  if (lista) {
    lista.forEach((x) => {
      if (!x || typeof x !== "object") return;
      const tipo = String(_primero(x, _TIPO_TARIFA) || "").trim();
      const precio = _precio(_primero(x, _PRECIO_TARIFA));
      if (tipo && precio !== null) filas.push({tipo: tipo, precio: precio});
    });
  } else {
    const mapa = [j.tarifas, j.data, j.precios, j].find((m) => m &&
      typeof m === "object" && !Array.isArray(m) && Object.keys(m).some((k) =>
      _precio(m[k]) !== null));
    if (mapa) {
      Object.keys(mapa).forEach((k) => {
        const precio = _precio(mapa[k]);
        if (precio !== null && !/^(success|ok|total|status|code)$/i.test(k)) {
          filas.push({tipo: k, precio: precio});
        }
      });
    }
  }
  if (!filas.length) return raro;
  return {ok: true, tarifas: filas.slice(0, 30).map((f) => ({
    tipo: sanear(f.tipo).slice(0, 60), precio: f.precio}))};
}

function traducirDeclaraciones(j) {
  const lista = _listaDe(j, ["declaraciones", "declaraciones_juradas", "data",
    "items", "opciones", "options", "results"]);
  if (!lista) return {ok: false, motivo: "FORMATO_DESCONOCIDO"};
  const textos = lista.map((x) => (typeof x === "string" ? x :
    (x && typeof x === "object" ? _primero(x, ["nombre", "descripcion",
      "label", "value", "texto", "name"]) : "")));
  const limpias = registroShalom.limpiarDeclaraciones(textos);
  return limpias.length ? {ok: true, declaraciones: limpias} :
    {ok: false, motivo: "FORMATO_DESCONOCIDO"};
}

function traducir(op, json) {
  if (op === "validate") return traducirValidate(json);
  if (op === "track") return traducirTrack(json);
  if (op === "instanceList") return traducirInstancias(json);
  if (op === "agencies") return traducirAgencias(json);
  if (op === "dni") return traducirDni(json);
  if (op === "instanceMe") return traducirInstanceMe(json);
  if (op === "quote") return traducirTarifas(json);
  if (op === "detalle") return avisosEstado.traducirDetalle(json);
  if (op === "avisosVer") return avisosEstado.traducirWebhook(json);
  if (op === "avisosEntregas") return avisosEstado.traducirEntregas(json);
  if (op === "historial") return avisosEstado.traducirHistorial(json);
  if (op === "declaraciones") return traducirDeclaraciones(json);
  return {ok: false, motivo: "SIN_TRADUCTOR"};
}

const GUIA_FORMA = /^(?:[0-9]{8}|1[0-9]{8})$/;
const INSTANCIA_FORMA = /^[A-Za-z0-9-]{8,64}$/;
const VOUCHER_MAX = 3 * 1024 * 1024;

function tipoPorFirma(b) {
  if (!b || b.length < 5) return "";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4E && b[3] === 0x47) {
    return "image/png";
  }
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) {
    return "application/pdf";
  }
  if (b[0] === 0xFF && b[1] === 0xD8 && b[2] === 0xFF) return "image/jpeg";
  if (b.length >= 12 && b.toString("latin1", 0, 4) === "RIFF" &&
      b.toString("latin1", 8, 12) === "WEBP") {
    return "image/webp";
  }
  if (b.toString("latin1", 0, 4) === "GIF8") return "image/gif";
  return "";
}

const _B64 = /^[A-Za-z0-9+/=\s]+$/;

function buscarArchivo(v, prof) {
  const p = prof || 0;
  if (p > 6 || v === null || v === undefined) return {};
  if (typeof v === "string") {
    const s = v.trim();
    const m = /^data:([a-z/+.-]+);base64,([\s\S]+)$/i.exec(s);
    if (m) {
      const b = Buffer.from(m[2], "base64");
      return tipoPorFirma(b) ? {bytes: b} : {};
    }
    if (s.length > 200 && _B64.test(s)) {
      const b = Buffer.from(s, "base64");
      if (tipoPorFirma(b)) return {bytes: b};
    }
    if (/^https:\/\/[^\s]+$/i.test(s)) return {url: s};
    return {};
  }
  if (Array.isArray(v)) {
    for (let i = 0; i < v.length; i++) {
      const r = buscarArchivo(v[i], p + 1);
      if (r.bytes || r.url) return r;
    }
    return {};
  }
  if (typeof v === "object") {
    let url = null;
    const ks = Object.keys(v);
    for (let i = 0; i < ks.length; i++) {
      const r = buscarArchivo(v[ks[i]], p + 1);
      if (r.bytes) return r;
      if (r.url && !url) url = r.url;
    }
    return url ? {url: url} : {};
  }
  return {};
}

const DOCS_SHALOM = {ticket: "/track/voucher", rotulo: "/track/label",
  comprobante: "/comprobante"};

async function descargarDoc(clave, datos, cual) {
  const d = datos || {};
  const ruta = DOCS_SHALOM[cual || "ticket"];
  if (!ruta) return {ok: false, motivo: "NO_PERMITIDO"};
  const guia = String(d.orderNumber || "").trim();
  const instancia = String(d.instanceId || "").trim();
  const ose = String(d.oseId === undefined || d.oseId === null ? "" :
    d.oseId).trim();
  const serie = String(d.serie || "").trim().toUpperCase();
  const numero = String(d.numero || "").trim();
  let por = "";
  if (/^[1-9][0-9]{0,11}$/.test(ose)) {
    por = "&ose_id=" + encodeURIComponent(ose);
  } else if (cual === "comprobante" && /^[A-Z0-9]{4}$/.test(serie) &&
      /^[0-9]{1,10}$/.test(numero)) {
    por = "&serie=" + encodeURIComponent(serie) + "&numero=" +
      encodeURIComponent(numero);
  } else if (GUIA_FORMA.test(guia)) {
    por = "&guia=" + encodeURIComponent(guia);
  } else {
    return {ok: false, motivo: "SIN_DATO",
      detalle: "guía con forma no válida"};
  }
  if (!INSTANCIA_FORMA.test(instancia)) {
    return {ok: false, motivo: "SIN_INSTANCIA",
      detalle: "no hay cuenta de Shalom Pro conectada"};
  }
  if (!clave) return {ok: false, motivo: "BLOQUEADO", detalle: "sin clave"};
  const url = BASE + ruta + "?instanceId=" + encodeURIComponent(instancia) +
    por + "&formato=pdf";
  let r;
  try {
    r = await fetch(url, {method: "GET", headers: cabeceras(clave),
      signal: AbortSignal.timeout(ESPERA_DOC_MS)});
  } catch (e) {
    const corte = e && (e.name === "TimeoutError" || e.name === "AbortError");
    return {ok: false, motivo: corte ? "ERROR_SHALOM" : "SIN_RED",
      detalle: sanear(e && e.message)};
  }
  return leerArchivo(r, clave, VOUCHER_MAX);
}

function idsDeRastreo(j) {
  const c = [j, j && j.data, j && j.resultado].filter((x) => x &&
    typeof x === "object" && !Array.isArray(x));
  for (let i = 0; i < c.length; i++) {
    const o = c[i];
    const ose = String(_primero(o, ["ose_id", "oseId", "ose"]) || "").trim();
    const orden = o.orden && typeof o.orden === "object" ? o.orden : {};
    const comp = orden.comprobante && typeof orden.comprobante === "object" ?
      orden.comprobante : (o.comprobante && typeof o.comprobante === "object" ?
        o.comprobante : {});
    const serie = String(comp.serie || "").trim().toUpperCase();
    const numero = String(comp.numero || "").trim();
    if (/^[1-9][0-9]{0,11}$/.test(ose) || (serie && numero)) {
      return {oseId: /^[1-9][0-9]{0,11}$/.test(ose) ? ose : "",
        serie: /^[A-Z0-9]{4}$/.test(serie) ? serie : "",
        numero: /^[0-9]{1,10}$/.test(numero) ? numero : ""};
    }
  }
  return null;
}

const DOCS_LOTE = {ticket: "/track/voucher/batch",
  rotulo: "/track/label/batch", comprobante: "/comprobante/batch"};
const DOC_LOTE_MAX = 10;
const DOC_LOTE_MAX_DE = {comprobante: 5};

function loteMaxDe(cual) {
  return DOC_LOTE_MAX_DE[cual] || DOC_LOTE_MAX;
}
const LOTE_PDF_MAX = 15 * 1024 * 1024;

function _num(v) {
  const n = Number(v);
  return isFinite(n) && n >= 0 ? n : null;
}

async function descargarLoteDocs(clave, datos, cual) {
  const d = datos || {};
  const ruta = DOCS_LOTE[cual || "rotulo"];
  if (!ruta) return {ok: false, motivo: "NO_PERMITIDO"};
  const guias = [];
  (Array.isArray(d.guias) ? d.guias : []).forEach((g) => {
    const t = String(g || "").trim();
    if (GUIA_FORMA.test(t) && guias.indexOf(t) < 0) guias.push(t);
  });
  const max = loteMaxDe(cual || "rotulo");
  if (!guias.length || guias.length > max) {
    return {ok: false, motivo: "SIN_DATO",
      detalle: "entre 1 y " + max + " guías por lote"};
  }
  const instancia = String(d.instanceId || "").trim();
  if (!INSTANCIA_FORMA.test(instancia)) {
    return {ok: false, motivo: "SIN_INSTANCIA",
      detalle: "no hay cuenta de Shalom Pro conectada"};
  }
  if (!clave) return {ok: false, motivo: "BLOQUEADO", detalle: "sin clave"};
  let r;
  try {
    const h = cabeceras(clave);
    h["Content-Type"] = "application/json";
    r = await fetch(BASE + ruta, {method: "POST", headers: h,
      body: JSON.stringify({instanceId: instancia, guias: guias,
        formato: "pdf"}),
      signal: AbortSignal.timeout(ESPERA_LOTE_MS)});
  } catch (e) {
    const corte = e && (e.name === "TimeoutError" || e.name === "AbortError");
    return {ok: false, motivo: corte ? "ERROR_SHALOM" : "SIN_RED",
      detalle: sanear(e && e.message)};
  }
  const h = (k) => (r.headers && r.headers.get ? r.headers.get(k) : null);
  const resumen = {total: _num(h("x-total")), exitosos: _num(h("x-exitosos")),
    fallidos: _num(h("x-fallidos")), fallos: sanear(h("x-fallos") || "")};
  const res = await leerArchivo(r, clave, LOTE_PDF_MAX);
  if (res.ok && res.tipo !== "application/pdf") {
    return {ok: false, motivo: "FORMATO_DESCONOCIDO",
      detalle: "el lote no volvió como un PDF"};
  }
  return Object.assign(res, {resumen: resumen, guias: guias});
}

async function leerArchivo(r, clave, max) {
  if (!r.ok) {
    let texto = "";
    try {
      texto = await r.text();
    } catch (e) {
      texto = "";
    }
    const bloqueo = paginaDeBloqueo(texto);
    if (bloqueo) {
      return {ok: false, http: r.status, motivo: "CORTAFUEGOS",
        detalle: detalleBloqueo(bloqueo)};
    }
    return {ok: false, http: r.status, motivo: motivoDeHttp(r.status, texto),
      detalle: sanear(texto)};
  }
  const largo = Number(r.headers && r.headers.get &&
    r.headers.get("content-length")) || 0;
  if (largo > max) {
    return {ok: false, motivo: "FORMATO_DESCONOCIDO",
      detalle: "archivo enorme"};
  }
  let bytes;
  try {
    bytes = Buffer.from(await r.arrayBuffer());
  } catch (e) {
    return {ok: false, motivo: "ERROR_SHALOM", detalle: "no se pudo leer"};
  }
  if (!bytes.length || bytes.length > max) {
    return {ok: false, motivo: "FORMATO_DESCONOCIDO",
      detalle: bytes.length ? "archivo enorme" : "vacío"};
  }
  let tipo = tipoPorFirma(bytes);
  if (tipo) return {ok: true, bytes: bytes, tipo: tipo};

  const ct = String((r.headers && r.headers.get &&
    r.headers.get("content-type")) || "");
  let json = null;
  try {
    json = JSON.parse(bytes.toString("utf8"));
  } catch (e) {
    json = null;
  }
  if (json !== null) {
    const hallado = buscarArchivo(json);
    if (hallado.bytes) {
      tipo = tipoPorFirma(hallado.bytes);
      if (hallado.bytes.length <= max) {
        return {ok: true, bytes: hallado.bytes, tipo: tipo};
      }
    }
    if (hallado.url) {
      const r2 = await _bajarUrl(hallado.url, clave, max);
      if (r2.ok) return r2;
    }
  }
  const formaTxt = json !== null ?
    "JSON " + JSON.stringify(forma(json)).slice(0, 220) :
    "inicio «" + bytes.toString("latin1", 0, 8).replace(/[^\x20-\x7E]/g, "·") +
      "»";
  console.warn("voucher: forma no reconocida", ct, formaTxt);
  return {ok: false, motivo: "FORMATO_DESCONOCIDO",
    detalle: "Shalom no devolvió un PDF ni una imagen (" +
      (ct || "sin tipo") + "; " + formaTxt + ")"};
}

async function _bajarUrl(url, clave, max) {
  let u;
  try {
    u = new URL(url);
  } catch (e) {
    return {ok: false};
  }
  if (u.protocol !== "https:") return {ok: false};
  const mismo = u.origin === new URL(BASE).origin;
  try {
    const r = await fetch(u.toString(), {method: "GET",
      headers: cabeceras(mismo ? clave : ""),
      signal: AbortSignal.timeout(ESPERA_DOC_MS)});
    if (!r.ok) return {ok: false};
    const b = Buffer.from(await r.arrayBuffer());
    const t = tipoPorFirma(b);
    if (!t || b.length > (max || VOUCHER_MAX)) return {ok: false};
    return {ok: true, bytes: b, tipo: t};
  } catch (e) {
    return {ok: false};
  }
}

function filasDe(j) {
  const cands = [j, j && j.envios, j && j.items, j && j.data,
    j && j.data && j.data.items, j && j.data && j.data.data];
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (Array.isArray(c)) return c;
  }
  const o = (j && j.data && typeof j.data === "object") ? j.data : j;
  if (o && typeof o === "object" && Object.keys(o).length &&
      Object.keys(o).every((k) => /^[0-9]+$/.test(k))) {
    return Object.keys(o).map((k) => o[k]);
  }
  return [];
}

function ultimaPagina(j) {
  const lugares = [j, j && j.meta, j && j.data && j.data.meta,
    j && j.pagination, j && j.data];
  for (let i = 0; i < lugares.length; i++) {
    const o = lugares[i];
    if (!o || typeof o !== "object" || Array.isArray(o)) continue;
    const v = Number(_primero(o, ["last_page", "lastPage", "totalPages",
      "total_pages", "pages"]));
    if (isFinite(v) && v >= 1) return v;
  }
  return 1;
}

const _GUIA_FILA = ["guideNumber", "numero", "guia", "orderNumber",
  "order_number", "service_order_guia_empresarial", "nro_orden"];

function deSeguimientoPro(filas, guia) {
  const g = String(guia || "").replace(/\D/g, "");
  if (!g || !Array.isArray(filas)) return null;
  const f = filas.find((x) => x && typeof x === "object" &&
    String(_primero(x, _GUIA_FILA) || "").replace(/\D/g, "") === g);
  if (!f) return null;
  const fuente = "seguimientoPro";
  if (_primero(f, ["packageDelivered", "entregado", "delivered"]) === true) {
    return {ok: true, estado: "Entregado", pasos: 3, fuente};
  }
  const txt = String(_primero(f, ["status", "estado", "state"]) || "");
  const u = txt.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (!u.trim() || /REGISTR|PENDIENT/.test(u)) return null;
  const etapa = shalomEstado.rango(txt);
  if (etapa === null) return null;
  const textos = ["En origen", "En tránsito", shalomEstado.fase(txt).reparto ?
    "En reparto" : "En destino", "Entregado"];
  return {ok: true, estado: textos[etapa], pasos: etapa, fuente};
}

function sondas(cfg, datos) {
  const c = (cfg && typeof cfg === "object") ? cfg : {};
  const d = (datos && typeof datos === "object") ? datos : {};
  const inst = (c.shalomInstancia && typeof c.shalomInstancia === "object") ?
    c.shalomInstancia : {};
  const id = typeof inst.id === "string" && INSTANCIA_FORMA.test(inst.id) ?
    inst.id : "";
  const out = [{de: "validate", datos: {}}, {de: "instanceList", datos: {}}];
  if (id) out.push({de: "instanceMe", datos: {instanceId: id}});
  const lote = prepararLote([{orderNumber: d.guia, orderCode: d.codigo}]);
  if (lote.length) {
    out.push({de: "track", datos: {orderNumber: lote[0][0].numero,
      orderCode: lote[0][0].codigo}});
    out.push({de: "trackLote", datos: {envios: lote[0]}});
  }
  if (id) {
    out.push({de: "trackingList", datos: {instanceId: id, page: "1",
      per_page: "5"}});
    out.push({de: "pendientes", datos: {instanceId: id}});
  }
  out.push({de: "agencies", datos: {q: "Lima"}});
  const ori = c.agenciaOrigen && typeof c.agenciaOrigen === "object" ?
    parseInt(c.agenciaOrigen.agenciaId, 10) : 0;
  const des = parseInt(d.destino, 10);
  if (id && ori > 0) {
    out.push({de: "quote", datos: {instanceId: id, origen: ori,
      destino: des > 0 ? des : ori}});
  }
  const dni = String(d.dni || "").replace(/\D/g, "");
  if (/^[0-9]{8}$/.test(dni)) out.push({de: "dni", datos: {dni: dni}});
  if (lote.length) {
    out.push({de: "detalle", datos: {orderNumber: lote[0][0].numero,
      orderCode: lote[0][0].codigo}});
  }
  if (id) out.push({de: "historial", datos: {instanceId: id, page: 1}});
  if (id) out.push({de: "declaraciones", datos: {instanceId: id}});
  out.push({de: "avisosVer", datos: {}});
  out.push({de: "avisosEntregas", datos: {page: "1", per_page: "20"}});
  return out;
}

function sondaDoc(cfg, datos) {
  const c = (cfg && typeof cfg === "object") ? cfg : {};
  const inst = (c.shalomInstancia && typeof c.shalomInstancia === "object") ?
    String(c.shalomInstancia.id || "") : "";
  const guia = String((datos && datos.guia) || "").trim();
  if (!INSTANCIA_FORMA.test(inst) || !GUIA_FORMA.test(guia)) return null;
  return {orderNumber: guia, instanceId: inst};
}

function medidaDoc(de, r) {
  const x = r || {};
  if (!x.ok) {
    return {de: de, ok: false, motivo: x.motivo || "ERROR_SHALOM",
      http: x.http || null, detalle: sanear(x.detalle)};
  }
  return {de: de, ok: true, traduce: true,
    forma: {tipo: String(x.tipo || ""), bytes: x.bytes ? x.bytes.length : 0}};
}

function medida(de, r, datos) {
  const x = r || {};
  if (!x.ok) {
    return {de: de, ok: false, motivo: x.motivo || "ERROR_SHALOM",
      http: x.http || null, detalle: sanear(x.detalle)};
  }
  const t = de === "trackLote" ?
    {ok: partirLote(x.json, (datos && datos.envios) || []).every((p) => p.ok)} :
    (de === "trackingList" ? {ok: filasDe(x.json).length > 0} :
      (de === "pendientes" ? {ok: !!_listaDe(x.json, ["items", "data",
        "pendientes", "envios", "shipments", "results"])} :
        traducir(de, x.json)));
  return {de: de, ok: true, forma: forma(x.json),
    traduce: !!(t && (t.ok || (t.motivo && t.motivo !== "FORMATO_DESCONOCIDO" &&
      t.motivo !== "SIN_TRADUCTOR")))};
}

module.exports = {
  esperaDe,
  textoDeError,
  ESPERA_DOC_MS,
  paginaDeBloqueo,
  cabeceras,
  AGENTE,
  ultimaPagina,
  sondas,
  sondaDoc,
  medidaDoc,
  medida,
  deSeguimientoPro,
  filasDe,
  BASE,
  GUIA_FORMA,
  INSTANCIA_FORMA,
  VOUCHER_MAX,
  tipoPorFirma,
  buscarArchivo,
  descargarDoc,
  idsDeRastreo,
  descargarLoteDocs,
  leerArchivo,
  DOCS_SHALOM,
  DOCS_LOTE,
  DOC_LOTE_MAX,
  loteMaxDe,
  PERMITIDAS,
  ORQUESTADAS,
  sanear,
  motivoDeHttp,
  forma,
  traducirValidate,
  traducirTrack,
  prepararLote,
  partirLote,
  LOTE_MAX,
  traducirInstancias,
  traducirAgencias,
  traducirInstanceMe,
  traducirDni,
  traducirTarifas,
  traducirDeclaraciones,
  listaPendientes,
  resultadoBorrado,
  borrarSeguro,
  PASOS,
  esAdminDe,
  traducir,
  traducirCon,
  barreras,
  llamar,
};
