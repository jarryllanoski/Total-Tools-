"use strict";

/* global globalThis, window */
(function(raiz, fabrica) {
  if (typeof module === "object" && module.exports) {
    module.exports = fabrica();
  } else {
    raiz.ComprobanteTexto = fabrica();
  }
})(typeof globalThis !== "undefined" ? globalThis : window, () => {
  const COD = /^([A-Z]{2,6}-?\d[A-Z0-9]{1,14})\b[\s:–—-]*/;
  const UNIDAD = "UND|UNID|UN|NIU|PZA|PZS|PCS|DOC|JGO|KG|MT|GLN|LT";
  const SOLO_UNIDAD = new RegExp("^(?:" + UNIDAD + ")\\.?$", "i");
  const CANT_UNIDAD = new RegExp("^(\\d{1,5})\\s*(?:" + UNIDAD + ")\\b\\.?$",
      "i");
  const FILA_A4 = new RegExp("^(\\d{1,3})\\s+(\\d{1,5})\\s+(?:" + UNIDAD +
    ")\\s+(\\d{6,14}|-)\\s+(.*)$", "i");
  const FILA_A4_PEGADA = new RegExp("^(\\d{2,8})(?:" + UNIDAD +
    ")(\\d{6,14}|-)(.*)$", "i");
  const CABECERA =
    /(CANT\.?|CAN\.)\s*(P\.?\s*UNIT|UND|IMPORTE)|ITEM.*CANTIDAD/i;
  const FIN = new RegExp("^(SUBTOTAL|SUB TOTAL|SON:|VENTA NETA|" +
    "OP\\.?\\s*GRAVADA|OPERACI|IMPORTE TOTAL|TOTAL\\s*(S/|A PAGAR)|" +
    "I\\.?\\s*G\\.?\\s*V\\.?\\s*\\(|MONTO DE PAGO|GRACIAS|EFECTIVO|BANCO|" +
    "YAPE|CANCELADA|REPRESENTACI)", "i");
  const RUIDO = new RegExp("^(CANT|P\\.?UNIT|IMPORTE|FORMA DE PAGO|CAJERO|" +
    "CLIENTE|DIRECC|DNI|RUC|BOLETA|FACTURA|PROFORMA|FECHA|No asignado|No|" +
    "asignado)\\b", "i");
  const DINERO = /\d{1,3}(?:,\d{3})+\.\d{2}|\d+\.\d{2}/g;

  function _limpia(l) {
    return String(l || "").replace(/\s+/g, " ").trim();
  }

  function montos(linea) {
    const t = String(linea || "").trim();
    if (!/^[\d.,\s]+$/.test(t) || !/\.\d{2}/.test(t)) return null;
    const m = t.match(DINERO);
    return m ? m.map((x) => Number(x.replace(/,/g, ""))) : null;
  }

  function _separarMontos(resto) {
    const partes = String(resto || "").split(" ");
    const din = [];
    while (partes.length && /^[\d.,]+$/.test(partes[partes.length - 1]) &&
      /\.\d{2}$/.test(partes[partes.length - 1])) {
      din.unshift(partes.pop());
    }
    const texto = partes.join(" ");
    const m = montos(din.join(" "));
    return {texto: texto.trim(), importe: m ? m[m.length - 1] : 0};
  }

  function _item(codigo, desc, cant, ean, importe) {
    const it = {codigo: String(codigo || "").toUpperCase().replace(/-/g, ""),
      desc: _limpia(desc).replace(/\s*No asignado\s*$/i, ""), cant: cant || 1,
      ean: ean || ""};
    if (importe > 0) {
      it.importe = importe;
      it.precio = Math.round(importe / (cant || 1) * 100) / 100;
    }
    return it;
  }

  function _codigoDe(texto) {
    const m = String(texto || "").match(COD);
    if (!m) return {codigo: "", resto: String(texto || "")};
    return {codigo: m[1], resto: String(texto).slice(m[0].length)};
  }

  function parsear(raw) {
    const lineas = String(raw || "").replace(/\r/g, "").split("\n").map(_limpia)
        .filter(Boolean);
    let ini = lineas.findIndex((l) => CABECERA.test(l));
    ini = ini >= 0 ? ini + 1 : 0;
    const out = [];
    let cur = null;
    let esperaCant = false;
    const cerrar = () => {
      if (cur && cur.codigo) {
        out.push(_item(cur.codigo, cur.desc, cur.cant, cur.ean, cur.importe));
      }
      cur = null;
      esperaCant = false;
    };
    for (let i = ini; i < lineas.length; i++) {
      const l = lineas[i];
      if (FIN.test(l) && (cur || out.length)) break;
      let m = l.match(FILA_A4);
      let pegada = false;
      if (!m) {
        m = l.match(FILA_A4_PEGADA);
        pegada = !!m;
      }
      if (m) {
        cerrar();
        let cant;
        let resto;
        let ean;
        if (pegada) {
          const lead = m[1];
          const nro = String(out.length + 1);
          cant = lead.indexOf(nro) === 0 && lead.length > nro.length ?
            parseInt(lead.slice(nro.length), 10) || 1 : parseInt(lead, 10) || 1;
          ean = /^\d+$/.test(m[2]) ? m[2] : "";
          resto = m[3];
        } else {
          cant = parseInt(m[2], 10) || 1;
          ean = /^\d+$/.test(m[3]) ? m[3] : "";
          resto = m[4];
        }
        const sep = _separarMontos(resto);
        const c = _codigoDe(sep.texto);
        cur = {codigo: c.codigo, desc: c.resto, cant: cant, ean: ean,
          importe: sep.importe, a4: true};
        continue;
      }
      const mc = l.match(CANT_UNIDAD);
      if (mc && cur && !cur.a4) {
        cur.cant = parseInt(mc[1], 10) || 1;
        esperaCant = false;
        continue;
      }
      if (SOLO_UNIDAD.test(l) && cur) {
        esperaCant = true;
        continue;
      }
      if (/^\d{1,5}$/.test(l) && cur && SOLO_UNIDAD.test(lineas[i + 1] || "")) {
        cur.cant = parseInt(l, 10) || 1;
        continue;
      }
      const din = montos(l);
      if (din && cur) {
        const tok = l.split(" ");
        if (esperaCant && /^\d{1,5}$/.test(tok[0]) && tok.length > 1) {
          cur.cant = parseInt(tok[0], 10) || 1;
        }
        cur.importe = din[din.length - 1];
        esperaCant = false;
        if (!cur.a4) cerrar();
        continue;
      }
      const cd = _codigoDe(l);
      if (cd.codigo && !(cur && cur.a4 && !/^[A-Z]{2,6}-?\d/.test(l))) {
        cerrar();
        cur = {codigo: cd.codigo, desc: cd.resto, cant: 1};
        continue;
      }
      if (cur && !RUIDO.test(l) && !/^[\d.,\s]+$/.test(l)) {
        cur.desc = (cur.desc ? cur.desc + " " : "") + l;
      }
    }
    cerrar();
    return out;
  }

  return {parsear, montos};
});
