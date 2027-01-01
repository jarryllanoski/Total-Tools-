"use strict";

const {setGlobalOptions} = require("firebase-functions");
const {onRequest} = require("firebase-functions/https");
const {onSchedule} = require("firebase-functions/scheduler");
const {defineSecret} = require("firebase-functions/params");
const {initializeApp} = require("firebase-admin/app");
const {getFirestore, FieldValue, FieldPath, Timestamp} =
    require("firebase-admin/firestore");
const {getAuth} = require("firebase-admin/auth");
const {getAppCheck} = require("firebase-admin/app-check");
const {getStorage} = require("firebase-admin/storage");
const {getMessaging} = require("firebase-admin/messaging");
const crypto = require("crypto");

const comprobante = require("./comprobante");
const clienteLookup = require("./clienteLookup");
const {normalizarOlva} = require("./olvaNormalizar");
const shalomPuerta = require("./shalomPuerta");
const interruptor = require("./interruptor");
const webhook = require("./webhook");
const barrido = require("./barrido");
const avisosShalom = require("./avisosShalom");
const limpieza = require("./limpieza");
const etiquetas = require("./etiquetas");
const agencias = require("./agencias");
const pedidoPublico = require("./pedidoPublico");
const enlace = require("./enlaceSeguimiento");
const registroShalom = require("./registroShalom");
const nroComp = require("./nroComprobante");
const ticketShalom = require("./ticketShalom");
const ticketAuto = require("./ticketAuto");
const visionEtiqueta = require("./visionEtiqueta");
const cuentasPermitidas = require("./cuentasPermitidas");
const guardia = require("./guardia");
const loteDocs = require("./loteDocs");
const claveRecojo = require("./claveRecojo");
const avisosEstado = require("./avisosEstado");
const agenciasCerca = require("./agenciasCerca");
const registroMasivo = require("./registroMasivo");
const catalogoFotos = require("./catalogoFotos");
const catalogoFichas = require("./catalogoFichas");
const comprimir = require("./comprimir");
const imagenes = require("./imagenes");
const tiendaPagos = require("./tiendaPagos");
const tiendaChat = require("./tiendaChat");
const tiendaSala = require("./tiendaSala");
const tiendaRuleta = require("./tiendaRuleta");

const TARIFAS_MS = 6 * 3600 * 1000;
const _tarifas = new Map();
const _pinFallos = new Map();
const cuentaShalom = require("./cuentaShalom");
const reniecPublico = require("./reniecPublico");
const credenciales = require("./credenciales");
const ipCliente = require("./ipCliente");
const pedidoForm = require("./pedidoForm");
const docsPublicos = require("./docsPublicos");
const vitrina = require("./vitrina");
const resenas = require("./resenas");
const garantia = require("./garantia");
const actividad = require("./actividad");
const opiniones = require("./opiniones");
const avisosCliente = require("./avisosCliente");

setGlobalOptions({maxInstances: 10});
initializeApp();
const db = getFirestore();

const CFG_DOC = "panel/config";
const SHIP_COL = "panel/shipments/items";

const SYNC_V = 1;
function _conMts(campos) {
  return Object.assign({}, campos, {_mts: FieldValue.serverTimestamp()});
}
const TOK_COL = "panel/tokens/items";
const FORMCFG_COL = "panel/forms/configs";

const SHALOM_API_KEY = defineSecret("SHALOM_API_KEY");


let _smCliente = null;
function _sm() {
  if (!_smCliente) {
    const {SecretManagerServiceClient} =
      require("@google-cloud/secret-manager");
    _smCliente = new SecretManagerServiceClient();
  }
  return _smCliente;
}

async function _proyecto() {
  try {
    const p = await _sm().getProjectId();
    if (p) return String(p);
  } catch (e) {
  }
  return process.env.GCLOUD_PROJECT || process.env.GCP_PROJECT ||
    (JSON.parse(process.env.FIREBASE_CONFIG || "{}").projectId) || "";
}

async function _leerSecreto(nombre) {
  const [v] = await _sm().accessSecretVersion({
    name: `projects/${await _proyecto()}/secrets/${nombre}/versions/latest`,
  });
  return v.payload.data.toString("utf8");
}

async function _escribirSecreto(nombre, valor) {
  const padre = `projects/${await _proyecto()}`;
  try {
    await _sm().createSecret({parent: padre, secretId: nombre,
      secret: {replication: {automatic: {}}}});
  } catch (e) {
  }
  await _sm().addSecretVersion({
    parent: `${padre}/secrets/${nombre}`,
    payload: {data: Buffer.from(String(valor), "utf8")},
  });
}

const ADMINS = [
  "jarryllanoski@gmail.com",
  "redbolima@gmail.com",
];

async function _porLaPuerta(destino, datos, diagnostico) {
  const estado = await _leerPuerta();
  const esSondeo = diagnostico || destino === "validate" ||
      destino === "instanceList";
  const llave = interruptor.decidir(estado, Date.now(), esSondeo);
  if (!llave.pasa) {
    return {ok: false, motivo: llave.motivo, reabre: llave.reabre};
  }
  const r = await shalomPuerta.llamar(destino, SHALOM_API_KEY.value(), datos);
  const cambios = interruptor.tras(estado, r, Date.now(), llave.probando);
  if (cambios) await _guardarPuerta(cambios);
  return r;
}

async function _seguimientoPro(guia, memo) {
  const m = memo || {};
  if (m.filas === undefined) {
    m.filas = null;
    try {
      const c = await db.doc(CFG_DOC).get();
      const cfg = c.exists ? c.data() : {};
      const id = (cfg.shalomInstancia && cfg.shalomInstancia.id) || "";
      const filas = [];
      for (let pg = 1; id && pg <= 5; pg++) {
        const r = await _porLaPuerta("trackingList",
            {instanceId: id, page: String(pg), per_page: "100"});
        if (!r || !r.ok) break;
        const f = shalomPuerta.filasDe(r.json);
        f.forEach((x) => filas.push(x));
        if (!f.length || pg >= shalomPuerta.ultimaPagina(r.json)) break;
      }
      m.filas = filas;
    } catch (e) {
      console.warn("seguimientoPro:", e && e.message);
    }
  }
  return shalomPuerta.deSeguimientoPro(m.filas, guia);
}

async function _esPendiente(guia, memo) {
  const m = memo || {};
  if (m.lista === undefined) {
    m.lista = null;
    try {
      const c = await db.doc(CFG_DOC).get();
      const cfg = c.exists ? c.data() : {};
      const id = (cfg.shalomInstancia && cfg.shalomInstancia.id) || "";
      if (id) {
        const pr = await _porLaPuerta("pendientes", {instanceId: id});
        m.lista = (pr && pr.ok) ? shalomPuerta.listaPendientes(pr.json) : null;
      }
    } catch (e) {
      console.warn("pendientes:", e && e.message);
    }
  }
  if (!m.lista) return null;
  return registroShalom.enPendientes(m.lista, guia);
}

async function _contarFalloDeServicio() {
  const estado = await _leerPuerta();
  const cambios = interruptor.tras(estado, {ok: false,
    motivo: "ERROR_SHALOM"}, Date.now(), false);
  if (cambios) await _guardarPuerta(cambios);
}

async function _docPorLaPuerta(datos, tipo) {
  const estado = await _leerPuerta();
  const llave = interruptor.decidir(estado, Date.now(), false);
  if (!llave.pasa) {
    return {ok: false, motivo: llave.motivo, reabre: llave.reabre};
  }
  const r = await shalomPuerta.descargarDoc(SHALOM_API_KEY.value(), datos,
      tipo);
  const cambios = interruptor.tras(estado, r, Date.now(), llave.probando);
  if (cambios) await _guardarPuerta(cambios);
  return r;
}

async function _lotePorLaPuerta(datos, tipo) {
  const estado = await _leerPuerta();
  const llave = interruptor.decidir(estado, Date.now(), false);
  if (!llave.pasa) {
    return {ok: false, motivo: llave.motivo, reabre: llave.reabre};
  }
  const r = await shalomPuerta.descargarLoteDocs(SHALOM_API_KEY.value(), datos,
      tipo);
  const cambios = interruptor.tras(estado, r, Date.now(), llave.probando);
  if (cambios) await _guardarPuerta(cambios);
  return r;
}

async function _subirAlBucket(ruta, bytes, tipo) {
  const bucket = getStorage().bucket();
  const token = crypto.randomUUID();
  await bucket.file(ruta).save(bytes, {
    resumable: false,
    contentType: tipo,
    metadata: {metadata: {firebaseStorageDownloadTokens: token}},
  });
  return "https://firebasestorage.googleapis.com/v0/b/" + bucket.name +
    "/o/" + encodeURIComponent(ruta) + "?alt=media&token=" + token;
}

const PUERTA_DOC = "panel/shalom";
const PUERTA_FRESCA_MS = 15000;
let _puerta = {estado: null, ts: 0};

async function _leerPuerta() {
  const ahora = Date.now();
  if (_puerta.estado && (ahora - _puerta.ts) < PUERTA_FRESCA_MS) {
    return _puerta.estado;
  }
  let doc = null;
  try {
    const snap = await db.doc(PUERTA_DOC).get();
    doc = snap.exists ? snap.data() : null;
  } catch (e) {
    console.warn("puerta: no se pudo leer el estado:", e && e.message);
  }
  _puerta = {estado: interruptor.normalizar(doc), ts: ahora};
  return _puerta.estado;
}

async function _guardarPuerta(cambios) {
  _puerta.estado = interruptor.normalizar(
      Object.assign({}, _puerta.estado, cambios));
  _puerta.ts = Date.now();
  try {
    await db.doc(PUERTA_DOC).set(cambios, {merge: true});
  } catch (e) {
    console.warn("puerta: no se pudo guardar el estado:", e && e.message);
  }
}

const ALLOWED_ORIGINS = [
  "https://jarryllanoski.github.io",
  "https://total-tools-24ce8.web.app",
  "https://total-tools-24ce8.firebaseapp.com",
];
const LOCALHOST_ORIGIN_RE = /^http:\/\/localhost(:\d+)?$/;

function _texto(v) {
  return typeof v === "string" ? v.trim() : "";
}

function setCORS(req, res) {
  const origin = req.get("Origin") || "";
  if (ALLOWED_ORIGINS.includes(origin) || LOCALHOST_ORIGIN_RE.test(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }
  res.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.set("Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Firebase-AppCheck");
}

const modoSeguridad = guardia.cacheado(async () => {
  const s = await db.doc("panel/seguridad").get();
  return s.exists ? s.data() : null;
});

async function _cerradoPublico(req, res) {
  const d = guardia.decidir(await modoSeguridad(), true);
  if (d.pasa) return false;
  res.set("Retry-After", "300");
  res.status(d.codigo).json({status: d.motivo});
  return true;
}

exports.formApi = onRequest(
    {secrets: [SHALOM_API_KEY]},
    async (req, res) => {
      setCORS(req, res);
      if (req.method === "OPTIONS") {
        res.status(204).send(""); return;
      }

      const action = _texto(req.query.action);
      if (await _cerradoPublico(req, res)) return;
      if (!guardia.cuerpoOk(req.rawBody ? req.rawBody.length : 0)) {
        res.status(413).json({status: "error", error: "Demasiado grande"});
        return;
      }
      if (guardia.pideAppCheck(modoSeguridad.ultimo().modo, action) &&
        !(await appCheckOk(req))) {
        res.status(403).json({status: "verificacion"});
        return;
      }
      try {
        if (action === "create") await handleCreate(req, res);
        else if (action === "token") await handleToken(req, res);
        else if (action === "config") await handleConfig(req, res);
        else if (action === "formcfg") await handleFormCfg(req, res);
        else if (action === "track") await handleTrack(req, res);
        else if (action === "doc") await handleDoc(req, res);
        else if (action === "review") await handleReview(req, res);
        else if (action === "claim") await handleClaim(req, res);
        else if (action === "evento") await handleEvento(req, res);
        else if (action === "avisos") await handleAvisos(req, res);
        else if (action === "client") await handleClient(req, res);
        else if (action === "reniec") await handleReniec(req, res);
        else if (action === "agencias") await handleAgencias(req, res);
        else if (action === "tchat") await handleTiendaChat(req, res);
        else if (action === "tleer") await handleTiendaLeer(req, res);
        else if (action === "ruletacfg") await handleRuletaCfg(req, res);
        else if (action === "ruleta") await handleRuleta(req, res);
        else {
          res.status(400).json(
              {status: "error", error: "Acción desconocida"});
        }
      } catch (e) {
        console.error("formApi error:", action, e);
        res.status(500).json({
          status: "error",
          error: "Ocurrió un error temporal. Intenta nuevamente.",
        });
      }
    });

function pickOrderFields(src) {
  const out = pedidoForm.limpiar(src);
  if (!agencias.idValido(out.agenciaId) ||
      !agencias.courierDe(out.agenciaCourier)) {
    agencias.CAMPOS.forEach((k) => delete out[k]);
  }
  return out;
}

const ID_RE = /^[A-Za-z0-9_-]{2,64}$/;

async function handleCreate(req, res) {
  const body = req.body || {};
  const order = body.order || {};
  const tokenId = String(body.token || "").trim();

  if (!tokenId) {
    res.status(400).json({status: "error", motivo: "SIN_LINK",
      error: "Para registrar tu pedido usa el link que te enviamos."});
    return;
  }
  if (!ID_RE.test(tokenId)) {
    res.status(400).json({status: "error", error: "Token inválido"});
    return;
  }
  if (body.trampa !== undefined && body.trampa !== "") {
    res.status(400).json({status: "error",
      error: "No se pudo registrar tu pedido."});
    return;
  }

  if (!(await checkRateLimit("formApi_create", req))) {
    res.status(429).json({
      status: "error",
      error: "Demasiadas solicitudes. Intenta de nuevo en un minuto.",
    });
    return;
  }

  const limpio = pickOrderFields(order);
  if (!limpio.name || limpio.phone.length !== 9) {
    res.status(400).json({status: "error",
      error: "Revisa tu nombre y tu número de WhatsApp (9 dígitos)."});
    return;
  }

  const tokSnap = await db.doc(`${TOK_COL}/${tokenId}`).get();
  if (!tokSnap.exists) {
    res.status(400).json({status: "error", error: "Token inválido"});
    return;
  }
  const tokData = tokSnap.data();
  if (tokData.used) {
    res.status(400).json({status: "error", error: "Token ya utilizado"});
    return;
  }
  if (tokData.expiresAt && new Date(tokData.expiresAt) < new Date()) {
    res.status(400).json({status: "error", error: "Token vencido"});
    return;
  }
  if (!(await _topeCrear())) {
    if (res.set) res.set("Retry-After", "900");
    res.status(503).json({status: "saturado",
      error: "Hay muchos pedidos en este momento. Intenta en unos minutos."});
    return;
  }

  const now = Date.now();
  const trackToken = enlace.generar();

  const orderToSave = Object.assign({}, limpio, {
    status: "NUEVO PEDIDO",
    createdAt: new Date(now).toISOString(),
    fromForm: true,
    trackToken,
  });
  const linkDelLink = pedidoForm.linkSeguro(tokData.prefillLink);
  if (linkDelLink) orderToSave.links = [linkDelLink];
  const alertas = alertasDelAlta(await appCheckOk(req), body.ms);
  if (alertas.length) orderToSave.alertas = alertas;

  try {
    const _d = reniecPublico.normalizar(orderToSave.dni);
    if (_d) {
      const _c = await db.doc("panel/reniec/items/" + _d).get();
      const _p = _c.exists ? _c.data() : null;
      if (_p && String(_p.nombres || "").trim()) {
        orderToSave.reniec = {
          dni: _d,
          nombres: _p.nombres,
          apePaterno: _p.apePaterno || "",
          apeMaterno: _p.apeMaterno || "",
        };
      }
    }
  } catch (e) {
    console.warn("create: no se pudo adjuntar reniec:", e && e.message);
  }

  if (tokData.monto || tokData.adelanto) {
    const monto = Number(tokData.monto) || 0;
    const adelanto = Number(tokData.adelanto) || 0;
    const deuda = Math.max(0, monto - adelanto);
    orderToSave.monto = String(tokData.monto || "");
    orderToSave.adelanto = String(tokData.adelanto || "");
    orderToSave.cost = deuda > 0 ? String(deuda) : "";
  }

  const nroComprobante = nroComp.de(tokData);
  if (nroComprobante) orderToSave.nroComprobante = nroComprobante;

  const tokRef = db.doc(`${TOK_COL}/${tokenId}`);
  let orderId = "";
  let trackCode = "";
  for (let intento = 0; intento < 5 && !orderId; intento++) {
    const id = `id_${now + intento}`;
    const code = id.slice(-4).toUpperCase();
    const shipRef = db.doc(`${SHIP_COL}/${id}`);
    const r = await db.runTransaction(async (tx) => {
      const [ts, ss] = await Promise.all([tx.get(tokRef), tx.get(shipRef)]);
      if (!ts.exists || ts.data().used) return "usado";
      if (ss.exists) return "ocupado";
      tx.create(shipRef, _conMts(Object.assign({}, orderToSave, {id: id})));
      tx.set(tokRef, {
        used: true,
        orderId: id,
        trackCode: code,
        clientName: limpio.name,
        usedAt: new Date().toISOString(),
      }, {merge: true});
      tx.set(db.doc(CFG_DOC), {ts: now, formTs: now, syncV: SYNC_V},
          {merge: true});
      return "ok";
    });
    if (r === "usado") {
      res.status(400).json({status: "error", error: "Token ya utilizado"});
      return;
    }
    if (r === "ok") {
      orderId = id;
      trackCode = code;
    }
  }
  if (!orderId) throw new Error("create: 5 ids seguidos ocupados");

  const resp = {status: "ok", orderId, trackCode, trackToken};
  if (nroComprobante) resp.nroComprobante = nroComprobante;
  await _anotar("pedido", Object.assign({}, orderToSave, {id: orderId}),
      {x: orderToSave.courier});
  res.json(resp);
}

const LLENADO_MIN_MS = 4000;

function alertasDelAlta(verificado, ms) {
  const out = [];
  if (!verificado) out.push("sin verificación anti-bots");
  const n = Number(ms);
  if (typeof ms !== "number" || !isFinite(n) || n <= 0) {
    out.push("sin tiempo de llenado");
  } else if (n < LLENADO_MIN_MS) {
    out.push("llenado en " + Math.max(1, Math.round(n / 1000)) + " s");
  }
  return out;
}

async function _topeCrear() {
  const hora = guardia.horaDe(Date.now());
  const ref = db.doc("panel/guardia/items/crear_" + hora);
  try {
    const r = await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      const t = guardia.tope(s.exists ? s.data().n : 0);
      if (t.permitido) {
        tx.set(ref, {n: t.siguiente,
          rlExpira: new Date(Date.now() + 2 * 3600 * 1000)}, {merge: true});
      }
      return t;
    });
    if (!r.permitido && r.siguiente === guardia.TOPE_CREAR_HORA + 1) {
      await db.doc("panel/seguridad").set({alerta: {t: Date.now(),
        que: "Se pasó el tope de pedidos nuevos por hora"}}, {merge: true});
    }
    return r.permitido;
  } catch (e) {
    console.error("topeCrear:", e);
    return true;
  }
}

