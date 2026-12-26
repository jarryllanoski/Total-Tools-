"use strict";

function _lista(admins) {
  return (admins || []).map((x) => String(x || "").trim().toLowerCase())
      .filter((x) => x.indexOf("@") > 0);
}

function sobrantes(usuarios, admins) {
  const ok = _lista(admins);
  if (!ok.length) return [];
  return (usuarios || []).filter((u) => {
    if (!u || !u.uid) return false;
    const correo = String(u.email || "").trim().toLowerCase();
    return ok.indexOf(correo) < 0;
  }).map((u) => u.uid);
}

async function limpiar(auth, admins, registrar) {
  const ok = _lista(admins);
  if (ok.length < 1) return {revisadas: 0, borradas: 0, motivo: "SIN_LISTA"};
  let pagina;
  let revisadas = 0;
  const borrar = [];
  do {
    const r = await auth.listUsers(1000, pagina);
    revisadas += r.users.length;
    sobrantes(r.users, ok).forEach((uid) => borrar.push(uid));
    pagina = r.pageToken;
  } while (pagina);
  let borradas = 0;
  for (let i = 0; i < borrar.length; i += 1000) {
    const r = await auth.deleteUsers(borrar.slice(i, i + 1000));
    borradas += r.successCount || 0;
  }
  if (borradas && registrar) await registrar(borradas);
  return {revisadas, borradas};
}

module.exports = {sobrantes, limpiar};
