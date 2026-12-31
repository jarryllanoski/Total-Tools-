"use strict";

const fotos = require("./catalogoFotos");

const MAX_POR_LLAMADA = 6;
const MAX_PDF = 3 * 1024 * 1024;
const REINTENTO_MS = 30 * 24 * 3600 * 1000;
const MAX_FILAS = 30;
const MAX_TEXTO = 900;
const MAX_ACC = 12;
const RUTA = /^catalogo\/fichas\/[A-Z0-9][A-Z0-9._-]{1,39}\.json$/;
const SECCIONES = {
  aplicacion: "ap", recomendaciones: "re", recomendacion: "re",
  observaciones: "ob", observacion: "ob", accesorio: "ac", accesorios: "ac",
};
const RARO = new RegExp("[\\u0000-\\u001f\\u007f<>\\u200b-\\u200f" +
  "\\u2028\\u2029]+", "g");
const MARCAS = {acute: "\u0301", grave: "\u0300", tilde: "\u0303",
  uml: "\u0308", circ: "\u0302"};
const ENT = {
  amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ",
  ndash: "–", mdash: "—", rdquo: "”", ldquo: "“", rsquo: "’", lsquo: "‘",
  deg: "°", ordm: "º", ordf: "ª", le: "≤", ge: "≥", times: "×",
  plusmn: "±", frac12: "½", frac14: "¼", frac34: "¾", micro: "µ",
};

function ent(t) {
  const re = /&(#x[0-9a-f]{1,6}|#[0-9]{1,7}|[a-z0-9]{2,8});/gi;
  return String(t || "").replace(re, (m, k) => {
    if (k[0] === "#") {
      const n = k[1] === "x" || k[1] === "X" ?
        parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10);
      return n > 31 && n < 0x110000 ? String.fromCodePoint(n) : " ";
    }
    const a = /^([a-z])(acute|grave|tilde|uml|circ)$/i.exec(k);
    if (a) {
      return (a[1] + MARCAS[a[2].toLowerCase()]).normalize("NFC");
    }
    const v = ENT[k.toLowerCase()];
    return v === undefined ? m : v;
  });
}

function txt(v, max) {
  return String(v === undefined || v === null ? "" : v)
      .replace(RARO, " ")
      .replace(/\s+/g, " ").trim().slice(0, max || 200);
}

function deHtml(h) {
  return txt(ent(String(h || "").replace(/<br\s*\/?>/gi, " ")
      .replace(/<[^>]*>/g, " ")), 400);
}

function norm(t) {
  return String(t || "").toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[\s:.]+$/, "").trim();
}

function esAccesorio(k) {
  return /^accesorios?$/.test(norm(k));
}

function separarAcc(t) {
  const s = txt(t, 600);
  if (!s || /^sin accesorios?\.?$/i.test(s)) return [];
  return s.split(/\s+[-–—]\s+|\s*[\n•;]\s*/)
      .map((x) => txt(x, 80).replace(/^(\d+)([A-Za-zÁÉÍÓÚÑáéíóúñ])/, "$1 $2"))
      .filter(Boolean).slice(0, MAX_ACC);
}

function tablaWeb(html) {
  const s = String(html || "");
  const i = s.indexOf("woocommerce-product-attributes");
  if (i < 0) return [];
  const fin = s.indexOf("</table>", i);
  const tramo = s.slice(i, fin > i ? fin : i + 40000);
  const re = new RegExp("<th[^>]*attributes-item__label[^>]*>([\\s\\S]*?)" +
    "</th>\\s*<td[^>]*attributes-item__value[^>]*>([\\s\\S]*?)</td>", "gi");
  const out = [];
  let m;
  while ((m = re.exec(tramo)) && out.length < MAX_FILAS + 2) {
    const k = txt(deHtml(m[1]), 60);
    const v = txt(deHtml(m[2]), 160);
    if (k && v) out.push([k, v]);
  }
  return out;
}

function pdfDe(html) {
  const s = String(html || "");
  const tags = s.match(/<a\s[^>]*>/gi) || [];
  const urls = [];
  tags.forEach((a) => {
    const h = /href="([^"]{10,300})"/i.exec(a);
    if (!h) return;
    const u = ent(h[1]).trim();
    if (/btn-download-product-sheet/i.test(a)) urls.unshift(u);
    else if (/\.pdf(\?|$)/i.test(u)) urls.push(u);
  });
  for (let i = 0; i < urls.length; i++) {
    if (!fotos.hostPermitido(urls[i])) continue;
    const p = new URL(urls[i]).pathname;
    if (/^\/wp-content\/uploads\/[A-Za-z0-9/._-]{1,200}\.pdf$/i.test(p)) {
      return urls[i];
    }
  }
  return "";
}

