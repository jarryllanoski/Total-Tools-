"use strict";

const zlib = require("zlib");

function elegir(acepta) {
  const a = String(acepta || "").toLowerCase();
  const tiene = (x) => a.split(",").some((p) => {
    const [nombre, ...ops] = p.trim().split(";");
    const q = ops.map((o) => o.trim()).find((o) => o.indexOf("q=") === 0);
    return nombre.trim() === x && !(q && Number(q.slice(2)) === 0);
  });
  if (tiene("br")) return "br";
  if (tiene("gzip")) return "gzip";
  return "";
}

function comprimir(buf, tipo) {
  if (tipo === "br") {
    return zlib.brotliCompressSync(buf, {params: {
      [zlib.constants.BROTLI_PARAM_QUALITY]: 5,
      [zlib.constants.BROTLI_PARAM_SIZE_HINT]: buf.length,
    }});
  }
  if (tipo === "gzip") return zlib.gzipSync(buf, {level: 6});
  return buf;
}

function servir(memo, acepta) {
  const tipo = elegir(acepta);
  if (!tipo) return {tipo: "", cuerpo: memo.cuerpo};
  if (!memo[tipo]) {
    memo[tipo] = comprimir(Buffer.from(memo.cuerpo, "utf8"), tipo);
  }
  return {tipo, cuerpo: memo[tipo]};
}

module.exports = {elegir, comprimir, servir};