async function handleToken(req, res) {
  const tokenId = _texto(req.query.t);
  if (!ID_RE.test(tokenId)) {
    res.json({status: "invalid"}); return;
  }
  if (await _frenado("formApi_token", req, res)) return;

  const snap = await db.doc(`${TOK_COL}/${tokenId}`).get();
  if (!snap.exists) {
    res.json({status: "invalid"}); return;
  }

  const d = snap.data();
  if (d.used) {
    res.json({status: "used", trackCode: d.trackCode || ""});
    return;
  }
  if (d.expiresAt && new Date(d.expiresAt) < new Date()) {
    res.json({status: "expired"});
    return;
  }
  const cfgId = /^[A-Za-z0-9_-]{6,40}$/.test(String(d.cfgId || "")) ?
    String(d.cfgId) : "";
  const out = {
    status: "valid",
    prefillName: d.prefillName || "",
    prefillPhone: d.prefillPhone || "",
    prefillLink: d.prefillLink || "",
    cfgId: cfgId,
  };
  try {
    if (cfgId) {
      const c = await db.doc(`${FORMCFG_COL}/${cfgId}`).get();
      if (c.exists) out.cfg = soloCampos(c.data(), FORMCFG_PUBLICO);
    }
    if (!out.cfg || !telefonoDe(out.cfg)) out.vivo = await configViva();
  } catch (e) {
    console.warn("token: sin config adjunta:", e && e.message);
  }
  res.json(out);
}

function telefonoDe(c) {
  return String((c && (c.phone || (c.config && c.config.phone))) || "")
      .trim();
}

async function configViva() {
  const snap = await db.doc(CFG_DOC).get();
  const d = snap.exists ? snap.data() : {};
  return {
    config: configPublica(d.config),
    couriers: d.couriers || [],
    courierActive: d.courierActive || {},
    courierTypes: d.courierTypes || {},
    dispatch: d.dispatch || {},
    extraFields: d.extraFields || [],
  };
}

async function _frenado(nombre, req, res) {
  if (await checkRateLimit(nombre, req)) return false;
  res.status(429).json({status: "rate_limited",
    error: "Demasiadas consultas. Espera un momento."});
  return true;
}

async function handleConfig(req, res) {
  if (await _frenado("formApi_config", req, res)) return;
  res.json(await configViva());
}

async function handleFormCfg(req, res) {
  const id = _texto(req.query.id);
  if (!ID_RE.test(id)) return res.status(400).json({error: "missing id"});
  if (await _frenado("formApi_config", req, res)) return;
  const snap = await db.doc(`${FORMCFG_COL}/${id}`).get();
  if (!snap.exists) return res.status(404).json({error: "not found"});
  res.json(soloCampos(snap.data(), FORMCFG_PUBLICO));
}

const CONFIG_PUBLICA = ["name", "phone", "city"];
const FORMCFG_PUBLICO = ["name", "city", "phone", "couriers", "courierActive",
  "courierTypes", "dispatch", "extraFields", "createdAt"];

function soloCampos(src, claves) {
  const out = {};
  const o = src || {};
  claves.forEach((k) => {
    if (Object.prototype.hasOwnProperty.call(o, k)) out[k] = o[k];
  });
  return out;
}

function configPublica(c) {
  return soloCampos(c, CONFIG_PUBLICA);
}

async function _tokenDeEseCelular(t, phone) {
  const id = String(t || "").trim();
  if (!ID_RE.test(id)) return false;
  try {
    const s = await db.doc(`${TOK_COL}/${id}`).get();
    if (!s.exists) return false;
    const d = s.data() || {};
    if (d.used) return false;
    const tp = String(d.prefillPhone || d.phone || "").replace(/\D/g, "")
        .slice(-9);
    return tp.length === 9 && tp === phone;
  } catch (e) {
    return false;
  }
}

async function handleClient(req, res) {
  res.set("Cache-Control", "no-store");
  const vacio = () => res.json({});

  if (!(await checkRateLimit("formApi_client", req))) return vacio();

  const phone = _texto(req.query.phone).replace(/\D/g, "").slice(-9);
  if (phone.length !== 9) return vacio();
  if (!(await _tokenDeEseCelular(req.query.t, phone))) return vacio();

  try {
    const snap = await db.collection(SHIP_COL)
        .where("phone", "==", phone).limit(50).get();
    if (snap.empty) return vacio();

    const pedidos = [];
    snap.forEach((d) => pedidos.push(d.data()));

    const cli = clienteLookup.elegirCliente(pedidos, Date.now());
    if (!cli) return vacio();
    return res.json(cli);
  } catch (e) {
    console.error("handleClient error:", e);
    return vacio();
  }
}

async function appCheckOk(req) {
  const t = req.get("X-Firebase-AppCheck") || "";
  if (!t) return false;
  try {
    await getAppCheck().verifyToken(t);
    return true;
  } catch (e) {
    console.warn("appCheck rechazado:", (e && e.message) || e);
    return false;
  }
}

async function handleReniec(req, res) {
  res.set("Cache-Control", "no-store");
  const no = (motivo, detalle) =>
    res.json({ok: false, motivo: motivo, detalle: detalle || ""});

  if (!(await checkRateLimit("formApi_reniec", req))) {
    return no("MUCHAS_CONSULTAS", "Espera un momento e intenta de nuevo.");
  }

  const dni = reniecPublico.normalizar(req.query.dni);
  const ahora = Date.now();
  const dia = reniecPublico.diaDe(ahora);
  const refCache = db.doc("panel/reniec/items/" + (dni || "x"));
  const refDia = db.doc("panel/reniec/dias/" + dia);

  let cache = null;
  let hoy = 0;
  try {
    const [c, d] = await Promise.all([
      dni ? refCache.get() : Promise.resolve(null),
      refDia.get(),
    ]);
    cache = (c && c.exists) ? c.data() : null;
    hoy = (d.exists && Number(d.data().consultas)) || 0;
  } catch (e) {
    console.warn("reniec: no se pudo leer caché/contador:", e && e.message);
  }

  const plan = reniecPublico.decidir({
    dni: dni,
    appCheck: await appCheckOk(req),
    cache: cache,
    consultasHoy: hoy,
    ahora: ahora,
  });

  if (plan.accion === "rechazar") return no(plan.motivo, plan.detalle);
  if (plan.accion === "cache") {
    return res.json({ok: true, persona: _reniecFuera(plan.persona),
      deCache: true});
  }

  try {
    await refDia.set({consultas: FieldValue.increment(1), dia: dia},
        {merge: true});
  } catch (e) {
    console.warn("reniec: no se pudo contar:", e && e.message);
  }

  const intentar = async () => {
    try {
      return reniecPublico.resultado(
          await shalomPuerta.llamar("dni", SHALOM_API_KEY.value(), {dni: dni}),
          (j) => shalomPuerta.traducirCon("dni", j, {dni: dni}));
    } catch (e) {
      console.error("reniec: llamada falló:", e && e.message);
      return {ok: false, motivo: "SIN_RED"};
    }
  };
  let x = await intentar();
  if (!x.ok && reniecPublico.esTemporal(x.motivo) && x.motivo !== "LIMITE") {
    await new Promise((z) => setTimeout(z, 600));
    try {
      await refDia.set({consultas: FieldValue.increment(1), dia: dia},
          {merge: true});
    } catch (e) {
      console.warn("reniec: no se pudo contar el reintento:", e && e.message);
    }
    x = await intentar();
  }
  if (!x.ok) {
    return no(x.motivo, x.motivo === "NO_ENCONTRADO" ?
      "No encontramos ese DNI. Revisa los 8 dígitos o escribe tu nombre." :
      "No pudimos consultar ahora. Intenta de nuevo o escribe tu nombre.");
  }
  const guardar = reniecPublico.guardable(x.persona, ahora);
  if (!guardar) {
    return no("NO_ENCONTRADO", "No encontramos ese DNI. Escribe tu nombre.");
  }
  try {
    await refCache.set(guardar, {merge: true});
  } catch (e) {
    console.warn("reniec: no se pudo guardar en caché:", e && e.message);
  }
  return res.json({ok: true, persona: _reniecFuera(guardar)});
}

const _agCerca = new Map();

async function handleAgencias(req, res) {
  res.set("Cache-Control", "no-store");
  const no = (motivo, detalle) =>
    res.json({ok: false, motivo: motivo, detalle: detalle || ""});
  if (!(await checkRateLimit("formApi_agencias", req))) {
    return no("MUCHAS_CONSULTAS", "Espera un momento e intenta de nuevo.");
  }
  const pt = agenciasCerca.punto(req.query.lat, req.query.lng);
  const ahora = Date.now();
  const refDia = db.doc("panel/agenciasCerca/dias/" +
    reniecPublico.diaDe(ahora));
  const memo = pt ? _agCerca.get(pt.llave) : null;
  let hoy = 0;
  if (pt && !memo) {
    try {
      const d = await refDia.get();
      hoy = (d.exists && Number(d.data().consultas)) || 0;
    } catch (e) {
      console.warn("agencias: no se pudo leer el contador:", e && e.message);
    }
  }
  const plan = agenciasCerca.decidir({punto: pt,
    appCheck: await appCheckOk(req), cache: memo, consultasHoy: hoy,
    ahora: ahora});
  if (plan.accion === "rechazar") return no(plan.motivo, plan.detalle);
  if (plan.accion === "cache") {
    return res.json({ok: true, agencias: plan.filas, deCache: true});
  }
  try {
    await refDia.set({consultas: FieldValue.increment(1)}, {merge: true});
  } catch (e) {
    console.warn("agencias: no se pudo contar:", e && e.message);
  }
  let r = null;
  try {
    r = await shalomPuerta.llamar("agenciasCerca", SHALOM_API_KEY.value(),
        {near: pt.la + "," + pt.lo, per_page: String(agenciasCerca.MAX)});
  } catch (e) {
    r = {ok: false, motivo: "SIN_RED"};
  }
  if (!r || !r.ok) {
    return no((r && r.motivo) || "ERROR_SHALOM",
        "No pudimos buscar agencias ahora. Búscala por nombre o distrito.");
  }
  const lista = agenciasCerca.filas(r.json);
  if (_agCerca.size > 2000) _agCerca.clear();
  _agCerca.set(pt.llave, {ts: ahora, filas: lista});
  return res.json({ok: true, agencias: lista});
}

function _reniecFuera(p) {
  const o = p || {};
  return {
    nombres: o.nombres || "",
    apePaterno: o.apePaterno || "",
    apeMaterno: o.apeMaterno || "",
    completo: o.completo || "",
  };
}

async function handleTrack(req, res) {
  const trackToken = _texto(req.query.token);
  if (!trackToken) {
    res.json({status: "error", error: "Token requerido"});
    return;
  }

  const tipo = enlace.tipoDe(trackToken);
  if (tipo === "invalido") {
    res.json({status: "not_found"});
    return;
  }

  if (!(await checkRateLimit("formApi_track", req))) {
    res.status(429).json({
      status: "rate_limited",
      error: "Demasiadas consultas. Espera un momento y vuelve a intentar.",
    });
    return;
  }

  const frenoLegado = tipo === "legado" &&
      !(await checkRateLimit("formApi_track_legado", req));
  if (frenoLegado) {
    res.status(429).json({
      status: "rate_limited",
      error: "Demasiadas consultas. Espera un momento y vuelve a intentar.",
    });
    return;
  }

  const order = await _pedidoDelEnlace(trackToken, tipo);
  if (!order) {
    res.json({status: "not_found"});
    return;
  }
  const code = (order.id || "").slice(-4).toUpperCase();
  const frozen = enlace.cerrado(order);

  const safe = pedidoPublico.minimizarViejo(
      pedidoPublico.proyectar(order, {code, frozen}), order, Date.now());

  if (order.trackingStatus && !safe.minimo) {
    const cfgSnap = await db.doc(CFG_DOC).get();
    const cfg = (cfgSnap.exists && cfgSnap.data().config) || {};
    if (!cfg.trackingWebMostrarCliente) {
      ["trackingStatus", "trackingMessage", "trackingLastUpdate"]
          .forEach((k) => delete safe[k]);
    }
  }
  if (!safe.minimo) {
    safe.docs = docsPublicos.disponibles(order, getStorage().bucket().name);
  }
  const rs = resenas.publica(order.resena);
  if (rs) safe.resena = rs;
  else if (resenas.abierta(order, Date.now())) safe.resenaAbierta = true;
  const out = {status: "ok", order: safe};
  const vit = await _vitrinaPublica();
  if (vit) out.vitrina = vit;
  const libro = _linkLibro();
  if (libro) out.libro = libro;
  const ops = await _opinionesPublicas();
  if (ops) out.opiniones = ops;
  if (rs) out.google = _linkResenas();
  const rc = garantia.publico(order.reclamo);
  if (rc) safe.reclamo = rc;
  else safe.garantia = garantia.tipos(order, Date.now());
  if (_texto(req.query.r) !== "1") await _anotar("visto", order);
  res.json(out);
}

const VITRINA_DOC = "panel/vitrina";
const VITRINA_FRESCA_MS = 60000;
let _vitrina = {doc: null, ts: 0};

async function _vitrinaPublica() {
  const ahora = Date.now();
  if (!_vitrina.ts || ahora - _vitrina.ts >= VITRINA_FRESCA_MS) {
    try {
      const snap = await db.doc(VITRINA_DOC).get();
      _vitrina = {doc: snap.exists ? snap.data() : null, ts: ahora};
    } catch (e) {
      _vitrina = {doc: _vitrina.doc, ts: ahora};
    }
  }
  return vitrina.publica(_vitrina.doc, ahora, getStorage().bucket().name);
}

function _linkLibro() {
  return opiniones.linkLibro(_vitrina.doc && _vitrina.doc.libro);
}

const OPINIONES_DOC = "panel/opiniones";
const OPINIONES_PUB_DOC = "panel/opinionesPublicas";
const OPINIONES_PEND_COL = "panel/opinionesPend/items";
let _opiniones = {stats: null, pub: null, ts: 0};

async function _opinionesPublicas() {
  const ahora = Date.now();
  if (!_opiniones.ts || ahora - _opiniones.ts >= VITRINA_FRESCA_MS) {
    try {
      const [a, b] = await Promise.all([db.doc(OPINIONES_DOC).get(),
        db.doc(OPINIONES_PUB_DOC).get()]);
      _opiniones = {stats: a.exists ? a.data() : null,
        pub: b.exists ? b.data() : null, ts: ahora};
    } catch (e) {
      _opiniones = Object.assign({}, _opiniones, {ts: ahora});
    }
  }
  return opiniones.publico(_opiniones.stats, _opiniones.pub);
}

function _linkResenas() {
  return resenas.linkGoogle(_vitrina.doc && _vitrina.doc.resenas);
}

async function _pedidoDelEnlace(token, tipo) {
  const snap = await _snapDelEnlace(token, tipo);
  return snap ? snap.data() : null;
}

