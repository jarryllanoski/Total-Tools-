"use strict";

const BASE = "https://safari.com.pe";
const MAX_POR_LLAMADA = 12;
const MAX_BYTES = 4 * 1024 * 1024;
const REINTENTO_MS = 30 * 24 * 3600 * 1000;
const TIEMPO_MS = 12000;
const TIPOS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"};

function codigo(v) {
  const c = String(v === undefined || v === null ? "" : v)
      .trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(c) ? c : "";
}

function clave(v) {
  return String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function hostPermitido(u) {
  let url;
  try {
    url = new URL(String(u || ""));
  } catch (e) {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  if (url.port && url.port !== "443") return false;
  const h = url.hostname.toLowerCase();
  return h === "safari.com.pe" || h === "www.safari.com.pe" ||
    h.endsWith(".safari.com.pe") || /^i[0-3]\.wp\.com$/.test(h);
}

const BUSCADOR = BASE + "/wp-content/plugins/ajax-search-for-woocommerce-" +
  "premium/includes/Engines/TNTSearchMySQL/Endpoints/search.php?s=";
const MAX_CANDIDATOS = 4;

function contieneCodigo(texto, cod) {
  const k = clave(cod);
  if (k.length < 4) return false;
  const tokens = String(texto || "").toUpperCase().split(/[^A-Z0-9.-]+/);
  return tokens.some((t) => clave(t) === k);
}

function candidatos(json) {
  const l = json && Array.isArray(json.suggestions) ? json.suggestions : [];
  return l.filter((s) => s && s.type === "product" && hostPermitido(s.url) &&
    /\/producto\/[a-z0-9-]+\/?$/i.test(new URL(s.url).pathname))
      .slice(0, MAX_CANDIDATOS)
      .map((s) => ({url: s.url, nombre: String(s.value || "").slice(0, 160)}));
}

function modeloDe(html) {
  const re = new RegExp("class=\"product-model\"[^>]*>\\s*<strong>\\s*" +
    "Modelo:?\\s*</strong>\\s*([^<]{1,80})<", "i");
  const m = re.exec(String(html || ""));
  return m ? m[1].replace(/&nbsp;/g, " ").trim() : "";
}

function _tamanos(srcset) {
  return String(srcset || "").split(",").map((s) => {
    const m = /^\s*(\S+)\s+(\d+)w\s*$/.exec(s);
    return m ? {u: m[1], w: Number(m[2])} : null;
  }).filter((x) => x && hostPermitido(x.u) && !/logo|favicon/i.test(x.u));
}

function galeria(html) {
  const h = String(html || "");
  const i = h.indexOf("woocommerce-product-gallery__image");
  if (i < 0) return null;
  const ini = h.lastIndexOf("<div", i);
  const trozo = h.slice(ini, i + 3000);
  const set = /data-thumb-srcset="([^"]+)"/.exec(trozo);
  const grande = /data-large_image="([^"]+)"/.exec(trozo);
  const op = _tamanos(set ? set[1] : "");
  const chico = op.filter((o) => o.w >= 300 && o.w <= 520)
      .sort((a, b) => a.w - b.w)[0];
  const medio = op.filter((o) => o.w >= 600 && o.w <= 1100)
      .sort((a, b) => a.w - b.w)[0];
  const g = grande && hostPermitido(grande[1]) &&
    !/logo|favicon/i.test(grande[1]) ? grande[1] : "";
  const t = chico ? chico.u : (medio ? medio.u : g);
  const m = medio ? medio.u : (g || t);
  return t && m ? {t: t, m: m} : null;
}

