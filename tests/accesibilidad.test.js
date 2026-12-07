'use strict';
const N = require('./_navegador.js');
const {auditar} = require('./_auditoria.js');

const HOY = new Date(N.AHORA).toISOString();
const BASE = {id: 'id_1790000000001', name: 'MARIA DEMO', createdAt: HOY, date: '2026-12-05', phone: '999000111', code: 'X'};
const SEG = {
  viaje: Object.assign({}, BASE, {status: 'ENVIADO', courier: 'ENCOMIENDA SHALOM', shalomGuia: '12345678', shalomCodigo: 'AB12', trackingOrderNumber: '12345678', trackingStatus: 'EN TRANSITO', trackingLastUpdate: HOY}),
  calificar: Object.assign({}, BASE, {status: 'FINALIZADO', courier: 'DELIVERY', address: 'Av. Inventada 123', resenaAbierta: true, frozen: true}),
  garantia: Object.assign({}, BASE, {status: 'FINALIZADO', courier: 'DELIVERY', resena: {estrellas: 5, texto: 'Bien'}, reclamo: {estado: 'EN REVISIÓN', tipo: 'falla', motivo: 'No enciende', fecha: HOY}, garantia: {hasta: '2027-12-05'}, frozen: true}),
};

function resumen(r) {
  const g = {};
  r.forEach((x) => { (g[x.tipo] = g[x.tipo] || new Set()).add(x.donde); });
  return Object.entries(g).map(([k, v]) => k + ': ' + [...v].slice(0, 4).join(' | ')).join(' · ');
}

