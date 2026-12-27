"use strict";

const BASE = "https://safari.com.pe";
const MAX_POR_LLAMADA = 12;
const MAX_BYTES = 2 * 1024 * 1024;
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

function _textoDe(p) {
  const partes = [p.name, p.sku, p.short_description, p.description];
  (p.attributes || []).forEach((a) => {
    (a.terms || []).forEach((t) => partes.push(t.name));
  });
  return String(partes.join(" ")).replace(/<[^>]*>/g, " ");
}

function contieneCodigo(texto, cod) {
  const k = clave(cod);
  if (k.length < 4) return false;
  const tokens = String(texto || "").toUpperCase().split(/[^A-Z0-9.\-/]+/);
  return tokens.some((t) => clave(t) === k);
}

function elegirProducto(lista, cod) {
  if (!Array.isArray(lista)) return null;
  for (let i = 0; i < lista.length; i++) {
    const p = lista[i];
    if (!p || !Array.isArray(p.images) || !p.images.length) continue;
    if (contieneCodigo(_textoDe(p), cod)) return p;
  }
  return null;
}

function _tamanos(srcset) {
  return String(srcset || "").split(",").map((s) => {
    const m = /^\s*(\S+)\s+(\d+)w\s*$/.exec(s);
    return m ? {u: m[1], w: Number(m[2])} : null;
  }).filter((x) => x && hostPermitido(x.u));
}

function urlsImagen(p) {
  const img = p && p.images && p.images[0];
  if (!img) return null;
  const opciones = _tamanos(img.srcset);
  const chico = opciones.filter((o) => o.w >= 240 && o.w <= 520)
      .sort((a, b) => a.w - b.w)[0];
  const medio = opciones.filter((o) => o.w >= 560 && o.w <= 1100)
      .sort((a, b) => a.w - b.w)[0];
  const t = chico ? chico.u : img.thumbnail;
  const m = medio ? medio.u : img.src;
  if (!hostPermitido(t) || !hostPermitido(m)) return null;
  return {t: t, m: m};
}

function primerProductoHtml(html) {
  const re = new RegExp("href=\"(https://(?:www\\.)?safari\\.com\\.pe" +
    "/producto/[a-z0-9-]+/?)\"", "i");
  const m = re.exec(String(html || ""));
  return m ? m[1] : "";
}

function ogImagen(html) {
  const m = /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i
      .exec(String(html || ""));
  return m && hostPermitido(m[1]) ? m[1] : "";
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
  const api = BASE + "/wp-json/wc/store/v1/products?per_page=6&search=" +
    encodeURIComponent(c);
  try {
    const r = await _conTiempo(fetchFn, api);
    if (r && r.ok) {
      const p = elegirProducto(await r.json(), c);
      const u = p ? urlsImagen(p) : null;
      if (u) {
        return Object.assign({nombre: String(p.name || "").slice(0, 160)}, u);
      }
    }
  } catch (e) {}
  const r2 = await _conTiempo(fetchFn, BASE + "/?post_type=product&s=" +
    encodeURIComponent(c), {accept: "text/html"});
  if (!r2 || !r2.ok) return null;
  const html2 = await r2.text();
  const pagina = primerProductoHtml(html2);
  let html = html2;
  if (pagina) {
    const r3 = await _conTiempo(fetchFn, pagina, {accept: "text/html"});
    if (!r3 || !r3.ok) return null;
    html = await r3.text();
  }
  if (!contieneCodigo(html.replace(/<[^>]*>/g, " "), c)) return null;
  const og = ogImagen(html);
  return og ? {nombre: "", t: og, m: og} : null;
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
      const chica = await descargar(enc.t, opts.fetch);
      const grande = enc.m === enc.t ? chica :
        await descargar(enc.m, opts.fetch);
      const t = await opts.guardar("catalogo/img/" + c + "-t." + chica.ext,
          chica.buf, chica.tipo);
      const m = await opts.guardar("catalogo/img/" + c + "-m." + grande.ext,
          grande.buf, grande.tipo);
      res[c] = {t: t, m: m, ts: ahora, o: "safari"};
    } catch (e) {
      res[c] = {x: ahora, e: String((e && e.message) || "error").slice(0, 20)};
    }
    if (opts.pausa && i < lista.length - 1) await opts.pausa(400);
  }
  return {hechos: res, n: lista.length};
}

module.exports = {codigo, clave, hostPermitido, contieneCodigo, elegirProducto,
  urlsImagen, primerProductoHtml, ogImagen, buscar, descargar, pendientes,
  procesar, MAX_POR_LLAMADA, REINTENTO_MS};