async function _snapDelEnlace(token, tipo) {
  let snap = null;
  if (tipo === "legado") {
    snap = await db.doc(`${SHIP_COL}/${token}`).get();
    if (!snap.exists) snap = null;
  } else {
    const q = await db.collection(SHIP_COL)
        .where("trackToken", "==", token).limit(1).get();
    snap = q.empty ? null : q.docs[0];
  }
  if (!snap) return null;
  if (tipo === "legado" && !enlace.aceptaLegado(snap.data())) return null;
  return snap;
}

async function handleDoc(req, res) {
  res.set("Cache-Control", "private, no-store");
  const noHay = () => res.status(404).json({status: "not_found"});
  const token = _texto(req.query.token);
  const cual = _texto(req.query.tipo);
  const tipo = enlace.tipoDe(token);
  const def = Object.prototype.hasOwnProperty.call(docsPublicos.TIPOS, cual) ?
    docsPublicos.TIPOS[cual] : null;
  if (tipo === "invalido" || !def) return noHay();
  const freno = !(await checkRateLimit("formApi_doc", req)) ||
    (tipo === "legado" && !(await checkRateLimit("formApi_track_legado", req)));
  if (freno) {
    res.status(429).json({status: "rate_limited"});
    return;
  }
  const order = await _pedidoDelEnlace(token, tipo);
  if (!order) return noHay();
  const viejo = pedidoPublico.minimizarViejo({}, order, Date.now());
  if (viejo.minimo) return noHay();
  const bucket = getStorage().bucket();
  const org = docsPublicos.origen(order[def.campo], order.id, bucket.name);
  if (!org) return noHay();
  let bytes;
  let mime;
  if (org.tipo === "base64") {
    bytes = Buffer.from(org.datos, "base64");
    mime = org.mime;
  } else {
    const file = bucket.file(org.ruta);
    let meta;
    try {
      [meta] = await file.getMetadata();
    } catch (e) {
      return noHay();
    }
    mime = String(meta.contentType || "").toLowerCase();
    if (!docsPublicos.MIME.test(mime) ||
        Number(meta.size) > docsPublicos.MAX_BYTES) {
      return noHay();
    }
    [bytes] = await file.download();
  }
  if (!docsPublicos.MIME.test(mime) || bytes.length > docsPublicos.MAX_BYTES) {
    return noHay();
  }
  const ext = mime === "application/pdf" ? "pdf" :
    mime.split("/")[1].replace("jpeg", "jpg");
  const codigo = (order.id || "").slice(-4).toUpperCase();
  await _anotar("doc", order, {x: cual});
  res.set("Content-Type", mime);
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Access-Control-Expose-Headers", "Content-Disposition");
  res.set("Content-Disposition", "inline; filename=\"" + def.nombre + "-" +
    codigo + "." + ext + "\"");
  res.status(200).send(bytes);
}

const RATE_LIMITS = {
  agenciasOlva: {windowMs: 60000, max: 100, memoria: true},
  formApi_create: {windowMs: 60000, max: 10, memoria: true},
  formApi_client: {windowMs: 60000, max: 20, memoria: true},
  formApi_track: {windowMs: 60000, max: 120, memoria: true},
  formApi_track_legado: {windowMs: 60000, max: 20, memoria: true},
  formApi_doc: {windowMs: 60000, max: 20, memoria: true},
  formApi_review: {windowMs: 60000, max: 5, memoria: true},
  formApi_claim: {windowMs: 60000, max: 3, memoria: true},
  formApi_evento: {windowMs: 60000, max: 20, memoria: true},
  formApi_tchat: {windowMs: 60000, max: 8, memoria: true},
  formApi_tleer: {windowMs: 60000, max: 40, memoria: true},
  formApi_ruleta: {windowMs: 24 * 3600000, max: 4, memoria: true},
  formApi_ruletacfg: {windowMs: 60000, max: 30, memoria: true},
  tiendaSala: {windowMs: 60000, max: 180, memoria: true},
  catalogoPublico: {windowMs: 60000, max: 60, memoria: true},
  formApi_avisos: {windowMs: 60000, max: 10, memoria: true},
  formApi_token: {windowMs: 60000, max: 30, memoria: true},
  formApi_config: {windowMs: 60000, max: 60, memoria: true},
  formApi_reniec: {windowMs: 60000, max: 10, cerrado: true},
  olvaListar: {windowMs: 60000, max: 5, memoria: true},
  formApi_agencias: {windowMs: 60000, max: 10, memoria: true},
};

const _frenoMem = new Map();
let _frenoMemVentana = 0;

function _frenoMemoria(clave, ventana, max) {
  if (ventana !== _frenoMemVentana) {
    _frenoMem.clear();
    _frenoMemVentana = ventana;
  }
  const n = (_frenoMem.get(clave) || 0) + 1;
  _frenoMem.set(clave, n);
  return n <= max;
}

async function checkRateLimit(name, req) {
  const cfg = RATE_LIMITS[name];
  const ip = ipCliente.de(req);
  const windowStart = Math.floor(Date.now() / cfg.windowMs) * cfg.windowMs;
  const max = guardia.limite(cfg.max, modoSeguridad.ultimo().modo);
  if (cfg.memoria) return _frenoMemoria(name + "|" + ip, windowStart, max);
  const docId = (name + "_" + ip + "_" + windowStart)
      .replace(/[^A-Za-z0-9_]/g, "_");
  const ref = db.doc("panel/rateLimits/items/" + docId);
  try {
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const count = snap.exists ? (snap.data().count || 0) : 0;
      if (count >= max) return false;
      tx.set(ref, {count: count + 1, windowStart: windowStart,
        rlExpira: new Date(windowStart + 3600 * 1000)}, {merge: true});
      return true;
    });
  } catch (e) {
    console.error("checkRateLimit error:", name, e);
    return !cfg.cerrado;
  }
}

async function handleReview(req, res) {
  res.set("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    res.status(405).json({status: "error"});
    return;
  }
  const body = req.body || {};
  const token = _texto(body.token);
  const tipo = enlace.tipoDe(token);
  const r = resenas.limpiar(body);
  if (tipo === "invalido" || !r) {
    res.status(400).json({status: "error", error: "Datos no válidos"});
    return;
  }
  const freno = !(await checkRateLimit("formApi_review", req)) ||
    (tipo === "legado" && !(await checkRateLimit("formApi_track_legado", req)));
  if (freno) {
    res.status(429).json({status: "rate_limited"});
    return;
  }
  const snap = await _snapDelEnlace(token, tipo);
  if (!snap) {
    res.status(404).json({status: "not_found"});
    return;
  }
  const ahora = Date.now();
  const estado = await db.runTransaction(async (tx) => {
    const d = await tx.get(snap.ref);
    const o = d.exists ? d.data() : null;
    if (!o) return "not_found";
    if (resenas.publica(o.resena)) return "ya";
    if (!resenas.abierta(o, ahora)) return "cerrada";
    const resena = {estrellas: r.estrellas, texto: r.texto,
      fecha: new Date(ahora).toISOString(), publicar: r.publicar};
    tx.update(snap.ref, _conMts({resena}));
    tx.set(db.doc(OPINIONES_DOC), {total: FieldValue.increment(1),
      suma: FieldValue.increment(r.estrellas)}, {merge: true});
    const pend = opiniones.pendiente(o, resena, ahora);
    if (pend) tx.set(db.doc(OPINIONES_PEND_COL + "/" + pend.id), pend);
    return "ok";
  });
  if (estado === "not_found") {
    res.status(404).json({status: "not_found"});
    return;
  }
  if (estado === "cerrada") {
    res.status(409).json({status: "cerrada"});
    return;
  }
  await _vitrinaPublica();
  if (estado === "ok") {
    await _anotar("resena", snap.data(), {x: String(r.estrellas), s: r.texto});
  }
  res.json({status: estado, google: _linkResenas()});
}

const ACTIVIDAD_DOC = "panel/actividad";
const _actividadReciente = new Map();
const ACTIVIDAD_MEMORIA_MAX = 5000;

async function _anotar(tipo, pedido, extra) {
  try {
    const ahora = Date.now();
    const ev = actividad.evento(tipo, pedido, extra, ahora);
    if (!ev) return false;
    if (actividad.TIPOS[tipo].unaVez) {
      const k = actividad.clave(ev);
      const ult = _actividadReciente.get(k);
      if (ult && ahora - ult < actividad.VENTANA_MS) return false;
      if (_actividadReciente.size >= ACTIVIDAD_MEMORIA_MAX) {
        _actividadReciente.clear();
      }
      _actividadReciente.set(k, ahora);
    }
    const ref = db.doc(ACTIVIDAD_DOC);
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const items = snap.exists ? snap.data().items : [];
      if (actividad.repetido(items, ev)) return false;
      tx.set(ref, {items: actividad.agregar(items, ev), ts: ahora});
      return true;
    });
  } catch (e) {
    console.error("actividad:", tipo, e && e.message);
    return false;
  }
}

function _cuerpoJson(req) {
  const b = req.body;
  if (b && typeof b === "object" && !Buffer.isBuffer(b)) return b;
  const t = Buffer.isBuffer(b) ? b.toString("utf8") : String(b || "");
  if (t.length > 2000) return {};
  try {
    const o = JSON.parse(t);
    return o && typeof o === "object" ? o : {};
  } catch (e) {
    return {};
  }
}

async function handleEvento(req, res) {
  res.set("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({status: "error"});
    return;
  }
  const body = _cuerpoJson(req);
  const token = _texto(body.token);
  const tipoEnlace = enlace.tipoDe(token);
  const tipo = body.tipo === "promo" || body.tipo === "sorteo" ?
    body.tipo : "";
  if (tipoEnlace === "invalido" || !tipo) {
    res.status(400).json({status: "error"});
    return;
  }
  if (!(await checkRateLimit("formApi_evento", req))) {
    res.status(429).json({status: "rate_limited"});
    return;
  }
  const vit = await _vitrinaPublica();
  let titulo = "";
  if (tipo === "sorteo") {
    titulo = vit && vit.sorteo ? vit.sorteo.titulo : "";
  } else {
    const p = vit ? vit.promos[Number(body.i)] : null;
    titulo = p ? p.titulo : "";
  }
  if (!titulo) {
    res.status(404).json({status: "not_found"});
    return;
  }
  const order = await _pedidoDelEnlace(token, tipoEnlace);
  if (!order) {
    res.status(404).json({status: "not_found"});
    return;
  }
  await _anotar(tipo, order, {x: titulo});
  res.status(204).send("");
}

const TCHAT_COL = "panel/tiendaChats/items";
const _tchatMemo = new Map();

async function handleTiendaChat(req, res) {
  res.set("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({status: "error"});
    return;
  }
  const body = _cuerpoJson(req);
  const id = body.id;
  if (!tiendaChat.idValido(id) || !tiendaChat.texto(body.texto)) {
    res.status(400).json({status: "error"});
    return;
  }
  if (!(await checkRateLimit("formApi_tchat", req))) {
    res.status(429).json({status: "rate_limited"});
    return;
  }
  const chatRef = db.doc(TCHAT_COL + "/" + id);
  const r = await db.runTransaction(async (tx) => {
    const snap = await tx.get(chatRef);
    const x = tiendaChat.agregar(snap.exists ? snap.data() : null, "c",
        body.texto, Date.now(), {apodo: body.apodo, producto: body.producto,
          cat: body.cat, noHallado: body.nh === 1});
    if (x.ok) tx.set(chatRef, x.doc, {merge: true});
    return x;
  });
  if (!r.ok) {
    res.status(r.motivo === "vacio" ? 400 : 429).json({status: r.motivo});
    return;
  }
  _tchatMemo.delete(id);
  if (r.avisar) {
    await _anotar("chat", {id: id, name: r.doc.apodo},
        {s: r.msg.t.slice(0, 80)});
  }
  res.status(200).json({status: "ok", ts: r.msg.ts});
}

async function handleTiendaLeer(req, res) {
  res.set("Cache-Control", "no-store");
  const id = _texto(req.query.id);
  if (!tiendaChat.idValido(id)) {
    res.status(400).json({status: "error"});
    return;
  }
  if (!(await checkRateLimit("formApi_tleer", req))) {
    res.status(429).json({status: "rate_limited"});
    return;
  }
  const ahora = Date.now();
  let memo = _tchatMemo.get(id);
  if (!memo || ahora - memo.t > 4000) {
    const snap = await db.doc(TCHAT_COL + "/" + id).get();
    memo = {t: ahora, d: snap.exists ? snap.data() : null};
    if (_tchatMemo.size > 500) _tchatMemo.clear();
    _tchatMemo.set(id, memo);
  }
  res.status(200).json({status: "ok",
    m: tiendaChat.desde(memo.d, req.query.desde)});
}

const _ruletaMemo = {v: null, hasta: 0};
async function _ruletaCfg() {
  const ahora = Date.now();
  if (_ruletaMemo.hasta > ahora) return _ruletaMemo.v;
  try {
    const s = await db.doc("panel/tiendaJuegos").get();
    _ruletaMemo.v = s.exists ? s.data() : null;
    _ruletaMemo.hasta = ahora + 30000;
  } catch (e) {
    _ruletaMemo.hasta = ahora + 5000;
  }
  return _ruletaMemo.v;
}

async function handleRuletaCfg(req, res) {
  if (!(await checkRateLimit("formApi_ruletacfg", req))) {
    res.status(429).json({status: "rate_limited"});
    return;
  }
  res.set("Cache-Control", "public, max-age=60");
  res.status(200).json(tiendaRuleta.publica(await _ruletaCfg()));
}

async function handleRuleta(req, res) {
  res.set("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({status: "error"});
    return;
  }
  const body = _cuerpoJson(req);
  const dev = tiendaRuleta.dispositivo(body.dev);
  if (!dev) {
    res.status(400).json({status: "error"});
    return;
  }
  const cfg = tiendaRuleta.limpiarConfig(await _ruletaCfg());
  if (!cfg.activa) {
    res.status(200).json({status: "apagada"});
    return;
  }
  if (!(await checkRateLimit("formApi_ruleta", req))) {
    res.status(429).json({status: "rate_limited"});
    return;
  }
  const ahora = Date.now();
  const i = tiendaRuleta.elegir(cfg.premios,
      () => crypto.randomBytes(4).readUInt32BE(0) / 4294967296);
  const premio = cfg.premios[i];
  const cod = premio.sin ? "" : tiendaRuleta.codigo(crypto.randomBytes(6));
  const giro = db.doc("panel/tiendaJuegos/giros/" +
    tiendaRuleta.idGiro(ahora, dev, body.extra === true));
  try {
    await giro.create({premio: premio.t, cod: cod, dev: dev, ts: ahora,
      extra: body.extra === true});
  } catch (e) {
    res.status(200).json({status: "ya_giro"});
    return;
  }
  res.status(200).json({status: "ok", i: i, premio: premio.t, cod: cod});
}

const AVISOS_COL = "panel/avisos/items";
const AVISOS_ESTADO_DOC = "panel/avisosEstado";

async function handleAvisos(req, res) {
  res.set("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.status(405).json({status: "error"});
    return;
  }
  const body = req.body || {};
  const token = _texto(body.token);
  const tipo = enlace.tipoDe(token);
  const push = avisosCliente.tokenValido(body.push);
  if (tipo !== "nuevo" || !push) {
    res.status(400).json({status: "error"});
    return;
  }
  if (!(await checkRateLimit("formApi_avisos", req))) {
    res.status(429).json({status: "rate_limited"});
    return;
  }
  const snap = await _snapDelEnlace(token, tipo);
  if (!snap) {
    res.status(404).json({status: "not_found"});
    return;
  }
  const on = body.on === true;
  const pid = String(snap.data().id || snap.ref.id);
  const ahora = Date.now();
  const refAviso = db.doc(AVISOS_COL + "/" + pid);
  const estadoRef = db.doc(AVISOS_ESTADO_DOC);
  await db.runTransaction(async (tx) => {
    const [d, o] = await Promise.all([tx.get(refAviso), tx.get(snap.ref)]);
    const previos = d.exists ? d.data().tokens : [];
    const tokens = on ? avisosCliente.agregar(previos, push, ahora) :
      avisosCliente.quitar(previos, push);
    tx.set(refAviso, {tokens, actualizado: ahora,
      ultimo: avisosCliente.foto(o.exists ? o.data() : {})});
    tx.set(estadoRef, {suscritos: {[pid]: tokens.length ?
      ahora : FieldValue.delete()}}, {merge: true});
  });
  res.json({status: "ok", on});
}

async function _avisarPedido(id, pedido, ahora) {
  const refAviso = db.doc(AVISOS_COL + "/" + id);
  const snap = await refAviso.get();
  if (!snap.exists) return 0;
  const item = snap.data();
  const msg = avisosCliente.mensaje(item.ultimo, pedido);
  const link = avisosCliente.url(pedido.trackToken);
  const tokens = (Array.isArray(item.tokens) ? item.tokens : [])
      .map((x) => x && avisosCliente.tokenValido(x.t)).filter(Boolean);
  let enviados = 0;
  const malos = [];
  if (msg && link && tokens.length) {
    const r = await getMessaging().sendEachForMulticast({tokens,
      data: {titulo: msg.titulo, cuerpo: msg.cuerpo, url: link, tag: msg.tag},
      webpush: {headers: {Urgency: "high", TTL: "86400"}}});
    r.responses.forEach((x, i) => {
      if (x.success) enviados++;
      else if (avisosCliente.tokenMuerto(x.error)) malos.push(tokens[i]);
    });
  }
  const cambios = {ultimo: avisosCliente.foto(pedido), revisado: ahora};
  if (malos.length) {
    cambios.tokens = item.tokens.filter((x) => malos.indexOf(x && x.t) < 0);
  }
  await refAviso.set(cambios, {merge: true});
  if (cambios.tokens && !cambios.tokens.length) {
    await db.doc(AVISOS_ESTADO_DOC).set({suscritos: {[id]:
      FieldValue.delete()}}, {merge: true});
  }
  return enviados;
}