module.exports = async ({bloque, ok}) => {
  bloque('Accesibilidad en un navegador de verdad: nombres, contraste, tamaño de toque');
  const nav = await N.abrir();
  if (!nav) { ok(true, '(sin Playwright en este entorno: se omite la revisión en navegador)'); return; }
  try {
    const revisar = async (n, p, antes) => {
      if (antes) { await p.evaluate(antes); await p.clock.runFor(600); }
      await p.evaluate(() => document.getAnimations().forEach((x) => { try { x.finish(); } catch (e) {} }));
      const r = await p.evaluate(auditar);
      ok(r.length === 0 && p.errores.length === 0, n + (r.length ? ' → ' + resumen(r) : '') + (p.errores.length ? ' · errores: ' + p.errores.join(' | ') : ''));
      await p.context().close();
    };
    const trampa = await nav.pagina({});
    await trampa.setContent('<html lang="es"><body style="background:#fff;margin:0">' +
      '<p style="color:#aaa;font-size:14px">texto gris claro</p>' +
      '<p style="color:#767676;font-size:14px">gris justo legible</p>' +
      '<button style="width:40px;height:40px"><svg width="10" height="10"></svg></button>' +
      '<button style="width:16px;height:16px;padding:0;margin:0">a</button><button style="width:16px;height:16px;padding:0;margin:0">b</button>' +
      '<button style="width:16px;height:16px;padding:0;margin:0 0 0 40px">solo</button>' +
      '<img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="20" height="20">' +
      '<button aria-disabled="true" style="color:#ddd;width:40px;height:40px">apagado</button></body></html>');
    const tr = await trampa.evaluate(auditar);
    const hay = (tipo, t) => tr.some((x) => x.tipo === tipo && x.donde.indexOf(t) >= 0);
    ok(hay('contraste', 'texto gris claro') && !hay('contraste', 'gris justo legible'), 'la revisión detecta texto con poco contraste (y acepta el que alcanza 4.5)');
    ok(hay('sin-nombre', 'button') && hay('img-sin-alt', 'img'), 'detecta botones sin nombre e imágenes sin descripción');
    ok(hay('toque-chico', '«a»') && hay('toque-chico', '«b»') && !hay('toque-chico', '«solo»'), 'detecta botones chicos amontonados (y acepta uno chico con espacio alrededor, como dice WCAG 2.2)');
    ok(!hay('contraste', 'apagado'), 'un botón apagado no cuenta para el contraste');
    await trampa.context().close();
    for (const t of ['oscuro', 'claro']) {
      await revisar('panel ' + t + ': lista y «Requiere atención»', await N.panel(nav, {tema: t, reclamo: true}));
      await revisar('panel ' + t + ': nuevo envío', await N.panel(nav, {tema: t}), () => openForm(null));
      await revisar('panel ' + t + ': bandeja de garantías', await N.panel(nav, {tema: t, reclamo: true}), () => GarantiasBandeja.toggle());
      await revisar('panel ' + t + ': configuración', await N.panel(nav, {tema: t}), () => goPage('configurar'));
    }
    const pk = await N.panel(nav, {tema: 'oscuro'});
    await pk.evaluate(() => goPage('configurar')); await pk.clock.runFor(600);
    const sw = await pk.evaluate(() => { const t = document.querySelector('.tgl-row .tgl'); return {rol: t.getAttribute('role'), nombre: t.getAttribute('aria-label'), marcado: t.getAttribute('aria-checked'), tab: t.tabIndex}; });
    ok(sw.rol === 'switch' && sw.nombre === 'Notificar por WhatsApp' && sw.marcado === 'true' && sw.tab === 0, 'los interruptores se anuncian como interruptor, con su nombre y si están prendidos');
    await pk.evaluate(() => document.querySelector('.tgl-row .tgl').focus());
    await pk.keyboard.press('Space'); await pk.clock.runFor(100);
    ok(await pk.evaluate(() => { const t = document.querySelector('.tgl-row .tgl'); return !t.classList.contains('on') && t.getAttribute('aria-checked') === 'false'; }), '⚠️ se prenden y apagan con el teclado (Espacio), y el lector se entera');
    await pk.keyboard.press('Enter'); await pk.clock.runFor(100);
    ok(await pk.evaluate(() => document.querySelector('.tgl-row .tgl').classList.contains('on')), 'y con Enter');
    const chk = await pk.evaluate(() => { goPage('envios'); renderYa(); const c = document.querySelector('.card .chk'); return c ? c.getAttribute('role') + '|' + c.getAttribute('aria-label') : ''; });
    await pk.clock.runFor(100);
    ok(chk === 'checkbox|Seleccionar pedido' || (await pk.evaluate(() => { const c = document.querySelector('.card .chk'); return c && c.getAttribute('role') === 'checkbox'; })), 'la casilla de cada tarjeta es una casilla de verdad');
    ok(await pk.evaluate(() => document.querySelectorAll('[onclick]:not(button):not(a):not(input):not(select):not(textarea):not(label):not([role])').length === 0), 'ningún elemento clicable queda sin rol');
    await pk.context().close();
    for (const [n, ped] of Object.entries(SEG)) await revisar('seguimiento: ' + n, await N.seguimiento(nav, ped));
    const pf = await nav.pagina({});
    await pf.goto(nav.base + 'formulario.html'); await pf.clock.runFor(4000);
    await revisar('formulario del cliente', pf);
    const pl = await nav.pagina({tema: 'oscuro'});
    await pl.goto(nav.base + 'index.html'); await pl.clock.runFor(3000);
    await revisar('pantalla de ingreso', pl);
  } finally {
    await nav.cerrar();
  }

  bloque('Accesibilidad: reglas que no dependen del navegador');
  {
    const E = require('./_entorno.js');
    const idx = E.leerReal('index.html');
    const sinNombre = (idx.match(/<button[^>]*>\s*(?:[^\w\s<]|\s)+<\/button>/gu) || []).filter((b) => !/aria-label=|title=/.test(b));
    ok(sinNombre.length === 0, '⚠️ todo botón que solo tiene un ícono lleva nombre para el lector de pantalla ' + sinNombre.slice(0, 3).join(' '));
    ok(/<html lang="es"/.test(idx) && /<html lang="es"/.test(E.leerReal('seguimiento.html')) && /<html lang="es"/.test(E.leerReal('formulario.html')), 'las tres páginas declaran el idioma español');
    const seg = E.leerReal('cliente/seguimiento.js');
    ok((seg.match(/class="seg-op-est" role="img" aria-label=/g) || []).length === 2 && !/class="seg-op-est" aria-label=/.test(seg), 'las estrellas se leen como «4.8 de 5»');
  }
};