async function _conTiempo(fetchFn, url, opciones, saltos) {
  if (!hostPermitido(url)) throw new Error("host");
  let timer;
  const ctrl = typeof AbortController === "function" ?
    new AbortController() : null;
  const espera = new Promise((_, mal) => {
    timer = setTimeout(() => {
      if (ctrl) ctrl.abort();
      mal(new Error("tiempo"));
    }, TIEMPO_MS);
  });
  const o = Object.assign({redirect: "manual", headers: {
    "User-Agent": "TotalToolsCatalogo/1.0",
    "Accept": (opciones && opciones.accept) || "application/json",
  }}, ctrl ? {signal: ctrl.signal} : {});
  let r;
  try {
    r = await Promise.race([fetchFn(url, o), espera]);
  } finally {
    clearTimeout(timer);
  }
  const n = saltos || 0;
  if (r && r.status >= 300 && r.status < 400 && r.headers && r.headers.get) {
    if (n >= 3) throw new Error("saltos");
    const destino = new URL(String(r.headers.get("location") || ""), url)
        .toString();
    return _conTiempo(fetchFn, destino, opciones, n + 1);
  }
  return r;
}

async function buscar(cod, fetchFn) {
  const c = codigo(cod);
  if (!c) return null;
  const r = await _conTiempo(fetchFn, BUSCADOR + encodeURIComponent(c));
  if (!r || !r.ok) throw new Error("buscador");
  const lista = candidatos(await r.json());
  for (let i = 0; i < lista.length; i++) {
    const rp = await _conTiempo(fetchFn, lista[i].url, {accept: "text/html"});
    if (!rp || !rp.ok) continue;
    const html = await rp.text();
    if (!contieneCodigo(modeloDe(html), c)) continue;
    const g = galeria(html);
    if (g) {
      return Object.assign({nombre: lista[i].nombre, url: lista[i].url}, g);
    }
  }
  return null;
}

async function descargar(url, fetchFn) {
  const r = await _conTiempo(fetchFn, url, {accept: "image/*"});
  if (!r || !r.ok) throw new Error("imagen");
  const tipo = String((r.headers && r.headers.get &&
    r.headers.get("content-type")) || "").split(";")[0].trim().toLowerCase();
  const ext = TIPOS[tipo];
  if (!ext) throw new Error("tipo");
  const largo = Number(r.headers.get("content-length") || 0);
  if (largo > MAX_BYTES) throw new Error("grande");
  const buf = Buffer.from(await r.arrayBuffer());
  if (!buf.length || buf.length > MAX_BYTES) throw new Error("grande");
  return {buf: buf, tipo: tipo, ext: ext};
}

function pendientes(codigos, mapa, ahoraMs) {
  const vistos = {};
  const out = [];
  (Array.isArray(codigos) ? codigos : []).forEach((x) => {
    const c = codigo(x);
    if (!c || vistos[c]) return;
    vistos[c] = 1;
    const e = (mapa || {})[c];
    if (e && e.t) return;
    if (e && e.x && ahoraMs - Number(e.x) < REINTENTO_MS) return;
    out.push(c);
  });
  return out.slice(0, MAX_POR_LLAMADA);
}

const TAM = {t: 400, m: 1000};
const CALIDAD = {t: 72, m: 78};
const MAX_OPTIMIZAR = 24;
const RUTA_FOTO = new RegExp("^catalogo/img/[A-Z0-9][A-Z0-9._-]{1,39}" +
    "-[tm](-[a-z0-9]{1,12})?\\.(jpg|png|webp)$");

async function achicar(buf, tipo) {
  const sharp = require("sharp");
  return sharp(buf, {failOn: "none"}).rotate()
      .resize({width: TAM[tipo], height: TAM[tipo], fit: "inside",
        withoutEnlargement: true})
      .webp({quality: CALIDAD[tipo], effort: 4}).toBuffer();
}

function porOptimizar(mapa, max) {
  return Object.keys(mapa || {}).filter((c) => {
    const e = mapa[c];
    return codigo(c) === c && e && e.t && e.m && !e.z;
  }).sort().slice(0, max || MAX_OPTIMIZAR);
}

function rutaDe(url) {
  const m = /\/o\/([^?]+)/.exec(String(url || ""));
  if (!m) return "";
  let r = "";
  try {
    r = decodeURIComponent(m[1]);
  } catch (e) {
    return "";
  }
  return RUTA_FOTO.test(r) ? r : "";
}