async function revisarAvisos(ahora) {
  const estadoRef = db.doc(AVISOS_ESTADO_DOC);
  const est = await estadoRef.get();
  const datos = est.exists ? est.data() : {};
  const suscritos = avisosCliente.vigentes(datos.suscritos, ahora);
  const desde = Number(datos.hasta) || ahora - 600000;
  const informe = {suscritos: suscritos.length, revisados: 0, enviados: 0};
  if (suscritos.length) {
    await _vitrinaPublica();
    if (avisosCliente.activos(_vitrina.doc)) {
      const q = await db.collection(SHIP_COL)
          .where("_mts", ">", Timestamp.fromMillis(desde - 60000))
          .orderBy("_mts").limit(500).get();
      const set = new Set(suscritos);
      for (const d of q.docs) {
        if (!set.has(d.id)) continue;
        informe.revisados++;
        try {
          informe.enviados += await _avisarPedido(d.id, d.data(), ahora);
        } catch (e) {
          console.error("avisos:", d.id, e && e.message);
        }
      }
    }
  }
  const viejos = Object.keys(datos.suscritos || {})
      .filter((k) => suscritos.indexOf(k) < 0);
  const cambios = {hasta: ahora};
  if (viejos.length) {
    cambios.suscritos = {};
    viejos.forEach((k) => {
      cambios.suscritos[k] = FieldValue.delete();
    });
  }
  await estadoRef.set(cambios, {merge: true});
  return informe;
}

const RECLAMOS_COL = "panel/reclamos/items";

async function handleClaim(req, res) {
  res.set("Cache-Control", "private, no-store");
  if (req.method !== "POST") {
    res.status(405).json({status: "error"});
    return;
  }
  const body = req.body || {};
  const token = _texto(body.token);
  const tipo = enlace.tipoDe(token);
  if (tipo !== "nuevo") {
    res.status(400).json({status: "error", error: "Link no válido"});
    return;
  }
  if (!(await checkRateLimit("formApi_claim", req))) {
    res.status(429).json({status: "rate_limited"});
    return;
  }
  const snap = await _snapDelEnlace(token, tipo);
  if (!snap) {
    res.status(404).json({status: "not_found"});
    return;
  }
  const ahora = Date.now();
  const pedido = snap.data();
  if (garantia.publico(pedido.reclamo)) {
    res.json({status: "ya"});
    return;
  }
  const compPedido = garantia.comprobanteDe(pedido);
  const r = garantia.limpiar(body, garantia.tipos(pedido, ahora),
      !!compPedido);
  if (!r) {
    res.status(400).json({status: "error",
      error: "Revisa los datos y las fotos de tu solicitud"});
    return;
  }
  const pid = String(pedido.id || snap.ref.id);
  const bucket = getStorage().bucket();
  const subir = async (bytes, nombre) => {
    const ruta = "reclamos/" + pid + "/" + ahora + "-" + nombre + ".jpg";
    const llave = crypto.randomUUID();
    await bucket.file(ruta).save(bytes, {resumable: false,
      contentType: "image/jpeg",
      metadata: {metadata: {firebaseStorageDownloadTokens: llave}}});
    return {ruta, url: "https://firebasestorage.googleapis.com/v0/b/" +
      bucket.name + "/o/" + encodeURIComponent(ruta) + "?alt=media&token=" +
      llave};
  };
  const subidas = [];
  for (let i = 0; i < r.fotos.length; i++) {
    subidas.push(await subir(r.fotos[i], String(i + 1)));
  }
  let comprobante = compPedido;
  let compSubido = null;
  if (r.comprobante && r.comprobante.foto) {
    compSubido = await subir(r.comprobante.foto, "comprobante");
    comprobante = {tipo: "foto", url: compSubido.url};
  } else if (r.comprobante && r.comprobante.link) {
    comprobante = {tipo: "link", url: r.comprobante.link};
  }
  const rutasSubidas = subidas.map((x) => x.ruta)
      .concat(compSubido ? [compSubido.ruta] : []);
  const fecha = new Date(ahora).toISOString();
  const refRec = db.doc(RECLAMOS_COL + "/" + pid);
  const estado = await db.runTransaction(async (tx) => {
    const d = await tx.get(snap.ref);
    const o = d.exists ? d.data() : null;
    if (!o) return "not_found";
    if (garantia.publico(o.reclamo)) return "ya";
    if (garantia.tipos(o, ahora).indexOf(r.tipo) < 0) return "cerrada";
    tx.create(refRec, {pedidoId: pid, tipo: r.tipo, motivo: r.motivo,
      producto: r.producto, texto: r.texto, fotos: subidas.map((x) => x.url),
      comprobante: comprobante, rutas: rutasSubidas, estado: "RECIBIDO",
      creado: fecha, historial: [{estado: "RECIBIDO", fecha}], notas: [],
      cliente: _texto(o.name).slice(0, 80),
      telefono: _texto(o.phone).replace(/\D/g, "").slice(0, 15),
      codigo: _texto(o.nroComprobante) || pid.slice(-4).toUpperCase()});
    tx.update(snap.ref, _conMts({reclamo: {estado: "RECIBIDO", tipo: r.tipo,
      motivo: r.motivo, producto: r.producto.slice(0, 60), fecha,
      historial: [{estado: "RECIBIDO", fecha}]}}));
    return "ok";
  }).catch((e) => {
    console.error("handleClaim tx:", e && e.message);
    return "error";
  });
  if (estado !== "ok") {
    await Promise.all(rutasSubidas.map((ruta) =>
      bucket.file(ruta).delete().catch(() => {})));
  }
  if (estado === "ok") {
    await _anotar("reclamo", pedido, {x: r.tipo,
      s: garantia.MOTIVOS[r.motivo] + " · " + r.producto});
  }
  if (estado === "ok" || estado === "ya") {
    res.json({status: estado});
  } else if (estado === "not_found") {
    res.status(404).json({status: "not_found"});
  } else if (estado === "cerrada") {
    res.status(409).json({status: "cerrada"});
  } else {
    res.status(409).json({status: "ya"});
  }
}

const OLVA_STORES_URL =
  "https://www.olvacourier.com/wp-admin/admin-ajax.php?action=get_olva_stores";

async function olvaFetchAll() {
  const r = await fetch(OLVA_STORES_URL, {signal: AbortSignal.timeout(90000)});
  if (!r.ok) {
    const err = new Error(`Olva ${r.status}`);
    err.status = r.status;
    throw err;
  }
  const body = await r.json();
  if (!body || body.success !== true) {
    throw new Error((body && body.data && body.data.message) ||
      "Respuesta invalida de Olva");
  }
  const stores = body.data;
  if (stores && Array.isArray(stores.data)) return stores.data;
  if (Array.isArray(stores)) return stores;
  return [];
}

const _olvaMemo = {data: null, t: 0, enCurso: null};

exports.olvaListar = onRequest(
    {region: "us-central1", timeoutSeconds: 120, memory: "512MiB"},
    async (req, res) => {
      setCORS(req, res);
      if (req.method === "OPTIONS") {
        res.status(204).send(""); return;
      }
      if (await _cerradoPublico(req, res)) return;
      if (!(await checkRateLimit("olvaListar", req))) {
        res.status(429).json({status: "rate_limited"});
        return;
      }
      try {
        if (!_olvaMemo.data || Date.now() - _olvaMemo.t > 6 * 3600 * 1000) {
          if (!_olvaMemo.enCurso) {
            _olvaMemo.enCurso = olvaFetchAll().then((l) => {
              _olvaMemo.data = l;
              _olvaMemo.t = Date.now();
            }).finally(() => {
              _olvaMemo.enCurso = null;
            });
          }
          await _olvaMemo.enCurso;
        }
        res.set("Cache-Control", "private, max-age=3600");
        res.status(200).json({data: _olvaMemo.data});
      } catch (e) {
        console.error("olvaListar error:", e);
        const esTimeout = e && (e.name === "TimeoutError" ||
          e.name === "AbortError");
        const motivo = esTimeout ?
          "Olva tardo demasiado en responder (mas de 90 s)." :
          (e && e.status ?
            "Olva respondio " + e.status :
            "No se pudo conectar con Olva: " +
              String((e && e.message) || e).slice(0, 120));
        res.status(e && e.status ? e.status : 502).json({
          error: "No se pudo obtener el listado de agencias.",
          motivo: motivo,
        });
      }
    },
);

exports.agenciasOlva = onRequest(
    {region: "us-central1", timeoutSeconds: 60},
    async (req, res) => {
      setCORS(req, res);
      if (req.method === "OPTIONS") {
        res.status(204).send(""); return;
      }
      if (await _cerradoPublico(req, res)) return;
      if (!(await checkRateLimit("agenciasOlva", req))) {
        res.status(429).json({
          error: true,
          message: "Demasiadas solicitudes. Intenta nuevamente en un minuto.",
        });
        return;
      }
      try {
        const q = _texto(req.query.q).slice(0, 100).toLowerCase();
        let lista = await olvaFetchAll();
        if (q) {
          lista = lista.filter((a) => [
            a.nombres, a.direccion, a.department, a.province, a.district,
          ].some((f) => String(f || "").toLowerCase().includes(q)));
        }
        res.set("Cache-Control", "no-store");
        res.json({resultados: lista.map(normalizarOlva)});
      } catch (e) {
        console.error("agenciasOlva error:", e);
        res.status(e.status || 500).json({
          error: true,
          message: "No se pudo cargar agencias. Intenta nuevamente.",
        });
      }
    },
);

const PV = comprobante.PARSER_VERSION;
const _pdfMemo = new Map();
const PDF_MEMO_MS = 10 * 60 * 1000;

async function _verComprobante(pedidoId, res) {
  res.set("Cache-Control", "private, no-store");
  if (!ticketShalom.ID_PEDIDO.test(pedidoId)) {
    res.status(400).json({ok: false, motivo: "Pedido no valido"});
    return;
  }
  const snap = await db.doc(SHIP_COL + "/" + pedidoId).get();
  const link = snap.exists ? comprobante.buscarLink(snap.data().links) : "";
  const v = comprobante.validarUrl(link);
  if (!v.ok) {
    res.status(404).json({ok: false, motivo: link ? v.motivo :
      "El pedido no tiene link de comprobante"});
    return;
  }
  const llave = comprobante.hashUrl(v.url);
  const memo = _pdfMemo.get(llave);
  let buf = memo && Date.now() - memo.ts < PDF_MEMO_MS ? memo.buf : null;
  if (!buf) {
    try {
      buf = await comprobante.descargarPdf(v.url);
    } catch (e) {
      res.status(502).json({ok: false, motivo: "No se pudo traer el " +
        "comprobante: " + String((e && e.message) || "").slice(0, 120)});
      return;
    }
    if (_pdfMemo.size > 30) _pdfMemo.clear();
    _pdfMemo.set(llave, {ts: Date.now(), buf: buf});
  }
  res.set("Content-Type", "application/pdf");
  res.set("X-Content-Type-Options", "nosniff");
  res.status(200).send(buf);
}

exports.extraerComprobante = onRequest(
    {region: "us-central1"},
    async (req, res) => {
      setCORS(req, res);
      if (req.method === "OPTIONS") {
        res.status(204).send("");
        return;
      }
      try {
        const pedidoId = _texto(req.query.pedidoId);
        const urlDirecta = _texto(req.query.url);

        const authz = req.get("Authorization") || "";
        const bearer = authz.match(/^Bearer\s+(.+)$/i);
        if (!bearer) {
          res.status(401).json({ok: false, motivo: "No autorizado"});
          return;
        }
        let quien;
        try {
          quien = await getAuth().verifyIdToken(bearer[1]);
        } catch (e) {
          res.status(401).json({ok: false, motivo: "Token invalido"});
          return;
        }
        if (!shalomPuerta.esAdminDe(quien, ADMINS)) {
          res.status(403).json({ok: false, motivo: "Sin permiso"});
          return;
        }

        if (_texto(req.query.modo) === "pdf") {
          await _verComprobante(pedidoId, res);
          return;
        }

        if (!pedidoId && urlDirecta) {
          const r = await comprobante.procesarUrl(urlDirecta);
          res.status(r.ok ? 200 : 400).json(r);
          return;
        }

        if (!pedidoId) {
          res.status(400).json({ok: false, motivo: "Falta pedidoId"});
          return;
        }

        const ref = db.doc(SHIP_COL + "/" + pedidoId);
        const snap = await ref.get();
        if (!snap.exists) {
          res.status(404).json({ok: false, motivo: "Pedido no existe"});
          return;
        }
        const s = snap.data();
        const link = comprobante.buscarLink(s.links);
        if (!link) {
          res.status(400).json({
            ok: false, motivo: "El pedido no tiene link de comprobante apisale",
          });
          return;
        }
        const urlHash = comprobante.hashUrl(link);

        const ext = s.extraccion || {};
        if (ext.estado === "procesado" && ext.urlHash === urlHash &&
            ext.parserVersion === PV) {
          res.status(200).json({
            ok: true, estado: "procesado", cacheado: true,
            cotizItems: s.cotizItems || [],
          });
          return;
        }

        const r = await comprobante.procesarUrl(link);
        if (!r.ok) {
          await ref.set(_conMts({extraccion: {
            estado: "error", urlHash: urlHash, parserVersion: PV,
            errorMensaje: r.motivo || "", procesadoEn: new Date().toISOString(),
          }}), {merge: true});
          res.status(400).json({ok: false, motivo: r.motivo});
          return;
        }
        const cotizItems = (r.productos || []).map((p) => {
          const it = {codigo: p.codigo || "", desc: p.desc || "",
            cant: p.cant || 1, enTienda: false, proveedor: null,
            ean: p.ean || ""};
          if (p.precio > 0) it.venta = p.precio;
          return it;
        });
        const write = {extraccion: {
          estado: "procesado", urlHash: urlHash, parserVersion: PV,
          procesadoEn: new Date().toISOString(),
        }};
        const tenia = Array.isArray(s.cotizItems) && s.cotizItems.length;
        if (!tenia) write.cotizItems = cotizItems;
        await ref.set(_conMts(write), {merge: true});
        res.status(200).json({
          ok: true, estado: "procesado",
          cotizItems: tenia ? s.cotizItems : cotizItems,
        });
      } catch (e) {
        console.error("extraerComprobante error:", e);
        const msg = String((e && e.message) || e);
        res.status(500).json({ok: false, motivo: msg});
      }
    },
);

const WEB_DOC = "panel/webhook";
const WEB_COL = "panel/webhook/eventos";

const WEBHOOK_ACTIVO = true;
const SECRETO_AVISOS = "SHALOM_WEBHOOK_SECRET";
let _secretoAvisos = {v: "", ts: 0};
let _rechazos = {n: 0, ts: 0, motivo: ""};

async function _secretoWebhook(fresco) {
  if (!fresco && _secretoAvisos.v && Date.now() - _secretoAvisos.ts < 300000) {
    return _secretoAvisos.v;
  }
  let v = "";
  try {
    v = String(await _leerSecreto(SECRETO_AVISOS) || "").trim();
  } catch (e) {
    v = "";
  }
  _secretoAvisos = {v: v, ts: Date.now()};
  return v;
}

async function _urlAvisos() {
  return "https://us-central1-" + await _proyecto() +
    ".cloudfunctions.net/shalomWebhook";
}

function _depsTicket(pid) {
  const ok = ticketShalom.ID_PEDIDO.test(pid);
  const ref = ok ? db.doc(`${SHIP_COL}/${pid}`) : null;
  return {
    leerPedido: async () => {
      if (!ref) return null;
      const s4 = await ref.get();
      return s4.exists ? s4.data() : null;
    },
    instancia: async () => {
      const c5 = await db.doc(CFG_DOC).get();
      const cfg5 = c5.exists ? c5.data() : {};
      return (cfg5.shalomInstancia && cfg5.shalomInstancia.id) || "";
    },
    descargar: _docPorLaPuerta,
    rastrear: async (g, c) => {
      if (!c) return null;
      const rt = await _porLaPuerta("track", {orderNumber: g, orderCode: c});
      return rt && rt.ok ? shalomPuerta.idsDeRastreo(rt.json) : null;
    },
    esPendiente: (g) => _esPendiente(g),
    subir: _subirAlBucket,
    guardar: async (campos) => {
      await ref.set(_conMts(campos), {merge: true});
      await db.doc(CFG_DOC).set({ts: Date.now(), syncV: SYNC_V},
          {merge: true});
    },
  };
}