function lineas(arr) {
  const o = arr.slice().sort((a, b) => a.y - b.y || a.x - b.x);
  const L = [];
  o.forEach((i) => {
    const l = L[L.length - 1];
    if (l && Math.abs(l.y - i.y) < 3) l.p.push(i);
    else L.push({y: i.y, p: [i]});
  });
  return L.map((l) => {
    const p = l.p.sort((a, b) => a.x - b.x);
    return {y: l.y, x: p[0].x, t: txt(p.map((q) => q.s).join(" "), 400)};
  });
}

function filasSpecs(cuerpo) {
  if (!cuerpo.length) return [];
  const xs = cuerpo.map((i) => i.x);
  const xLab = Math.min.apply(null, xs);
  const derecha = xs.filter((x) => x > xLab + 40);
  if (!derecha.length) return [];
  const xVal = Math.min.apply(null, derecha);
  const vals = lineas(cuerpo.filter((i) => i.x >= xVal - 2));
  const labs = lineas(cuerpo.filter((i) => i.x < xVal - 2));
  const filas = vals.map((v) => ({y: v.y, k: [], v: v.t}));
  labs.forEach((l) => {
    let b = null;
    filas.forEach((f) => {
      if (!b || Math.abs(f.y - l.y) < Math.abs(b.y - l.y)) b = f;
    });
    if (b && Math.abs(b.y - l.y) < 14) b.k.push(l);
  });
  return filas.map((f) => [
    txt(f.k.sort((a, b) => a.y - b.y).map((k) => k.t).join(" "), 60),
    txt(f.v, 160),
  ]).filter((x) => x[0] && x[1]);
}

function armar(pag) {
  const W = Number(pag && pag.W) || 595;
  const H = Number(pag && pag.H) || 842;
  const f = {n: "", sku: "", mod: "", e: [], ap: "", re: "", ob: "", ex: [],
    me: "", pe: "", em: "", ma: "", ac: []};
  const it = (pag && Array.isArray(pag.it) ? pag.it : [])
      .map((i) => ({s: txt(i && i.s, 400), x: Number(i && i.x),
        y: Number(i && i.y)}))
      .filter((i) => i.s && isFinite(i.x) && isFinite(i.y) &&
        i.y > H * 0.03 && i.y < H - 22 && !/^@|safari|^ficha t[eé]cnica$/i
          .test(i.s));
  const mitad = W * 0.5;
  const izqIt = it.filter((i) => i.x < mitad);
  const der = it.filter((i) => i.x >= mitad);
  const izq = lineas(izqIt);
  const iEsp = izq.findIndex((l) => /^especificaciones:?$/i.test(l.t));
  const nom = [];
  (iEsp >= 0 ? izq.slice(0, iEsp) : izq).forEach((l) => {
    let m;
    if ((m = /^SKU:?\s*(.+)$/i.exec(l.t))) f.sku = txt(m[1], 30);
    else if ((m = /^MODELO:?\s*(.+)$/i.exec(l.t))) f.mod = txt(m[1], 40);
    else if (!f.sku && !f.mod) nom.push(l.t);
  });
  f.n = txt(nom.join(" ").replace(/\s*\/\s*/g, "/"), 160);
  if (iEsp >= 0) {
    const y0 = izq[iEsp].y + 2;
    f.e = filasSpecs(izqIt.filter((i) => i.y > y0)).slice(0, MAX_FILAS);
  }
  const mk = der.find((p) => norm(p.s) === "marca");
  const enCaja = (p) => mk && p !== mk && p.x >= mk.x - 15 &&
    p.y > mk.y && p.y < mk.y + 30;
  if (mk) f.ma = txt(der.filter(enCaja).map((p) => p.s).join(" "), 40);
  let sec = null;
  let acc = "";
  lineas(der.filter((p) => p !== mk && !enCaja(p))).forEach((l) => {
    const n = norm(l.t);
    let m;
    if (SECCIONES[n]) {
      sec = SECCIONES[n];
      return;
    }
    if ((m = /^(Medida|Peso|Empaque):?\s+(.+)$/i.exec(l.t))) {
      f[{medida: "me", peso: "pe", empaque: "em"}[norm(m[1])]] = txt(m[2], 80);
      sec = null;
      return;
    }
    if (/^[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ ]{2,28}:$/.test(l.t)) {
      f.ex.push([txt(l.t.slice(0, -1), 40), ""]);
      sec = "ex";
      return;
    }
    if (sec === "ac") acc += (acc ? " " : "") + l.t;
    else if (sec === "ex") {
      const u = f.ex[f.ex.length - 1];
      u[1] = txt(u[1] + " " + l.t, MAX_TEXTO);
    } else if (sec) f[sec] = txt(f[sec] + " " + l.t, MAX_TEXTO);
  });
  f.ac = separarAcc(acc);
  f.ex = f.ex.filter((x) => x[0] && x[1]).slice(0, 4);
  return f;
}

