"use strict";

const texto = (t, n) => Array.from(String(t == null ? "" : t))
    .filter((ch) => ch.charCodeAt(0) >= 32 && "<>\"'`\\".indexOf(ch) < 0)
    .join("")
    .replace(/\s+/g, " ").trim().slice(0, n);

const celular = (v) => {
  const d = String(v == null ? "" : v).replace(/\D/g, "");
  return /^9\d{8}$/.test(d) ? d : "";
};

const banco = (x) => {
  const k = x || {};
  const c = String(k.c == null ? "" : k.c).replace(/[^\d-]/g, "")
      .slice(0, 24);
  const i = String(k.i == null ? "" : k.i).replace(/\D/g, "");
  return {
    n: texto(k.n, 20),
    c: c.replace(/\D/g, "").length >= 6 ? c : "",
    i: i.length === 20 ? i : "",
  };
};

function limpiar(pg) {
  if (!pg || typeof pg !== "object") return null;
  const o = {};
  if (celular(pg.y)) o.y = celular(pg.y);
  if (celular(pg.pl)) o.pl = celular(pg.pl);
  const b = (Array.isArray(pg.b) ? pg.b : []).slice(0, 3).map(banco)
      .filter((x) => x.n && (x.c || x.i));
  if (b.length) o.b = b;
  if (texto(pg.ti, 60)) o.ti = texto(pg.ti, 60);
  if (pg.ce) o.ce = 1;
  return (o.y || o.pl || o.b || o.ce) ? o : null;
}

module.exports = {limpiar};
