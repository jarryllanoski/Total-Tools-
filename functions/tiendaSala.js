"use strict";

const crypto = require("crypto");

const CUPO = 25;
const VENCE_MS = 12000;
const MAX_CHAT = 30;
const ESPERA_MSG_MS = 3000;
const MAX_TEXTO = 120;
const LOOKS = ["maestro", "electricista", "carpintera", "ingeniero",
  "jardinera", "soldador"];
const GROSERIAS = ["mierda", "puta", "puto", "cojud", "conchatu",
  "concha tu", "huevon", "webon", "carajo", "pendej", "imbecil", "idiota",
  "maric", "cabron", "verga", "chucha", "csm", "ctm", "ptm", "hdp"];

function _txt(v, max) {
  if (typeof v !== "string") return "";
  return Array.from(v.replace(/[\r\n\t]+/g, " "))
      .filter((c) => c.charCodeAt(0) >= 32 && c !== "<" && c !== ">")
      .join("").replace(/ +/g, " ").trim().slice(0, max);
}

function idValido(id) {
  return typeof id === "string" && /^p_[A-Za-z0-9]{12,24}$/.test(id);
}

function salaValida(s) {
  return typeof s === "string" &&
    /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(s);
}

function publico(id) {
  return crypto.createHash("sha256").update(String(id)).digest("hex")
      .slice(0, 8);
}

function apodo(v) {
  const a = _txt(v, 40).replace(/[^\p{L}\p{N} ._-]+/gu, "").trim()
      .slice(0, 16);
  return a && !groseria(a) ? a : "Visitante";
}

function _plano(t) {
  return String(t || "").toLowerCase().normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]+/g, "");
}

function groseria(t) {
  const p = " " + _plano(t).replace(/(.)\1+/g, "$1") + " ";
  const junto = p.replace(/ /g, "");
  return GROSERIAS.some((g) => p.indexOf(g) >= 0 ||
    (g.length >= 4 && junto.indexOf(g.replace(/ /g, "")) >= 0));
}

function datoPersonal(t) {
  const s = String(t || "");
  const digitos = s.replace(/[^0-9]/g, "");
  return /https?:|www\.|\.(com|pe|net|org|io|ly|me)\b/i.test(s) ||
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/.test(s) || /\d[\d\s.-]{6,}\d/.test(s) ||
    digitos.length >= 8;
}

function revisarMensaje(t) {
  const m = _txt(t, MAX_TEXTO);
  if (!m) return {ok: false, motivo: "vacio"};
  if (datoPersonal(m)) return {ok: false, motivo: "privado"};
  if (groseria(m)) return {ok: false, motivo: "groseria"};
  return {ok: true, t: m};
}

function num(v, max) {
  const n = Number(v);
  return isFinite(n) ? Math.max(0, Math.min(max, Math.round(n * 100) / 100)) :
    0;
}

function crear() {
  return {salas: new Map(), jugadores: new Map()};
}

function _limpiar(estado, ahora) {
  estado.jugadores.forEach((j, id) => {
    if (ahora - j.ts > VENCE_MS) {
      estado.jugadores.delete(id);
      const s = estado.salas.get(j.sala);
      if (s) {
        s.gente.delete(id);
        if (!s.gente.size && ahora - s.ultimo > VENCE_MS) {
          estado.salas.delete(j.sala);
        }
      }
    }
  });
}

function _salaPara(estado, tienda, ahora) {
  for (let n = 1; n < 200; n++) {
    const k = tienda + "#" + n;
    const s = estado.salas.get(k);
    if (!s) {
      const nueva = {k: k, gente: new Set(), chat: [], ultimo: ahora};
      estado.salas.set(k, nueva);
      return nueva;
    }
    if (s.gente.size < CUPO) return s;
  }
  return null;
}

function latido(estado, cuerpo, ahora) {
  const b = cuerpo || {};
  if (!idValido(b.id) || !salaValida(b.sala)) {
    return {ok: false, motivo: "dato"};
  }
  _limpiar(estado, ahora);
  let j = estado.jugadores.get(b.id);
  if (!j || j.tienda !== b.sala) {
    const s = _salaPara(estado, b.sala, ahora);
    if (!s) return {ok: false, motivo: "lleno"};
    j = {sala: s.k, tienda: b.sala, pub: publico(b.id), ultMsg: 0};
    s.gente.add(b.id);
    estado.jugadores.set(b.id, j);
  }
  j.x = num(b.x, 80);
  j.y = num(b.y, 80);
  j.dir = Number(b.dir) < 0 ? -1 : 1;
  j.look = LOOKS.indexOf(b.look) >= 0 ? b.look : LOOKS[0];
  j.apodo = b.apodo !== undefined || !j.apodo ? apodo(b.apodo) : j.apodo;
  j.andando = !!b.andando;
  j.carro = Math.max(0, Math.min(99, parseInt(b.carro, 10) || 0));
  j.ver = Array.isArray(b.ver) ? b.ver.filter((c) => typeof c === "string" &&
    /^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(c)).slice(0, 3) : [];
  j.ts = ahora;
  const sala = estado.salas.get(j.sala);
  let rechazo = "";
  if (b.msg) {
    const r = revisarMensaje(b.msg);
    if (!r.ok) rechazo = r.motivo;
    else if (ahora - j.ultMsg < ESPERA_MSG_MS) rechazo = "rapido";
    else {
      j.ultMsg = ahora;
      sala.chat.push({de: j.pub, a: j.apodo, t: r.t, ts: ahora});
      if (sala.chat.length > MAX_CHAT) {
        sala.chat.splice(0, sala.chat.length - MAX_CHAT);
      }
      sala.ultimo = ahora;
    }
  }
  const desde = Number(b.desde) || 0;
  const otros = [];
  sala.gente.forEach((id) => {
    if (id === b.id) return;
    const o = estado.jugadores.get(id);
    if (o) {
      otros.push({id: o.pub, x: o.x, y: o.y, dir: o.dir, look: o.look,
        apodo: o.apodo, andando: o.andando, carro: o.carro || 0,
        ver: o.ver || []});
    }
  });
  return {ok: true, sala: Number(j.sala.split("#")[1]) || 1, yo: j.pub,
    gente: sala.gente.size, otros: otros, rechazo: rechazo,
    chat: sala.chat.filter((m) => m.ts > desde)};
}

module.exports = {crear, latido, revisarMensaje, groseria, datoPersonal,
  apodo, idValido, salaValida, publico, CUPO, VENCE_MS, MAX_CHAT, LOOKS};
