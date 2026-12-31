"use strict";

const ANCHOS = [128, 256, 384, 512, 640, 1024];
const TIPOS = {webp: "image/webp", avif: "image/avif", jpg: "image/jpeg"};
const BLANCO = {r: 255, g: 255, b: 255, alpha: 1};
const RUTA = new RegExp("^/img/(\\d{3,4})/(webp|avif|jpg)/" +
    "([A-Z0-9][A-Z0-9._-]{1,39}-[tm](?:-[a-z0-9]{1,12})?\\.(?:jpg|png|webp))$");

function leerRuta(ruta) {
  const m = RUTA.exec(String(ruta || ""));
  if (!m) return null;
  const ancho = Number(m[1]);
  if (ANCHOS.indexOf(ancho) < 0) return null;
  return {ancho: ancho, formato: m[2], archivo: m[3]};
}

async function armar(buf, ancho, formato, sharpFn) {
  const sharp = sharpFn || require("sharp");
  const base = sharp(buf, {failOn: "none"}).rotate()
      .resize({width: ancho, height: ancho, fit: "contain",
        background: BLANCO, withoutEnlargement: false})
      .flatten({background: BLANCO});
  if (formato === "avif") return base.avif({quality: 52, effort: 3}).toBuffer();
  if (formato === "jpg") {
    return base.jpeg({quality: 80, mozjpeg: true}).toBuffer();
  }
  return base.webp({quality: ancho <= 384 ? 72 : 78, effort: 4}).toBuffer();
}

function limitador(max, ventanaMs) {
  const vistos = new Map();
  return function(clave, ahora) {
    const t = ahora || Date.now();
    const e = vistos.get(clave);
    if (!e || t - e.t > ventanaMs) {
      vistos.set(clave, {t: t, n: 1});
      if (vistos.size > 5000) vistos.clear();
      return true;
    }
    e.n++;
    return e.n <= max;
  };
}

module.exports = {ANCHOS, TIPOS, leerRuta, armar, limitador};