async function _ticketAuto(pid) {
  if (!ticketShalom.ID_PEDIDO.test(String(pid || ""))) return null;
  const ref = db.doc(`${SHIP_COL}/${pid}`);
  const ahora = Date.now();
  const p = await db.runTransaction(async (tx) => {
    const s = await tx.get(ref);
    if (!s.exists) return null;
    const d = s.data();
    if (!ticketAuto.decidir(d, ahora).intentar) return null;
    tx.set(ref, {ticketAuto: ticketAuto.candado(d, ahora)}, {merge: true});
    return d;
  });
  if (!p) return null;
  let r;
  try {
    r = await ticketShalom.jalar({pedidoId: pid, tipo: "ticket",
      orderNumber: String(p.trackingOrderNumber || p.shalomGuia || ""),
      orderCode: String(p.trackingOrderCode || p.shalomCodigo || "")},
    _depsTicket(pid));
  } catch (e) {
    r = {ok: false, motivo: "ERROR_SHALOM"};
  }
  await ref.set(_conMts({ticketAuto: ticketAuto.resultado(r, p, Date.now())}),
      {merge: true});
  return r;
}

async function _aplicarAviso(aviso) {
  if (!aviso || !aviso.res) return 0;
  const [a, b] = await Promise.all([
    db.collection(SHIP_COL).where("shalomGuia", "==", aviso.guia).get(),
    db.collection(SHIP_COL).where("trackingOrderNumber", "==", aviso.guia)
        .get(),
  ]);
  const vistos = {};
  const pedidos = [];
  [a, b].forEach((q) => q.forEach((d) => {
    if (vistos[d.id]) return;
    vistos[d.id] = true;
    pedidos.push(Object.assign({id: d.id}, d.data()));
  }));
  let modo = etiquetas.MODOS.SEMI;
  try {
    const c = await db.doc(CFG_DOC).get();
    const b2 = (c.exists && c.data().config && c.data().config.barrido) || {};
    modo = String(b2.modo || modo);
  } catch (e) {
  }
  let escritos = 0;
  for (const p of pedidos) {
    if (!avisosShalom.esDelPedido(p, aviso)) continue;
    const cambios = barrido.cambiosDe(p, aviso.res, modo);
    if (!cambios) continue;
    await db.doc(SHIP_COL + "/" + p.id).set(_conMts(cambios.campos),
        {merge: true});
    escritos++;
    try {
      await _ticketAuto(p.id);
    } catch (e) {
      console.warn("ticketAuto aviso:", e && e.message);
    }
  }
  if (escritos) {
    await db.doc(CFG_DOC).set({ts: Date.now(), syncV: SYNC_V}, {merge: true});
  }
  return escritos;
}

async function _suscribirGuias(pedidos) {
  const lista = avisosShalom.porSuscribir(pedidos, 60);
  let hechas = 0;
  for (const x of lista) {
    const r = await _porLaPuerta("suscribir",
        {orderNumber: x.guia, orderCode: x.codigo});
    if (r && r.ok) {
      await db.doc(SHIP_COL + "/" + x.id).set(
          _conMts({shalomAvisos: avisosShalom.marca(x.guia)}), {merge: true});
      hechas++;
    } else if (r && (r.motivo === "PUERTA_CERRADA" ||
        r.motivo === "APAGADA")) {
      break;
    }
    await new Promise((res) => setTimeout(res, PAUSA_MS));
  }
  return {pendientes: lista.length, hechas: hechas};
}

async function _cancelarSuscripciones(pedidos) {
  const lista = avisosShalom.porCancelar(pedidos, 30);
  let hechas = 0;
  for (const x of lista) {
    const r = await _porLaPuerta("desuscribir",
        {orderNumber: x.guia, orderCode: x.codigo});
    if ((r && r.ok) || (r && r.motivo === "NO_ENCONTRADO")) {
      await db.doc(SHIP_COL + "/" + x.id).set(
          _conMts({shalomAvisos: ""}), {merge: true});
      hechas++;
    } else if (r && (r.motivo === "PUERTA_CERRADA" ||
        r.motivo === "APAGADA")) {
      break;
    }
    await new Promise((res) => setTimeout(res, PAUSA_MS));
  }
  return {pendientes: lista.length, hechas: hechas};
}

function _pinDe(correo, pin, cfgDoc) {
  const ahora = Date.now();
  if (claveRecojo.pinFrenado(_pinFallos.get(correo), ahora)) {
    return "PIN_FRENADO";
  }
  const bueno = String(cfgDoc.statusPin || "").trim() || "1234";
  if (String(pin || "") !== bueno) {
    _pinFallos.set(correo, claveRecojo.anotarFallo(_pinFallos.get(correo),
        ahora));
    return "PIN_MAL";
  }
  _pinFallos.delete(correo);
  return "";
}

async function _registroMasivo(paso) {
  const t0 = Date.now();
  const d = (paso.datos && typeof paso.datos === "object") ? paso.datos : {};
  const correo = String(paso.correo || "");
  const cfgSnap = await db.doc(CFG_DOC).get();
  const cfgDoc = cfgSnap.exists ? cfgSnap.data() : {};

  if (paso.orquestar === "liberarLote") {
    const pid = String(d.pedidoId || "").trim();
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(pid)) {
      return {ok: false, motivo: "SIN_DATO"};
    }
    const mal = _pinDe(correo, d.pin, cfgDoc);
    if (mal) return {ok: false, motivo: mal};
    const ref = db.doc(`${SHIP_COL}/${pid}`);
    const s = await ref.get();
    const p = s.exists ? s.data() : null;
    if (!p || !registroShalom.enLote(p) || registroShalom.estaRegistrado(p)) {
      return {ok: false, motivo: "SIN_CAMBIO"};
    }
    await ref.set(_conMts({shalomLote: null}), {merge: true});
    console.log("liberarLote: pedido", pid);
    return {ok: true};
  }

  const lista = registroMasivo.ids(d.pedidoIds);
  if (!lista.length || lista.length > registroMasivo.MAX) {
    return {ok: false, motivo: "SIN_DATO",
      detalle: "Marca entre 1 y " + registroMasivo.MAX + " pedidos."};
  }
  const cfg = registroShalom.configDe(cfgDoc);
  const simulacro = cfgDoc.shalomRegistroSimulacro !== false;
  const refs = lista.map((id) => db.doc(`${SHIP_COL}/${id}`));
  const leer = (snaps) => snaps.filter((x) => x.exists)
      .map((x) => Object.assign({}, x.data(), {id: x.id}));
  const caja = registroMasivo.cajaGeneral(d.caja);
  const prep = registroMasivo.preparar(leer(await db.getAll(...refs)), cfg,
      caja);
  const vista = (x) => ({id: x.id, nombre: x.nombre, agencia: x.agencia,
    contenido: x.item.content, clave: x.item.clave});

  if (d.confirmar !== true) {
    return {ok: true, simulacro: simulacro, huella: prep.huella, caja: caja,
      listos: prep.listos.map(vista), fuera: prep.fuera};
  }
  if (simulacro) return {ok: false, motivo: "SIMULACRO"};
  const mal = _pinDe(correo, d.pin, cfgDoc);
  if (mal) return {ok: false, motivo: mal};
  if (!prep.listos.length || prep.fuera.length ||
      prep.huella !== String(d.huella || "")) {
    return {ok: false, motivo: "CAMBIO",
      detalle: "Algo cambió desde la revisión. Revisa de nuevo la lista."};
  }

  const loteId = crypto.randomUUID().slice(0, 8);
  const marcaEnvio = registroMasivo.marca(loteId, "enviando", Date.now());
  const tomado = await db.runTransaction(async (tx) => {
    const snaps = await Promise.all(refs.map((r) => tx.get(r)));
    const ok = snaps.every((s) => s.exists &&
      !registroShalom.estaRegistrado(s.data()) &&
      !registroShalom.enLote(s.data()));
    if (!ok) return false;
    refs.forEach((r) => tx.set(r, _conMts({shalomLote: marcaEnvio}),
        {merge: true}));
    return true;
  });
  if (!tomado) {
    return {ok: false, motivo: "CAMBIO",
      detalle: "Otro registro tomó alguno de estos pedidos."};
  }
  console.log("registrarLote:", loteId, prep.listos.length, "pedidos");

  const marcarTodos = async (valor) => {
    const b = db.batch();
    refs.forEach((r) => b.set(r, _conMts({shalomLote: valor}), {merge: true}));
    await b.commit();
  };
  const r = await _porLaPuerta("registerBulk",
      registroMasivo.cuerpoLote(prep.listos, cfg));
  const res = registroMasivo.resultadoLote(r, prep.listos);
  if (res.estado === "fallo") {
    await marcarTodos(null);
    return {ok: false, estado: "fallo", motivo: res.motivo || "RECHAZADO",
      detalle: res.detalle || "", errores: res.errores || []};
  }
  if (res.estado === "duda") {
    await marcarTodos(registroMasivo.marca(loteId, "duda", Date.now()));
    return {ok: false, estado: "duda", motivo: res.motivo || "ERROR_SHALOM",
      detalle: res.detalle || ""};
  }
  await marcarTodos(registroMasivo.marca(loteId, "enviado", Date.now()));

  const campos = {};
  if (Date.now() - t0 < 70000) {
    try {
      const pr = await _porLaPuerta("pendientes", {instanceId: cfg.instanceId});
      const pend = (pr && pr.ok) ? shalomPuerta.listaPendientes(pr.json) : null;
      if (pend) {
        const conocidas = [];
        const q = await db.collection(SHIP_COL).where("shalomGuia", "!=", "")
            .select("shalomGuia").get();
        q.forEach((x) => conocidas.push(x.get("shalomGuia")));
        const hallados = registroMasivo.conciliar(prep.listos, pend, conocidas);
        const ahoraIso = new Date().toISOString();
        const porId = {};
        leer(await db.getAll(...refs)).forEach((p) => {
          porId[p.id] = p;
        });
        const b = db.batch();
        Object.keys(hallados).forEach((id) => {
          const c = registroShalom.deEnvio(hallados[id], ahoraIso, porId[id]);
          c.shalomLote = null;
          campos[id] = c;
          b.set(db.doc(`${SHIP_COL}/${id}`), _conMts(c), {merge: true});
        });
        if (Object.keys(campos).length) await b.commit();
      }
    } catch (e) {
      console.warn("registrarLote: conciliar:", e && e.message);
    }
  }
  try {
    await db.doc(CFG_DOC).set({ts: Date.now(), syncV: SYNC_V}, {merge: true});
  } catch (e) {}
  return {ok: true, estado: "exito", lote: loteId,
    registrados: prep.listos.length, conGuia: Object.keys(campos).length,
    campos: campos,
    porRecuperar: prep.listos.filter((x) => !campos[x.id])
        .map((x) => ({id: x.id, nombre: x.nombre}))};
}

async function _avisosActivos() {
  try {
    const c = await db.doc(WEB_DOC).get();
    return !!(c.exists && c.data().activo === true);
  } catch (e) {
    return false;
  }
}

const _shalomWebhook = onRequest({
  region: "us-central1",
  timeoutSeconds: 30,
  memory: "256MiB",
}, async (req, res) => {
  if (req.method !== "POST") {
    res.status(405).send("no");
    return;
  }

  const firma = avisosShalom.buscarFirma(req.headers);
  const crudo = req.rawBody;
  let v = webhook.verificarFirma(
      firma, crudo, await _secretoWebhook(false), Date.now());
  if (!v.ok && (v.motivo === "FIRMA_INVALIDA" || v.motivo === "SIN_SECRETO")) {
    v = webhook.verificarFirma(
        firma, crudo, await _secretoWebhook(true), Date.now());
  }

  if (!v.ok) {
    _rechazos.n++;
    _rechazos.motivo = v.motivo;
    if (Date.now() - _rechazos.ts > 60000) {
      const n = _rechazos.n;
      _rechazos = {n: 0, ts: Date.now(), motivo: ""};
      try {
        await db.doc(WEB_DOC).set({
          rechazados: FieldValue.increment(n),
          ultimoRechazo: {ts: Date.now(), motivo: v.motivo},
        }, {merge: true});
      } catch (e) {
      }
    }
    res.status(401).send("no");
    return;
  }

  let cuerpo = null;
  try {
    cuerpo = JSON.parse(crudo.toString("utf8"));
  } catch (e) {
    cuerpo = null;
  }
  const id = avisosShalom.idDelEvento(req.headers, cuerpo) ||
    webhook.idDeEvento(firma);
  try {
    await db.doc(WEB_COL + "/" + id).create({recibido: Date.now()});
  } catch (e) {
    res.status(200).send("ok");
    return;
  }
  const aviso = avisosShalom.leer(cuerpo);
  let aplicados = 0;
  try {
    aplicados = await _aplicarAviso(aviso);
  } catch (e) {
    console.error("webhook: no se pudo aplicar:", e && e.message);
  }
  const codigos = webhook.codigos(cuerpo);
  try {
    await db.doc(WEB_COL + "/" + id).set({
      forma: shalomPuerta.forma(cuerpo),
      codigos: codigos,
      aplicados: aplicados,
      bytes: crudo ? crudo.length : 0,
    }, {merge: true});
    await db.doc(WEB_DOC).set({
      recibidos: FieldValue.increment(1),
      aplicados: FieldValue.increment(aplicados),
      ultimo: {ts: Date.now(), codigos: codigos, aplicados: aplicados,
        bytes: crudo ? crudo.length : 0},
    }, {merge: true});
  } catch (e) {
    console.error("webhook: no se pudo anotar el evento:", e);
  }

  console.log("webhook ok", JSON.stringify({id: id, aplicados: aplicados}));
  res.status(200).send("ok");
});

if (WEBHOOK_ACTIVO) exports.shalomWebhook = _shalomWebhook;

const BARRIDO_DOC = "panel/barrido";
const PAUSA_MS = 300;
const TOPE_MS = 450000;
const TOPE_DETALLE = 60;

async function _pedidosParaBarrido() {
  const docs = [];
  const vistos = {};
  const juntar = (snap) => snap.forEach((d) => {
    if (vistos[d.id]) return;
    vistos[d.id] = true;
    docs.push(Object.assign({id: d.id}, d.data()));
  });
  try {
    const [activos, conAvisos] = await Promise.all([
      db.collection(SHIP_COL).where("status", "!=", "FINALIZADO").get(),
      db.collection(SHIP_COL).where("status", "==", "FINALIZADO")
          .where("shalomAvisos", ">", "").get(),
    ]);
    juntar(activos);
    juntar(conAvisos);
    return docs;
  } catch (e) {
    console.warn("barrido: lectura reducida no disponible, se lee todo:",
        e && e.message);
  }
  juntar(await db.collection(SHIP_COL).get());
  return docs;
}