function fusionar(web, pdf, nombre) {
  const w = (web || []).filter((x) => !esAccesorio(x[0]));
  const accWeb = (web || []).filter((x) => esAccesorio(x[0]))
      .map((x) => x[1]).join(" - ");
  const p = pdf || {};
  const e = w.length >= (p.e || []).length ? w : p.e;
  const out = Object.assign({}, p, {e: e});
  if (!out.n) out.n = nombre || "";
  if (!(out.ac && out.ac.length) && accWeb) out.ac = separarAcc(accWeb);
  return out;
}

const ERRATAS = {"rosa de husillo": "Rosca de husillo",
  "rosca de usillo": "Rosca de husillo",
  "diametro de dico": "Diámetro de disco"};

function errata(k) {
  return ERRATAS[norm(k)] || k;
}

function limpiar(f, cod, origen, ahora) {
  const s = f || {};
  const filas = (Array.isArray(s.e) ? s.e : []).filter(Array.isArray)
      .map((x) => [errata(txt(x[0], 60)), txt(x[1], 160)])
      .filter((x) => x[0] && x[1]).slice(0, MAX_FILAS);
  const ex = (Array.isArray(s.ex) ? s.ex : []).filter(Array.isArray)
      .map((x) => [txt(x[0], 40), txt(x[1], MAX_TEXTO)])
      .filter((x) => x[0] && x[1]).slice(0, 4);
  const ac = (Array.isArray(s.ac) ? s.ac : []).map((x) => txt(x, 80))
      .filter(Boolean).slice(0, MAX_ACC);
  return {v: 1, c: fotos.codigo(cod), n: txt(s.n, 160), sku: txt(s.sku, 30),
    mod: txt(s.mod, 40), e: filas, ap: txt(s.ap, MAX_TEXTO),
    re: txt(s.re, MAX_TEXTO), ob: txt(s.ob, MAX_TEXTO), ex: ex,
    me: txt(s.me, 80), pe: txt(s.pe, 80), em: txt(s.em, 80), ma: txt(s.ma, 40),
    ac: ac, o: origen === "manual" ? "manual" : "safari",
    ts: Number(ahora) || Date.now()};
}

function vacia(f) {
  return !f || (!f.e.length && !f.ap && !f.re && !f.ob && !f.me && !f.pe &&
    !f.ac.length && !f.ex.length);
}

const PRIORIDAD = [
  /potencia|voltaje|tension/, /presion/, /caudal|volumen de aire|flujo/,
  /capacidad|bateria/, /velocidad|rpm/,
  /diametro|tamano|medida|dimension|longitud|largo/,
  /cantidad|piezas|contenido/, /torque|corriente|amperaje/,
];

function claves(f) {
  const filas = ((f && f.e) || []).filter((x) => Array.isArray(x) &&
    /\d/.test(x[1]) && String(x[1]).length <= 16 &&
    !/[?\ufffd]/.test(x[1]));
  const out = [];
  const tomar = (x) => {
    if (out.length < 3 && out.indexOf(x[1]) < 0) out.push(x[1]);
  };
  PRIORIDAD.forEach((re) => {
    const x = filas.find((r) => re.test(norm(r[0])) && out.indexOf(r[1]) < 0);
    if (x) tomar(x);
  });
  filas.forEach(tomar);
  return out;
}

function revisar(f) {
  const e = (f && f.e) || [];
  const out = [];
  if (!e.length) out.push("vacia");
  if (e.some((x) => /[?\ufffd]/.test(x[1]))) out.push("simbolo");
  if (e.some((x) => /aceite|combustible|lubricante/.test(norm(x[0])) &&
    /^\s*\d{3,}(?:[.,]\d+)?\s*l\b/i.test(x[1]))) out.push("unidad");
  const vistos = {};
  if (e.some((x) => {
    const k = norm(x[0]);
    const rep = vistos[k];
    vistos[k] = 1;
    return rep;
  })) out.push("repetido");
  return out;
}

function resumen(f) {
  const r = {n: ((f && f.e) || []).length, k: claves(f).join("|")};
  const rv = revisar(f);
  if (rv.length) r.rv = rv;
  return r;
}