function reparar(mapa, existe) {
  const cambios = {};
  let quitadas = 0;
  let arregladas = 0;
  Object.keys(mapa || {}).forEach((c) => {
    const e = mapa[c];
    if (!e || (!e.t && !e.m)) return;
    const rt = rutaDe(e.t);
    const rm = rutaDe(e.m);
    const okT = !rt || existe(rt);
    const okM = !rm || existe(rm);
    if (okT && okM) return;
    if (!okT && !okM) {
      cambios[c] = null;
      quitadas++;
      return;
    }
    const n = Object.assign({}, e);
    if (!okT) n.t = e.m;
    else n.m = e.t;
    delete n.z;
    cambios[c] = n;
    arregladas++;
  });
  return {cambios, quitadas, arregladas};
}

async function liviana(buf, tipo, achicarFn) {
  const fn = achicarFn || achicar;
  try {
    const out = await fn(buf, tipo);
    if (out && out.length && out.length < buf.length) {
      return {buf: out, tipo: "image/webp", ext: "webp"};
    }
  } catch (e) {}
  return null;
}

function deSafari(url, c) {
  const r = rutaDe(url);
  return !!r && new RegExp("^catalogo/img/" + c.replace(/[.]/g, "\\.") +
    "-[tm]\\.(jpg|png|webp)$").test(r);
}

function fotosAlDia(catalogo, mapa) {
  let n = 0;
  ((catalogo && catalogo.p) || []).forEach((p) => {
    const c = codigo(p && p.c);
    const e = c && (mapa || {})[c];
    if (!e || !e.t || !e.m || !p.t || !deSafari(p.t, c)) return;
    if (p.t === e.t && p.m === e.m) return;
    p.t = e.t;
    p.m = e.m;
    n++;
  });
  return n;
}

async function procesar(opts) {
  const ahora = opts.ahora || Date.now();
  const lista = pendientes(opts.codigos, opts.mapa, ahora);
  const res = {};
  for (let i = 0; i < lista.length; i++) {
    const c = lista[i];
    try {
      const enc = await buscar(c, opts.fetch);
      if (!enc) {
        res[c] = {x: ahora};
        continue;
      }
      let chica = await descargar(enc.t, opts.fetch);
      let grande = enc.m === enc.t ? chica :
        await descargar(enc.m, opts.fetch);
      let z = 0;
      if (opts.achicar) {
        const lc = await liviana(chica.buf, "t", opts.achicar);
        const lg = await liviana(grande.buf, "m", opts.achicar);
        if (lc) chica = lc;
        if (lg) grande = lg;
        z = 1;
      }
      const t = await opts.guardar("catalogo/img/" + c + "-t." + chica.ext,
          chica.buf, chica.tipo);
      const m = await opts.guardar("catalogo/img/" + c + "-m." + grande.ext,
          grande.buf, grande.tipo);
      res[c] = {t: t, m: m, ts: ahora, o: "safari"};
      if (z) res[c].z = 1;
    } catch (e) {
      res[c] = {x: ahora, e: String((e && e.message) || "error").slice(0, 20)};
    }
    if (opts.pausa && i < lista.length - 1) await opts.pausa(400);
  }
  return {hechos: res, n: lista.length};
}

const FOTO_SAFARI =
  /^catalogo\/img\/[A-Z0-9][A-Z0-9._-]{1,39}-[tm]\.(jpg|png|webp)$/;

module.exports = {codigo, clave, hostPermitido, contieneCodigo, candidatos,
  modeloDe, galeria, buscar, descargar, pendientes, procesar, FOTO_SAFARI,
  achicar, liviana, porOptimizar, rutaDe, TAM, MAX_OPTIMIZAR, deSafari,
  fotosAlDia, reparar,
  MAX_POR_LLAMADA, REINTENTO_MS, BUSCADOR, pedir: _conTiempo};