async function _correrBarrido(forzado) {
  const arranque = Date.now();

  let cfg = {};
  try {
    const snap = await db.doc(CFG_DOC).get();
    cfg = (snap.exists && snap.data()) || {};
  } catch (e) {
    console.error("barrido: no se pudo leer la configuracion:", e);
    return null;
  }
  const b = (cfg.config && cfg.config.barrido) || {};
  if (b.activo === false) return null;
  const horas = barrido.parseHoras(b.horas);
  const ahoraLocal = barrido.horaLocal(new Date());
  if (!forzado && !barrido.tocaAhora(horas, ahoraLocal)) return null;

  const modo = String(b.modo || etiquetas.MODOS.SEMI);

  let docs = [];
  try {
    docs = await _pedidosParaBarrido();
  } catch (e) {
    console.error("barrido: no se pudieron leer los pedidos:", e);
    return null;
  }
  const porId = {};
  docs.forEach((d) => {
    porId[d.id] = d;
  });
  const sel = barrido.aConsultar(docs, arranque);

  const escrituras = [];
  const detalle = [];
  let consultadas = 0; let fallidas = 0; let cortado = "";
  const memoPend = {};
  const memoPro = {};
  let porPro = 0;
  let porDejar = 0;
  const motivos = {};
  const respuestas = {};
  const lotes = shalomPuerta.prepararLote(sel.consultar.map((x) =>
    ({orderNumber: x.guia, orderCode: x.codigo})));
  for (let li = 0; li < lotes.length; li++) {
    if (Date.now() - arranque + shalomPuerta.esperaDe("trackLote") > TOPE_MS) {
      cortado = "se acabo el tiempo";
      break;
    }
    const rl = await _porLaPuerta("trackLote", {envios: lotes[li]});
    const partes = rl && rl.ok ? shalomPuerta.partirLote(rl.json, lotes[li]) :
      lotes[li].map(() => ({ok: false, motivo: (rl && rl.motivo) ||
        "ERROR_SHALOM", http: rl && rl.http}));
    lotes[li].forEach((e, k) => {
      respuestas[e.numero + "|" + e.codigo] = partes[k];
    });
    if (rl && (rl.motivo === "PUERTA_CERRADA" || rl.motivo === "APAGADA")) {
      cortado = rl.motivo;
      break;
    }
    if (li < lotes.length - 1) {
      await new Promise((res) => setTimeout(res, PAUSA_MS));
    }
  }
  for (const item of sel.consultar) {
    const clave = String(item.guia || "").replace(/\D/g, "") + "|" +
      String(item.codigo || "").trim().toUpperCase();
    const r = respuestas[clave] || {ok: false, motivo: cortado ?
      "SIN_CONSULTAR" : "SIN_DATO"};
    if (r.motivo === "SIN_CONSULTAR") continue;
    consultadas++;
    const pro = (!r.ok && r.motivo === "SHALOM_SIN_RESPUESTA") ?
      await _seguimientoPro(item.guia, memoPro) : null;
    const sinRastro = !r.ok && r.motivo === "NO_ENCONTRADO";
    if (sinRastro && (item.porDejar ||
        await _esPendiente(item.guia, memoPend) === true)) {
      porDejar++;
      continue;
    }
    if (sinRastro && item.conMovimiento) await _contarFalloDeServicio();
    if (!r.ok && !pro) {
      fallidas++;
      const m = r.motivo || "DESCONOCIDO";
      motivos[m] = (motivos[m] || 0) + 1;
      continue;
    }
    if (pro) porPro++;
    const traducido = pro || shalomPuerta.traducir("track", r.json);
    if (!traducido.ok && traducido.motivo === "SOLO_REGISTRADO") porDejar++;
    const cambios = barrido.cambiosDe(porId[item.id], traducido, modo);
    if (cambios) {
      escrituras.push({id: item.id, campos: cambios.campos});
      if (detalle.length < TOPE_DETALLE) {
        detalle.push({
          nombre: item.nombre, guia: item.guia,
          de: porId[item.id].status || "",
          a: cambios.etiqueta || porId[item.id].status || "",
          shalom: traducido.estado,
          movio: !!cambios.etiqueta,
        });
      }
    }
  }

  let suscripcion = null;
  if (await _avisosActivos()) {
    try {
      suscripcion = await _suscribirGuias(docs);
    } catch (e) {
      console.warn("barrido: suscripciones:", e && e.message);
    }
  }

  let cancelacion = null;
  if (!cortado && Date.now() - arranque < TOPE_MS - 60000) {
    try {
      cancelacion = await _cancelarSuscripciones(docs);
    } catch (e) {
      console.warn("barrido: cancelar suscripciones:", e && e.message);
    }
  }

  let escritas = 0;
  if (escrituras.length) {
    for (let i = 0; i < escrituras.length; i += 400) {
      const lote = db.batch();
      escrituras.slice(i, i + 400).forEach((w) => {
        lote.set(db.doc(SHIP_COL + "/" + w.id), _conMts(w.campos),
            {merge: true});
      });
      try {
        await lote.commit();
        escritas += Math.min(400, escrituras.length - i);
      } catch (e) {
        console.error("barrido: fallo una tanda de escritura:", e);
      }
    }
    try {
      await db.doc(CFG_DOC).set({ts: Date.now(), syncV: SYNC_V},
          {merge: true});
    } catch (e) {}
  } else {
    try {
      await db.doc(CFG_DOC).set({syncV: SYNC_V}, {merge: true});
    } catch (e) {}
  }

  let tickets = 0;
  escrituras.forEach((w) => {
    if (porId[w.id]) Object.assign(porId[w.id], w.campos);
  });
  for (const p of ticketAuto.elegir(docs, Date.now())) {
    if (Date.now() - arranque > TOPE_MS - 90000) break;
    try {
      const rt = await _ticketAuto(p.id);
      if (rt && rt.ok) tickets++;
    } catch (e) {
      console.warn("ticketAuto barrido:", e && e.message);
    }
  }

  const informe = {
    ts: Date.now(), hora: ahoraLocal, forzado: !!forzado, tickets: tickets,
    modo: modo,
    candidatos: sel.consultar.length, consultadas: consultadas,
    fallidas: fallidas, motivos: motivos, porDejar: porDejar, porPro: porPro,
    suscritas: suscripcion ? suscripcion.hechas : 0,
    canceladas: cancelacion ? cancelacion.hechas : 0,
    conCambio: escrituras.length, escritas: escritas,
    movidas: escrituras.filter((w) => w.campos.status).length,
    saltados: sel.saltados, guiasMalas: sel.guiasMalas.slice(0, 20),
    cortado: cortado, duracionMs: Date.now() - arranque,
    detalle: detalle,
  };
  try {
    await db.doc(BARRIDO_DOC).set({ultima: informe}, {merge: true});
  } catch (e) {
    console.error("barrido: no se pudo guardar el informe:", e);
  }
  console.log("barrido", JSON.stringify({
    hora: ahoraLocal, consultadas, conCambio: escrituras.length,
    escritas, cortado, forzado: !!forzado,
  }));
  return informe;
}

exports.limpiezaCuentas = onSchedule({
  schedule: "every 30 minutes",
  region: "us-central1",
  timeoutSeconds: 120,
  retryCount: 0,
}, async () => {
  const r = await cuentasPermitidas.limpiar(getAuth(), ADMINS, async (n) => {
    await db.doc("panel/seguridad").set({
      cuentasBorradas: FieldValue.increment(n), ultimaLimpieza: Date.now(),
    }, {merge: true});
  });
  console.log("limpiezaCuentas:", JSON.stringify(r));
});

exports.limpiezaLapidas = onSchedule({
  schedule: "17 3 * * *",
  timeZone: barrido.ZONA,
  region: "us-central1",
  timeoutSeconds: 300,
  retryCount: 0,
}, async () => {
  const r = await limpieza.limpiarLapidas(db, Date.now(),
      (ms) => Timestamp.fromMillis(ms));
  console.log("limpiezaLapidas:", JSON.stringify(r));
  const p = await limpieza.limpiarPapelera(db, Date.now());
  console.log("limpiezaPapelera:", JSON.stringify(p));
});

exports.avisosClientes = onSchedule({
  schedule: "*/2 * * * *",
  timeZone: barrido.ZONA,
  region: "us-central1",
  timeoutSeconds: 120,
  retryCount: 0,
}, async () => {
  const r = await revisarAvisos(Date.now());
  if (r.revisados) console.log("avisosClientes:", JSON.stringify(r));
});

exports.barridoShalom = onSchedule({
  schedule: "*/30 * * * *",
  timeZone: barrido.ZONA,
  region: "us-central1",
  secrets: [SHALOM_API_KEY],
  timeoutSeconds: 540,
  memory: "512MiB",
  retryCount: 0,
}, async () => {
  await _correrBarrido(false);
});

exports.barridoAhora = onRequest({
  region: "us-central1",
  secrets: [SHALOM_API_KEY],
  timeoutSeconds: 540,
  memory: "512MiB",
}, async (req, res) => {
  setCORS(req, res);
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ok: false, motivo: "NO_PERMITIDO"});
    return;
  }
  const authz = req.get("Authorization") || "";
  const bearer = authz.match(/^Bearer\s+(.+)$/i);
  if (!bearer) {
    res.status(401).json({ok: false, motivo: "SIN_SESION"});
    return;
  }
  let tok;
  try {
    tok = await getAuth().verifyIdToken(bearer[1]);
  } catch (e) {
    res.status(401).json({ok: false, motivo: "SIN_SESION"});
    return;
  }
  if (!shalomPuerta.esAdminDe(tok, ADMINS)) {
    res.status(403).json({ok: false, motivo: "SIN_PERMISO"});
    return;
  }
  try {
    const informe = await _correrBarrido(true);
    if (!informe) {
      res.status(200).json({ok: false, motivo: "BARRIDO_APAGADO"});
      return;
    }
    res.status(200).json({ok: true, informe: informe});
  } catch (e) {
    console.error("barridoAhora error:", e);
    res.status(200).json({ok: false, motivo: "ERROR_SHALOM",
      detalle: shalomPuerta.sanear(e && e.message)});
  }
});

async function _adminDe(req, res) {
  const bearer = (req.get("Authorization") || "").match(/^Bearer\s+(.+)$/i);
  let tok = null;
  try {
    tok = bearer ? await getAuth().verifyIdToken(bearer[1]) : null;
  } catch (e) {}
  if (!tok) {
    res.status(401).json({ok: false, motivo: "SIN_SESION"});
    return false;
  }
  if (!shalomPuerta.esAdminDe(tok, ADMINS)) {
    res.status(403).json({ok: false, motivo: "SIN_PERMISO"});
    return false;
  }
  return true;
}

let _corsListo = false;
async function _corsCatalogo() {
  if (_corsListo) return;
  try {
    await getStorage().bucket().setCorsConfiguration([{
      origin: ALLOWED_ORIGINS,
      method: ["GET", "HEAD"],
      responseHeader: ["Content-Type"],
      maxAgeSeconds: 3600,
    }]);
    _corsListo = true;
  } catch (e) {
    console.error("cors catalogo:", e && e.message);
  }
}

exports.catalogoFotos = onRequest({
  region: "us-central1",
  timeoutSeconds: 180,
  memory: "512MiB",
  maxInstances: 2,
}, async (req, res) => {
  setCORS(req, res);
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ok: false, motivo: "NO_PERMITIDO"});
    return;
  }
  if (!(await _adminDe(req, res))) return;
  try {
    await _corsCatalogo();
    if (req.body && req.body.cors === true) {
      res.status(200).json({ok: true});
      return;
    }
    if (req.body && Array.isArray(req.body.cache)) {
      const bucket = getStorage().bucket();
      const rutas = req.body.cache.slice(0, 4).map((u) =>
        catalogoFotos.rutaDe("/o/" + encodeURIComponent(String(u || ""))))
          .filter(Boolean);
      await Promise.all(rutas.map((r) => bucket.file(r)
          .setMetadata({cacheControl: _CACHE_FOTO}).catch(() => null)));
      res.status(200).json({ok: true, n: rutas.length});
      return;
    }
    if (req.body && req.body.optimizar === true) {
      res.status(200).json(await _optimizarFotos());
      return;
    }
    if (req.body && req.body.reparar === true) {
      const [archivos] = await getStorage().bucket()
          .getFiles({prefix: "catalogo/img/"});
      const hay = new Set(archivos.map((f) => f.name));
      const fotosDoc = db.doc("panel/catalogoFotos");
      const snap = await fotosDoc.get();
      const mapa = (snap.exists && snap.data().m) || {};
      const r = catalogoFotos.reparar(mapa, (ruta) => hay.has(ruta));
      const cods = Object.keys(r.cambios);
      for (let i = 0; i < cods.length; i += 200) {
        const args = [];
        cods.slice(i, i + 200).forEach((c) => args.push(new FieldPath("m", c),
            r.cambios[c] === null ? FieldValue.delete() : r.cambios[c]));
        args.push("ts", Date.now());
        await fotosDoc.update(...args);
      }
      res.status(200).json({ok: true, quitadas: r.quitadas,
        arregladas: r.arregladas, cambios: r.cambios});
      return;
    }
    if (req.body && req.body.borrar === true) {
      const bucket = getStorage().bucket();
      const [archivos] = await bucket.getFiles({prefix: "catalogo/img/"});
      const deSafari = archivos.filter((f) =>
        catalogoFotos.FOTO_SAFARI.test(f.name));
      for (let i = 0; i < deSafari.length; i += 50) {
        await Promise.all(deSafari.slice(i, i + 50)
            .map((f) => f.delete().catch(() => null)));
      }
      await db.doc("panel/catalogoFotos").set({m: {}, ts: Date.now()});
      res.status(200).json({ok: true, borradas: deSafari.length});
      return;
    }
    const cods = req.body && Array.isArray(req.body.codigos) ?
      req.body.codigos.slice(0, 200) : [];
    const fotosDoc = db.doc("panel/catalogoFotos");
    const snap = await fotosDoc.get();
    const mapa = (snap.exists && snap.data().m) || {};
    const bucket = getStorage().bucket();
    const r = await catalogoFotos.procesar({
      codigos: cods,
      mapa: mapa,
      fetch: (u, o) => fetch(u, o),
      pausa: (ms) => new Promise((ok) => setTimeout(ok, ms)),
      achicar: catalogoFotos.achicar,
      guardar: async (ruta, buf, tipo) => {
        await bucket.file(ruta).save(buf, {resumable: false, metadata: {
          contentType: tipo, cacheControl: _CACHE_FOTO}});
        return "https://firebasestorage.googleapis.com/v0/b/" + bucket.name +
          "/o/" + encodeURIComponent(ruta) + "?alt=media&v=" +
          Date.now().toString(36);
      },
    });
    if (r.n) await fotosDoc.set({m: r.hechos, ts: Date.now()}, {merge: true});
    res.status(200).json({ok: true, hechos: r.hechos, n: r.n,
      faltan: catalogoFotos.pendientes(cods, Object.assign({}, mapa, r.hechos),
          Date.now()).length});
  } catch (e) {
    console.error("catalogoFotos:", e && e.message);
    res.status(200).json({ok: false, motivo: "ERROR"});
  }
});

const _CACHE_FOTO = "public, max-age=31536000, immutable";

async function _optimizarFotos() {
  const fotosDoc = db.doc("panel/catalogoFotos");
  const snap = await fotosDoc.get();
  const mapa = (snap.exists && snap.data().m) || {};
  const lista = catalogoFotos.porOptimizar(mapa);
  const bucket = getStorage().bucket();
  const hechos = {};
  let antes = 0;
  let despues = 0;
  for (const c of lista) {
    const e = mapa[c];
    const nuevo = Object.assign({}, e, {z: 1, ts: Date.now()});
    for (const tipo of ["t", "m"]) {
      const ruta = catalogoFotos.rutaDe(e[tipo]);
      if (!ruta) continue;
      try {
        const [buf] = await bucket.file(ruta).download();
        const l = await catalogoFotos.liviana(buf, tipo);
        if (!l) continue;
        const destino = "catalogo/img/" + c + "-" + tipo + ".webp";
        await bucket.file(destino).save(l.buf, {resumable: false,
          metadata: {contentType: "image/webp", cacheControl: _CACHE_FOTO}});
        nuevo[tipo] = "https://firebasestorage.googleapis.com/v0/b/" +
          bucket.name + "/o/" + encodeURIComponent(destino) +
          "?alt=media&v=" + Date.now().toString(36);
        antes += buf.length;
        despues += l.buf.length;
      } catch (err) {}
    }
    hechos[c] = nuevo;
  }
  const cods = Object.keys(hechos);
  if (cods.length) {
    const args = [];
    cods.forEach((c) => args.push(new FieldPath("m", c), hechos[c]));
    args.push("ts", Date.now());
    await fotosDoc.update(...args);
  }
  const quedan = catalogoFotos.porOptimizar(Object.assign({}, mapa, hechos),
      100000).length;
  return {ok: true, hechos: hechos, n: cods.length, quedan: quedan,
    antes: antes, despues: despues};
}

async function _fichasMarcar(cambios) {
  const d = db.doc("panel/catalogoFichas");
  const cods = Object.keys(cambios);
  if (!cods.length) return;
  const args = [];
  cods.forEach((c) => args.push(new FieldPath("m", c), cambios[c]));
  args.push("ts", Date.now());
  try {
    await d.update(...args);
  } catch (e) {
    if (e && (e.code === 5 || /NOT_FOUND/i.test(String(e.message)))) {
      await d.set({m: cambios, ts: Date.now()}, {merge: true});
    } else {
      throw e;
    }
  }
}

async function _fichaGuardar(ruta, ficha) {
  if (!catalogoFichas.RUTA.test(ruta)) throw new Error("ruta");
  await getStorage().bucket().file(ruta).save(JSON.stringify(ficha), {
    resumable: false, metadata: {contentType: "application/json",
      cacheControl: "public, max-age=86400"}});
}