async function paginaDe(cod, fetchFn) {
  const c = fotos.codigo(cod);
  if (!c) return null;
  const r = await fotos.pedir(fetchFn, fotos.BUSCADOR + encodeURIComponent(c));
  if (!r || !r.ok) throw new Error("buscador");
  const lista = fotos.candidatos(await r.json());
  for (let i = 0; i < lista.length; i++) {
    const rp = await fotos.pedir(fetchFn, lista[i].url, {accept: "text/html"});
    if (!rp || !rp.ok) continue;
    const html = await rp.text();
    if (!fotos.contieneCodigo(fotos.modeloDe(html), c)) continue;
    return {html: html, nombre: lista[i].nombre, url: lista[i].url};
  }
  return null;
}

async function bajarPdf(url, fetchFn) {
  const r = await fotos.pedir(fetchFn, url, {accept: "application/pdf"});
  if (!r || !r.ok) throw new Error("pdf");
  const tipo = String((r.headers && r.headers.get &&
    r.headers.get("content-type")) || "").split(";")[0].trim().toLowerCase();
  if (tipo !== "application/pdf" && tipo !== "application/octet-stream") {
    throw new Error("tipo");
  }
  if (Number(r.headers.get("content-length") || 0) > MAX_PDF) {
    throw new Error("grande");
  }
  const buf = Buffer.from(await r.arrayBuffer());
  if (!buf.length || buf.length > MAX_PDF) throw new Error("grande");
  if (buf.slice(0, 5).toString("latin1") !== "%PDF-") throw new Error("tipo");
  return buf;
}

async function leerPdf(buf) {
  const pdfParse = require("pdf-parse");
  let pag = null;
  await pdfParse(buf, {max: 1, pagerender: async (pg) => {
    const vp = pg.getViewport(1.0);
    const tc = await pg.getTextContent({normalizeWhitespace: true});
    pag = {W: vp.width, H: vp.height, it: tc.items.slice(0, 600).map((i) => ({
      s: i.str, x: i.transform[4], y: vp.height - i.transform[5]}))};
    return "";
  }});
  return pag;
}

async function extraer(cod, opts) {
  const c = fotos.codigo(cod);
  const pg = await paginaDe(c, opts.fetch);
  if (!pg) return null;
  const web = tablaWeb(pg.html);
  let pdf = null;
  const url = pdfDe(pg.html);
  if (url) {
    try {
      const buf = await bajarPdf(url, opts.fetch);
      pdf = armar(await (opts.leerPdf || leerPdf)(buf));
      if (pdf.mod && fotos.clave(pdf.mod) !== fotos.clave(c)) pdf = null;
    } catch (e) {
      pdf = null;
    }
  }
  const f = limpiar(fusionar(web, pdf, pg.nombre), c, "safari", opts.ahora);
  return vacia(f) ? null : f;
}

function pendientes(codigos, mapa, ahoraMs) {
  const vistos = {};
  const out = [];
  (Array.isArray(codigos) ? codigos : []).forEach((x) => {
    const c = fotos.codigo(x);
    if (!c || vistos[c]) return;
    vistos[c] = 1;
    const e = (mapa || {})[c];
    if (e && (e.f || e.q)) return;
    if (e && e.x && ahoraMs - Number(e.x) < REINTENTO_MS) return;
    out.push(c);
  });
  return out.slice(0, MAX_POR_LLAMADA);
}

async function procesar(opts) {
  const ahora = opts.ahora || Date.now();
  const lista = opts.forzar ? [fotos.codigo(opts.forzar)].filter(Boolean) :
    pendientes(opts.codigos, opts.mapa, ahora);
  const res = {};
  for (let i = 0; i < lista.length; i++) {
    const c = lista[i];
    try {
      const f = await extraer(c, Object.assign({}, opts, {ahora: ahora}));
      if (!f) {
        res[c] = {x: ahora};
        continue;
      }
      await opts.guardar("catalogo/fichas/" + c + ".json", f);
      res[c] = Object.assign({f: ahora}, resumen(f));
    } catch (e) {
      res[c] = {x: ahora, e: String((e && e.message) || "error").slice(0, 20)};
    }
    if (opts.pausa && i < lista.length - 1) await opts.pausa(400);
  }
  return {hechos: res, n: lista.length};
}

module.exports = {ent, txt, tablaWeb, pdfDe, lineas, armar, fusionar, limpiar,
  vacia, separarAcc, extraer, pendientes, procesar, bajarPdf, RUTA,
  claves, revisar, resumen, errata,
  MAX_POR_LLAMADA, MAX_FILAS, REINTENTO_MS};