exports.catalogoFichas = onRequest({
  region: "us-central1",
  timeoutSeconds: 300,
  memory: "512MiB",
  maxInstances: 2,
}, async (req, res) => {
  setCORS(req, res);
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ok: false, motivo: "NO_PERMITIDO"});
    return;
  }
  if (!(await _adminDe(req, res))) return;
  const b = req.body || {};
  const bucket = getStorage().bucket();
  try {
    if (typeof b.ver === "string") {
      const c = catalogoFotos.codigo(b.ver);
      if (!c) throw new Error("codigo");
      const [hay] = await bucket.file("catalogo/fichas/" + c + ".json")
          .exists();
      let ficha = null;
      if (hay) {
        const [buf] = await bucket.file("catalogo/fichas/" + c + ".json")
            .download();
        ficha = catalogoFichas.limpiar(JSON.parse(buf.toString("utf8")), c,
            "safari");
      }
      res.status(200).json({ok: true, ficha: ficha});
      return;
    }
    if (b.guardar && typeof b.guardar === "object") {
      const c = catalogoFotos.codigo(b.guardar.c);
      if (!c) throw new Error("codigo");
      const ahora = Date.now();
      const ficha = catalogoFichas.limpiar(b.guardar.f, c, "manual", ahora);
      if (catalogoFichas.vacia(ficha)) throw new Error("vacia");
      await _fichaGuardar("catalogo/fichas/" + c + ".json", ficha);
      const e = Object.assign({f: ahora, ed: 1},
          catalogoFichas.resumen(ficha));
      await _fichasMarcar({[c]: e});
      res.status(200).json({ok: true, hecho: e, ficha: ficha});
      return;
    }
    if (b.copiar && typeof b.copiar === "object") {
      const de = catalogoFotos.codigo(b.copiar.de);
      const a = catalogoFotos.codigo(b.copiar.a);
      if (!de || !a || de === a) throw new Error("codigo");
      const [buf] = await bucket.file("catalogo/fichas/" + de + ".json")
          .download();
      const ahora = Date.now();
      const ficha = catalogoFichas.limpiar(JSON.parse(buf.toString("utf8")),
          a, "manual", ahora);
      if (catalogoFichas.vacia(ficha)) throw new Error("vacia");
      await _fichaGuardar("catalogo/fichas/" + a + ".json", ficha);
      const e = Object.assign({f: ahora, ed: 1, cp: de},
          catalogoFichas.resumen(ficha));
      await _fichasMarcar({[a]: e});
      res.status(200).json({ok: true, hecho: e, ficha: ficha});
      return;
    }
    if (typeof b.quitar === "string") {
      const c = catalogoFotos.codigo(b.quitar);
      if (!c) throw new Error("codigo");
      await bucket.file("catalogo/fichas/" + c + ".json").delete()
          .catch(() => null);
      const e = {q: Date.now()};
      await _fichasMarcar({[c]: e});
      res.status(200).json({ok: true, hecho: e});
      return;
    }
    const fichasDoc = db.doc("panel/catalogoFichas");
    if (b.recalcular === true) {
      const snap = await fichasDoc.get();
      const mapa = (snap.exists && snap.data().m) || {};
      const [archivos] = await bucket.getFiles({prefix: "catalogo/fichas/"});
      const lista = archivos.filter((f) => catalogoFichas.RUTA.test(f.name));
      const cambios = {};
      for (let i = 0; i < lista.length; i += 20) {
        await Promise.all(lista.slice(i, i + 20).map(async (f) => {
          const c = f.name.slice(16, -5);
          if (!mapa[c] || !mapa[c].f) return;
          try {
            const [buf] = await f.download();
            const ficha = catalogoFichas.limpiar(JSON.parse(
                buf.toString("utf8")), c, "safari");
            const e = Object.assign({}, mapa[c],
                catalogoFichas.resumen(ficha));
            if (!e.rv) delete e.rv;
            cambios[c] = e;
          } catch (e) {}
        }));
      }
      const cods = Object.keys(cambios);
      for (let i = 0; i < cods.length; i += 400) {
        const parte = {};
        cods.slice(i, i + 400).forEach((c) => {
          parte[c] = cambios[c];
        });
        await _fichasMarcar(parte);
      }
      res.status(200).json({ok: true, hechos: cambios});
      return;
    }
    if (b.borrar === true) {
      const snap = await fichasDoc.get();
      const mapa = (snap.exists && snap.data().m) || {};
      const quedan = {};
      Object.keys(mapa).forEach((c) => {
        if (mapa[c] && mapa[c].ed) quedan[c] = mapa[c];
      });
      const [archivos] = await bucket.getFiles({prefix: "catalogo/fichas/"});
      const deSafari = archivos.filter((f) =>
        catalogoFichas.RUTA.test(f.name) &&
        !quedan[f.name.slice(16, -5)]);
      for (let i = 0; i < deSafari.length; i += 50) {
        await Promise.all(deSafari.slice(i, i + 50)
            .map((f) => f.delete().catch(() => null)));
      }
      await fichasDoc.set({m: quedan, ts: Date.now()});
      res.status(200).json({ok: true, borradas: deSafari.length,
        conservadas: Object.keys(quedan).length});
      return;
    }
    const cods = Array.isArray(b.codigos) ? b.codigos.slice(0, 200) : [];
    const forzar = typeof b.forzar === "string" ? b.forzar : "";
    const snap = await fichasDoc.get();
    const mapa = (snap.exists && snap.data().m) || {};
    const r = await catalogoFichas.procesar({
      codigos: cods,
      forzar: forzar,
      mapa: mapa,
      fetch: (u, o) => fetch(u, o),
      pausa: (ms) => new Promise((ok) => setTimeout(ok, ms)),
      guardar: _fichaGuardar,
    });
    if (forzar) {
      Object.keys(r.hechos).forEach((c) => {
        if (!r.hechos[c].f) delete r.hechos[c];
      });
    }
    await _fichasMarcar(r.hechos);
    res.status(200).json({ok: true, hechos: r.hechos, n: r.n,
      faltan: catalogoFichas.pendientes(cods,
          Object.assign({}, mapa, r.hechos), Date.now()).length});
  } catch (e) {
    console.error("catalogoFichas:", e && e.message);
    res.status(200).json({ok: false, motivo: "ERROR"});
  }
});

const _catalogoMemo = new Map();

let _fotosMemo = {t: 0, m: null};
async function _fotosMapa() {
  const ahora = Date.now();
  if (_fotosMemo.m && ahora - _fotosMemo.t < 60000) return _fotosMemo.m;
  try {
    const snap = await db.doc("panel/catalogoFotos").get();
    _fotosMemo = {t: ahora, m: (snap.exists && snap.data().m) || {}};
  } catch (e) {
    _fotosMemo = {t: ahora, m: _fotosMemo.m || {}};
  }
  return _fotosMemo.m;
}

function _conEstrellas(cuerpo, ops, mapa) {
  try {
    const j = JSON.parse(cuerpo);
    if (mapa) catalogoFotos.fotosAlDia(j, mapa);
    if ("pg" in j) {
      const pg = tiendaPagos.limpiar(j.pg);
      if (pg) j.pg = pg;
      else delete j.pg;
    }
    if (ops && ops.total > 0 && ops.promedio > 0) {
      j.op = {pr: ops.promedio, n: ops.total};
    }
    return JSON.stringify(j);
  } catch (e) {
    return cuerpo;
  }
}

const _imgLimite = imagenes.limitador(240, 60000);

exports.imagen = onRequest({
  region: "us-central1",
  memory: "512MiB",
  timeoutSeconds: 30,
  maxInstances: 5,
  concurrency: 8,
}, async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("X-Content-Type-Options", "nosniff");
  const corto = () =>
    res.set("Cache-Control", "public, max-age=60, s-maxage=60");
  if (req.method !== "GET" && req.method !== "HEAD") {
    corto();
    res.status(405).send("");
    return;
  }
  const r = imagenes.leerRuta(req.path);
  if (!r) {
    corto();
    res.status(404).send("");
    return;
  }
  if (!_imgLimite(_texto(req.ip) || "x")) {
    res.set("Cache-Control", "no-store");
    res.status(429).send("");
    return;
  }
  try {
    const [buf] = await getStorage().bucket()
        .file("catalogo/img/" + r.archivo).download();
    const out = await imagenes.armar(buf, r.ancho, r.formato);
    res.set("Content-Type", imagenes.TIPOS[r.formato]);
    res.set("Cache-Control",
        "public, max-age=31536000, s-maxage=31536000, immutable");
    res.status(200).send(out);
  } catch (e) {
    corto();
    res.status(404).send("");
  }
});

exports.catalogoPublico = onRequest({
  region: "us-central1",
  maxInstances: 3,
  memory: "256MiB",
  timeoutSeconds: 15,
}, async (req, res) => {
  setCORS(req, res);
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }
  if (req.method !== "GET") {
    res.status(405).json({ok: false});
    return;
  }
  if (await _cerradoPublico(req, res)) return;
  const slug = _texto(req.query.c);
  if (!tiendaSala.salaValida(slug)) {
    res.status(400).json({ok: false});
    return;
  }
  if (!(await checkRateLimit("catalogoPublico", req))) {
    res.status(429).json({ok: false});
    return;
  }
  const ahora = Date.now();
  let memo = _catalogoMemo.get(slug);
  if (!memo || ahora - memo.t > 60000) {
    try {
      const [buf] = await getStorage().bucket()
          .file("catalogo/" + slug + ".json").download();
      memo = {t: ahora, cuerpo: _conEstrellas(buf.toString("utf8"),
          await _opinionesPublicas().catch(() => null),
          await _fotosMapa())};
    } catch (e) {
      memo = {t: ahora, cuerpo: ""};
    }
    if (_catalogoMemo.size > 50) _catalogoMemo.clear();
    _catalogoMemo.set(slug, memo);
  }
  if (!memo.cuerpo) {
    res.status(404).json({ok: false});
    return;
  }
  res.set("Cache-Control", "public, max-age=60, s-maxage=60");
  res.set("Content-Type", "application/json; charset=utf-8");
  res.set("Vary", "Accept-Encoding");
  const envio = comprimir.servir(memo, req.headers["accept-encoding"]);
  if (envio.tipo) res.set("Content-Encoding", envio.tipo);
  res.status(200).send(envio.cuerpo);
});

const _salaEstado = tiendaSala.crear();

exports.tiendaSala = onRequest({
  region: "us-central1",
  maxInstances: 1,
  concurrency: 500,
  memory: "256MiB",
  timeoutSeconds: 10,
}, async (req, res) => {
  setCORS(req, res);
  res.set("Cache-Control", "no-store");
  if (req.method === "OPTIONS") {
    res.status(204).send("");
    return;
  }
  if (req.method !== "POST") {
    res.status(405).json({ok: false});
    return;
  }
  if (await _cerradoPublico(req, res)) return;
  if ((req.rawBody ? req.rawBody.length : 0) > 2048) {
    res.status(413).json({ok: false});
    return;
  }
  if (!(await checkRateLimit("tiendaSala", req))) {
    res.status(429).json({ok: false, motivo: "rate_limited"});
    return;
  }
  const r = tiendaSala.latido(_salaEstado, _cuerpoJson(req), Date.now());
  res.status(r.ok ? 200 : 400).json(r);
});

exports.shalomPuerta = onRequest(
    {region: "us-central1", secrets: [SHALOM_API_KEY], timeoutSeconds: 300},
    async (req, res) => {
      setCORS(req, res);
      if (req.method === "OPTIONS") {
        res.status(204).send("");
        return;
      }

      const paso = await shalomPuerta.barreras({
        metodo: req.method,
        authorization: req.get("Authorization"),
        cuerpo: req.body,
      }, {
        verificar: (t) => getAuth().verifyIdToken(t),
        admins: ADMINS,
      });
      if (paso.corte) {
        res.status(paso.corte.http)
            .json({ok: false, motivo: paso.corte.motivo});
        return;
      }
      if (paso.orquestar === "registrarEnvio" ||
          paso.orquestar === "recuperarEnvio") {
        try {
          const cfgSnap = await db.doc(CFG_DOC).get();
          const cfgDoc = cfgSnap.exists ? cfgSnap.data() : {};
          const pid = String((paso.datos && paso.datos.pedidoId) || "").trim();
          const ref = db.doc(`${SHIP_COL}/${pid}`);
          const depsReg = {
            leerPedido: async () => {
              if (enlace.tipoDe(pid) === "invalido") return null;
              const s2 = await ref.get();
              return s2.exists ? s2.data() : null;
            },
            leerConfig: async () => registroShalom.configDe(cfgDoc),
            llamar: (c) => _porLaPuerta("register", c),
            pendientes: async () => {
              const pr = await _porLaPuerta("pendientes", {
                instanceId: (cfgDoc.shalomInstancia &&
                  cfgDoc.shalomInstancia.id) || ""});
              return (pr && pr.ok) ? shalomPuerta.listaPendientes(pr.json) :
                null;
            },
            borrarPendiente: (guia) => shalomPuerta.borrarSeguro(
                (c) => _porLaPuerta("borrarPendiente", c),
                (cfgDoc.shalomInstancia && cfgDoc.shalomInstancia.id) || "",
                guia),
            guardar: (campos) => ref.set(_conMts(campos), {merge: true}),
            rastrear: async (guia, codigo) => {
              const rt = await _porLaPuerta("track",
                  {orderNumber: guia, orderCode: codigo || ""});
              if (!rt || !rt.ok) {
                return {ok: false, motivo: (rt && rt.motivo) || "SIN_RED"};
              }
              return shalomPuerta.traducir("track", rt.json);
            },
          };
          const salida2 = paso.orquestar === "recuperarEnvio" ?
            await registroShalom.recuperarEnvio(paso.datos, depsReg) :
            await registroShalom.orquestar(paso.datos, depsReg,
                {simulacro: cfgDoc.shalomRegistroSimulacro !== false});
          res.status(200).json(salida2);
        } catch (e) {
          console.error("registrarEnvio:", e);
          res.status(200).json({ok: false, estado: "duda",
            motivo: "ERROR_SHALOM",
            detalle: "Algo se rompio a mitad y NO SABEMOS si el envio llego " +
              "a crearse. Verifica en pro.shalom.pe antes de reintentar."});
        }
        return;
      }

      if (paso.orquestar === "activarAvisos") {
        try {
          const url = await _urlAvisos();
          const r = await _porLaPuerta("avisosConfigurar",
              {url: url, rotateSecret: true});
          const w = r && r.ok && r.json && r.json.webhook;
          const secreto = String((w && w.secret) || "").trim();
          if (!secreto) {
            res.status(200).json({ok: false,
              motivo: (r && !r.ok && r.motivo) || "FORMATO_DESCONOCIDO",
              detalle: "Shalom no devolvió el secreto de firma."});
            return;
          }
          await _escribirSecreto(SECRETO_AVISOS, secreto);
          _secretoAvisos = {v: secreto, ts: Date.now()};
          await db.doc(WEB_DOC).set({activo: true, desde: Date.now()},
              {merge: true});
          const abiertos = [];
          const q = await db.collection(SHIP_COL)
              .where("status", "!=", "FINALIZADO").get();
          q.forEach((d) => abiertos.push(Object.assign({id: d.id}, d.data())));
          const sus = await _suscribirGuias(abiertos);
          res.status(200).json({ok: true, suscritas: sus.hechas,
            pendientes: sus.pendientes});
        } catch (e) {
          console.error("activarAvisos:", e && e.message);
          const permiso = /permission|denied|forbidden|403/i
              .test(String((e && e.message) || ""));
          res.status(200).json({ok: false,
            motivo: permiso ? "SIN_PERMISO_SECRETOS" : "ERROR_SHALOM",
            detalle: permiso ? "La función no puede guardar el secreto." :
              "No se pudieron activar los avisos. Intenta en un momento."});
        }
        return;
      }

      if (paso.orquestar === "jalarTicket") {
        try {
          const pid = String((paso.datos && paso.datos.pedidoId) || "").trim();
          const salida4 = await ticketShalom.jalar(paso.datos,
              _depsTicket(pid));
          res.status(200).json(salida4);
        } catch (e) {
          console.error("jalarTicket:", e);
          res.status(200).json({ok: false, motivo: "ERROR_SHALOM",
            detalle: "No se pudo guardar el ticket. Intenta de nuevo."});
        }
        return;
      }

      if (paso.orquestar === "imprimirLote") {
        try {
          const d7 = (paso.datos && typeof paso.datos === "object") ?
            paso.datos : {};
          const lista7 = loteDocs.ids(d7.pedidoIds);
          const tipo7 = loteDocs.tipoDe(d7.tipo);
          const max7 = loteDocs.maxDe(tipo7);
          if (!lista7.length || lista7.length > max7) {
            res.status(200).json({ok: false, motivo: "SIN_DATO",
              detalle: "Marca entre 1 y " + max7 + " pedidos."});
            return;
          }
          const snaps7 = await db.getAll(...lista7.map((id) =>
            db.doc(`${SHIP_COL}/${id}`)));
          const prep7 = loteDocs.preparar(snaps7.filter((x) => x.exists)
              .map((x) => x.data()));
          if (!prep7.guias.length) {
            res.status(200).json({ok: false, motivo: "SIN_GUIAS",
              sinGuia: prep7.sinGuia, noShalom: prep7.noShalom});
            return;
          }
          const c7 = await db.doc(CFG_DOC).get();
          const cfg7 = c7.exists ? c7.data() : {};
          const inst7 = (cfg7.shalomInstancia && cfg7.shalomInstancia.id) || "";
          const r7 = await _lotePorLaPuerta({instanceId: inst7,
            guias: prep7.guias}, tipo7);
          if (!r7 || !r7.ok) {
            res.status(200).json({ok: false,
              motivo: (r7 && r7.motivo) || "ERROR_SHALOM",
              detalle: (r7 && r7.detalle) || "", http: r7 && r7.http,
              sinGuia: prep7.sinGuia, noShalom: prep7.noShalom});
            return;
          }
          const url7 = await _subirAlBucket(loteDocs.rutaPdf(tipo7, Date.now(),
              crypto.randomUUID()), r7.bytes, "application/pdf");
          res.status(200).json({ok: true, tipo: tipo7, url: url7,
            guias: prep7.guias.length, resumen: r7.resumen,
            sinGuia: prep7.sinGuia, noShalom: prep7.noShalom});
        } catch (e) {
          console.error("imprimirLote:", e && e.message);
          res.status(200).json({ok: false, motivo: "ERROR_SHALOM",
            detalle: "No se pudo armar el PDF. Intenta de nuevo."});
        }
        return;
      }

      if (paso.orquestar === "cotizar") {
        try {
          const d8 = (paso.datos && typeof paso.datos === "object") ?
            paso.datos : {};
          const destino8 = parseInt(d8.destino, 10);
          const c8 = await db.doc(CFG_DOC).get();
          const cfg8 = c8.exists ? c8.data() : {};
          const origen8 = parseInt((cfg8.agenciaOrigen &&
            cfg8.agenciaOrigen.agenciaId) || "", 10);
          const inst8 = (cfg8.shalomInstancia && cfg8.shalomInstancia.id) || "";
          if (!(destino8 > 0) || !(origen8 > 0)) {
            res.status(200).json({ok: false, motivo: "SIN_DATO",
              detalle: !(origen8 > 0) ? "Falta tu agencia de origen en " +
                "Configuración." : "Elige la agencia de destino."});
            return;
          }
          if (!inst8) {
            res.status(200).json({ok: false, motivo: "SIN_INSTANCIA"});
            return;
          }
          const llave8 = origen8 + "-" + destino8;
          const memo8 = _tarifas.get(llave8);
          if (memo8 && Date.now() - memo8.ts < TARIFAS_MS) {
            res.status(200).json({ok: true, tarifas: memo8.tarifas,
              origen: origen8, destino: destino8, memo: true});
            return;
          }
          const r8 = await _porLaPuerta("quote", {instanceId: inst8,
            origen: origen8, destino: destino8});
          if (!r8 || !r8.ok) {
            res.status(200).json({ok: false,
              motivo: (r8 && r8.motivo) || "ERROR_SHALOM",
              detalle: (r8 && r8.detalle) || ""});
            return;
          }
          const t8 = shalomPuerta.traducirTarifas(r8.json);
          if (!t8.ok) {
            res.status(200).json({ok: false, motivo: t8.motivo,
              forma: shalomPuerta.forma(r8.json)});
            return;
          }
          if (_tarifas.size > 500) _tarifas.clear();
          _tarifas.set(llave8, {ts: Date.now(), tarifas: t8.tarifas});
          res.status(200).json({ok: true, tarifas: t8.tarifas,
            origen: origen8, destino: destino8});
        } catch (e) {
          console.error("cotizar:", e && e.message);
          res.status(200).json({ok: false, motivo: "ERROR_SHALOM",
            detalle: "No se pudo cotizar. Intenta en un momento."});
        }
        return;
      }

      if (paso.orquestar === "cambiarRecojo") {
        try {
          const correo9 = String(paso.correo || "");
          const pid9 = String((paso.datos && paso.datos.pedidoId) || "").trim();
          const ref9 = ticketShalom.ID_PEDIDO.test(pid9) ?
            db.doc(`${SHIP_COL}/${pid9}`) : null;
          const r9 = await claveRecojo.cambiar(paso.datos, {
            correo: correo9,
            pinRegistro: () => _pinFallos.get(correo9),
            pinFallo: (t) => _pinFallos.set(correo9,
                claveRecojo.anotarFallo(_pinFallos.get(correo9), t)),
            leerConfig: async () => {
              const c9 = await db.doc(CFG_DOC).get();
              return c9.exists ? c9.data() : {};
            },
            leerPedido: async () => {
              if (!ref9) return null;
              const s9 = await ref9.get();
              return s9.exists ? s9.data() : null;
            },
            llamar: (cuerpo) => _porLaPuerta("pickupCode", cuerpo),
            guardar: async (campos) => {
              await ref9.set(_conMts(campos), {merge: true});
              await db.doc(CFG_DOC).set({ts: Date.now(), syncV: SYNC_V},
                  {merge: true});
            },
          });
          if (r9.ok) {
            _pinFallos.delete(correo9);
            console.log("cambiarRecojo: pedido", pid9);
          }
          res.status(200).json(r9);
        } catch (e) {
          console.error("cambiarRecojo:", e && e.message);
          res.status(200).json({ok: false, motivo: "ERROR_SHALOM",
            detalle: "No se pudo cambiar la clave. Revisa en Shalom antes " +
              "de intentar otra vez."});
        }
        return;
      }

      if (paso.orquestar === "revisarAvisos") {
        try {
          const [v10, e10, w10] = await Promise.all([
            _porLaPuerta("avisosVer", {}),
            _porLaPuerta("avisosEntregas", {page: "1", per_page: "50"}),
            db.doc(WEB_DOC).get(),
          ]);
          const url10 = await _urlAvisos();
          const local10 = w10.exists ? w10.data() : {};
          res.status(200).json({ok: true,
            activo: local10.activo === true,
            webhook: v10 && v10.ok ?
              avisosEstado.traducirWebhook(v10.json, url10) :
              {ok: false, motivo: (v10 && v10.motivo) || "ERROR_SHALOM"},
            entregas: e10 && e10.ok ? avisosEstado.traducirEntregas(e10.json) :
              {ok: false, motivo: (e10 && e10.motivo) || "ERROR_SHALOM"}});
        } catch (e) {
          console.error("revisarAvisos:", e && e.message);
          res.status(200).json({ok: false, motivo: "ERROR_SHALOM",
            detalle: "No se pudo revisar. Intenta en un momento."});
        }
        return;
      }

      if (paso.orquestar === "historialShalom") {
        try {
          const pag11 = parseInt(paso.datos && paso.datos.page, 10);
          const page11 = pag11 > 0 && pag11 <= 500 ? pag11 : 1;
          const c11 = await db.doc(CFG_DOC).get();
          const cfg11 = c11.exists ? c11.data() : {};
          const inst11 = (cfg11.shalomInstancia && cfg11.shalomInstancia.id) ||
            "";
          if (!inst11) {
            res.status(200).json({ok: false, motivo: "SIN_INSTANCIA"});
            return;
          }
          const r11 = await _porLaPuerta("historial", {instanceId: inst11,
            page: page11});
          if (!r11 || !r11.ok) {
            res.status(200).json({ok: false,
              motivo: (r11 && r11.motivo) || "ERROR_SHALOM",
              detalle: (r11 && r11.detalle) || ""});
            return;
          }
          const t11 = avisosEstado.traducirHistorial(r11.json);
          res.status(200).json(t11.ok ? Object.assign({page: page11}, t11) :
            {ok: false, motivo: t11.motivo,
              forma: shalomPuerta.forma(r11.json)});
        } catch (e) {
          console.error("historialShalom:", e && e.message);
          res.status(200).json({ok: false, motivo: "ERROR_SHALOM",
            detalle: "No se pudo leer el historial. Intenta en un momento."});
        }
        return;
      }

      if (paso.orquestar === "registrarLote" ||
          paso.orquestar === "liberarLote") {
        try {
          res.status(200).json(await _registroMasivo(paso));
        } catch (e) {
          console.error("registroMasivo:", e && e.message);
          res.status(200).json({ok: false, estado: "duda",
            motivo: "ERROR_SHALOM",
            detalle: "Algo falló a mitad. NO SABEMOS si Shalom creó los " +
              "envíos: revisa pro.shalom.pe antes de intentar otra vez."});
        }
        return;
      }

      if (paso.orquestar === "declaracionesShalom") {
        try {
          const c12 = await db.doc(CFG_DOC).get();
          const cfg12 = c12.exists ? c12.data() : {};
          const inst12 = (cfg12.shalomInstancia && cfg12.shalomInstancia.id) ||
            "";
          if (!inst12) {
            res.status(200).json({ok: false, motivo: "SIN_INSTANCIA"});
            return;
          }
          const r12 = await _porLaPuerta("declaraciones",
              {instanceId: inst12});
          if (!r12 || !r12.ok) {
            res.status(200).json({ok: false,
              motivo: (r12 && r12.motivo) || "ERROR_SHALOM",
              detalle: (r12 && r12.detalle) || ""});
            return;
          }
          res.status(200).json(shalomPuerta.traducirDeclaraciones(r12.json));
        } catch (e) {
          console.error("declaracionesShalom:", e && e.message);
          res.status(200).json({ok: false, motivo: "ERROR_SHALOM"});
        }
        return;
      }

      if (paso.orquestar === "leerEtiqueta") {
        try {
          const dv = (paso.datos && typeof paso.datos === "object") ?
            paso.datos : {};
          const img = visionEtiqueta.validarImagen(dv.imagen);
          if (!img.ok) {
            res.status(200).json(img);
            return;
          }
          const hoyV = new Date().toISOString().slice(0, 10);
          const refV = db.doc("panel/vision");
          const cuotaV = await db.runTransaction(async (tx) => {
            const sv = await tx.get(refV);
            const sg = await tx.get(db.doc("panel/seguridad"));
            const c = visionEtiqueta.cuota(sv.exists ? sv.data() : null, hoyV,
                visionEtiqueta.topeDe(sg.exists ? sg.data() : null));
            if (c.permitido) tx.set(refV, c.siguiente);
            return c;
          });
          if (!cuotaV.permitido) {
            res.status(200).json({ok: false, motivo: "TOPE_DIA"});
            return;
          }
          const docV = dv.modo === "documento";
          const rv = await visionEtiqueta.leer(img.b64, {fetch: fetch}, docV);
          if (!rv.ok) {
            res.status(200).json(rv);
            return;
          }
          const mv = visionEtiqueta.coincidir(rv.texto, dv.codigos);
          res.status(200).json({ok: true, codigo: mv ? mv.codigo : "",
            leido: mv ? mv.leido : "", eans: visionEtiqueta.eans(rv.texto),
            texto: rv.texto.slice(0, docV ? 4000 : 300)});
        } catch (e) {
          console.error("leerEtiqueta:", e && e.message);
          res.status(200).json({ok: false, motivo: "ERROR_VISION"});
        }
        return;
      }

      if (paso.orquestar === "opinionVisible") {
        try {
          const d13 = (paso.datos && typeof paso.datos === "object") ?
            paso.datos : {};
          const pid13 = String(d13.pedidoId || "").trim();
          if (!/^[A-Za-z0-9_-]{2,64}$/.test(pid13)) {
            res.status(200).json({ok: false, motivo: "SIN_DATO"});
            return;
          }
          const mostrar13 = d13.mostrar === true;
          const r13 = await db.runTransaction(async (tx) => {
            const [pub, ped] = await Promise.all([
              tx.get(db.doc(OPINIONES_PUB_DOC)),
              tx.get(db.doc(SHIP_COL + "/" + pid13))]);
            const lista = pub.exists && Array.isArray(pub.data().lista) ?
              pub.data().lista : [];
            const c = opiniones.cambiarVisible(lista, pid13,
                ped.exists ? ped.data() : null, mostrar13, Date.now());
            if (!c.ok) return c;
            tx.set(db.doc(OPINIONES_PUB_DOC), {lista: c.lista,
              actualizado: new Date().toISOString()}, {merge: true});
            tx.delete(db.doc(OPINIONES_PEND_COL + "/" + pid13));
            return {ok: true, publicadas: c.lista.length};
          });
          _opiniones.ts = 0;
          res.status(200).json(r13);
        } catch (e) {
          console.error("opinionVisible:", e && e.message);
          res.status(200).json({ok: false, motivo: "ERROR_SHALOM"});
        }
        return;
      }

      if (paso.orquestar === "medirApi") {
        try {
          const c6 = await db.doc(CFG_DOC).get();
          const cfg6 = c6.exists ? c6.data() : {};
          const lista = shalomPuerta.sondas(cfg6, paso.datos);
          const salida6 = [];
          for (let i = 0; i < lista.length; i++) {
            const r6 = await _porLaPuerta(lista[i].de, lista[i].datos, true);
            salida6.push(shalomPuerta.medida(lista[i].de, r6, lista[i].datos));
          }
          const doc6 = shalomPuerta.sondaDoc(cfg6, paso.datos);
          if (doc6) {
            const rd6 = await shalomPuerta.descargarDoc(SHALOM_API_KEY.value(),
                doc6, "ticket");
            salida6.push(shalomPuerta.medidaDoc("ticket", rd6));
          }
          res.status(200).json({ok: true, base: shalomPuerta.BASE,
            medidas: salida6});
        } catch (e) {
          console.error("medirApi:", e && e.message);
          res.status(200).json({ok: false, motivo: "ERROR_SHALOM",
            detalle: "No se pudo medir. Intenta en un momento."});
        }
        return;
      }

      if (paso.orquestar === "conectarShalom" ||
          paso.orquestar === "estadoShalom") {
        try {
          const cfgSnap2 = await db.doc(CFG_DOC).get();
          const cfg2 = cfgSnap2.exists ? cfgSnap2.data() : {};
          const inst = (cfg2.shalomInstancia &&
            typeof cfg2.shalomInstancia === "object") ? cfg2.shalomInstancia :
            {};
          const audit = (cfg2.shalomCredenciales &&
            typeof cfg2.shalomCredenciales === "object") ?
            cfg2.shalomCredenciales : {};
          const depsCuenta = {
            listar: async () => {
              const r = await _porLaPuerta("instanceList", {});
              if (!r || !r.ok) {
                return {ok: false, motivo: (r && r.motivo) || "SIN_RED"};
              }
              const t = shalomPuerta.traducir("instanceList", r.json) || {};
              return Array.isArray(t.instancias) ?
                {ok: true, instancias: t.instancias} :
                {ok: false, motivo: t.motivo || "FORMATO_DESCONOCIDO"};
            },
            crear: (nombre) => _porLaPuerta("instanceCrear", {name: nombre}),
            entrar: (id, usuario, clave) => _porLaPuerta("instanceLogin",
                {instanceId: id, username: usuario, password: clave}),
            estado: async (id) => {
              const r = await _porLaPuerta("instanceMe", {instanceId: id});
              if (!r || !r.ok) {
                return {ok: false, motivo: (r && r.motivo) || "SIN_RED"};
              }
              return shalomPuerta.traducir("instanceMe", r.json);
            },
            guardarCuenta: (id, usuario) => db.doc(CFG_DOC).set({
              shalomInstancia: {id: id, nombre: cuentaShalom.NOMBRE,
                usuario: usuario}}, {merge: true}),
          };

          if (paso.orquestar === "estadoShalom") {
            res.status(200).json(await cuentaShalom.estado(depsCuenta, {
              idGuardado: inst.id,
              usuarioGuardado: inst.usuario || audit.usuario,
              hayCredenciales: !!audit.usuario,
            }));
            return;
          }

          const d = (paso.datos && typeof paso.datos === "object") ?
            paso.datos : {};
          const escritas = !!(String(d.usuario || "").trim() && d.clave);
          let cred = null;
          if (escritas) {
            const g = await credenciales.guardar({
              escribir: _escribirSecreto,
              auditar: (a) => db.doc(CFG_DOC).set({shalomCredenciales: {
                usuario: a.usuario,
                cuando: a.cuando,
                porQuien: paso.correo || "",
              }}, {merge: true}),
            }, {usuario: d.usuario, clave: d.clave});
            if (!g || !g.ok) {
              res.status(200).json(g || {ok: false, motivo: "ERROR_SHALOM"});
              return;
            }
            cred = {usuario: g.usuario, clave: d.clave};
          } else {
            try {
              cred = await credenciales.leer({leer: _leerSecreto});
            } catch (e) {
              console.error("leerCredenciales:", e && e.message);
              res.status(200).json({ok: false,
                motivo: (e && e.motivo) || "ERROR_SECRETOS",
                detalle: "No se pudieron leer tus credenciales guardadas."});
              return;
            }
          }
          res.status(200).json(await cuentaShalom.conectar(depsCuenta, {
            usuario: cred && cred.usuario,
            clave: cred && cred.clave,
            idGuardado: inst.id,
            recienEscritas: escritas,
          }));
        } catch (e) {
          console.error("cuentaShalom:", e && e.message);
          res.status(200).json({ok: false, motivo: "ERROR_SHALOM",
            detalle: "Algo falló al conectar con Shalom. Intenta en un " +
              "momento."});
        }
        return;
      }

      const destino = paso.destino;
      const diagnostico = paso.diagnostico;

      try {
        const r = await _porLaPuerta(destino, paso.datos, diagnostico);
        if (!r.ok && destino === "track" && !diagnostico &&
            r.motivo === "SHALOM_SIN_RESPUESTA") {
          const pro = await _seguimientoPro(paso.datos &&
            paso.datos.orderNumber);
          if (pro) {
            res.status(200).json(pro);
            return;
          }
        }
        if (!r.ok && destino === "track" && !diagnostico &&
            r.motivo === "NO_ENCONTRADO") {
          const g = paso.datos && paso.datos.orderNumber;
          const pend = await _esPendiente(g);
          if (pend === true) {
            res.status(200).json({ok: false, motivo: "PENDIENTE"});
            return;
          }
          res.status(200).json({ok: false, motivo: "NO_ENCONTRADO",
            detalle: r.detalle, revisoPendientes: pend === false});
          return;
        }
        if (!r.ok) {
          res.status(200).json({
            ok: false, motivo: r.motivo, detalle: r.detalle,
            http: r.http, reabre: r.reabre,
          });
          return;
        }
        if (diagnostico) {
          res.status(200).json({ok: true, de: destino,
            forma: shalomPuerta.forma(r.json)});
          return;
        }
        res.status(200).json(
            shalomPuerta.traducirCon(destino, r.json, paso.datos));
      } catch (e) {
        console.error("shalomPuerta error:", e);
        res.status(200).json({
          ok: false,
          motivo: "ERROR_SHALOM",
          detalle: shalomPuerta.sanear(e && e.message),
        });
      }
    },
);
