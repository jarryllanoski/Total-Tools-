'use strict';
const N = require('./_navegador.js');

const PELIGROSOS = /Cerrar sesión|Borrar|Eliminar|Mover|Limpiar todo|Vaciar|papelera/i;

async function tocarTodo(p, selector, ok, nombre) {
  const cuenta = await p.evaluate((sel) => document.querySelectorAll(sel).length, selector);
  let tocados = 0;
  for (let i = 0; i < cuenta; i++) {
    const info = await p.evaluate(({sel, i}) => {
      const b = document.querySelectorAll(sel)[i];
      if (!b) return null;
      const r = b.getBoundingClientRect();
      const t = (b.getAttribute('aria-label') || b.title || b.textContent || '').trim().slice(0, 40);
      return {t, visible: r.width > 0 && r.height > 0 && !b.disabled};
    }, {sel: selector, i});
    if (!info || !info.visible || PELIGROSOS.test(info.t)) continue;
    const antes = p.errores.length;
    await p.evaluate(({sel, i}) => { const b = document.querySelectorAll(sel)[i]; if (b) b.click(); }, {sel: selector, i});
    await p.clock.runFor(700);
    if (p.errores.length > antes) ok(false, nombre + ': «' + info.t + '» dio error: ' + p.errores.slice(antes).join(' | '));
    tocados++;
    await p.evaluate(() => {
      document.querySelectorAll('.overlay.open').forEach((o) => o.classList.remove('open'));
      document.querySelectorAll('.on').forEach((o) => { if (/hoja|Ov$/i.test(o.id || o.className)) o.classList.remove('on'); });
      ['notifyPanel', 'actPanel', 'garPanel', 'paletaOv'].forEach((id) => { const e = document.getElementById(id); if (e) e.classList.remove('open', 'on'); });
      if (window.PrintModule) PrintModule.close();
      if (typeof cerrarToast === 'function') cerrarToast();
    });
    await p.clock.runFor(300);
  }
  return tocados;
}

module.exports = async ({bloque, ok}) => {
  bloque('Todos los botones responden sin errores (celular y PC, oscuro y claro)');
  const nav = await N.abrir();
  if (!nav) { ok(true, '(sin Playwright en este entorno: se omite)'); return; }
  try {
    for (const [nom, vp, tema] of [['celular oscuro', null, 'oscuro'], ['PC claro', {width: 1280, height: 860}, 'claro']]) {
      const ships = N.PEDIDOS(3).map((s, i) => i === 0 ? Object.assign(s, {courier: 'SHALOM', status: 'ENVIADO', trackingOrderNumber: '109754322', trackingOrderCode: 'HDJH', trackingStatus: 'En tránsito'}) : s);
      const o = {tema, ships}; if (vp) o.viewport = vp;
      const p = await N.panel(nav, o);
      await p.evaluate(() => {
        window.open = () => null;
        window.waOpen = () => null;
        window._fbBitacoraLeer = async () => ({a: [], v: [], t: ''});
        window._fbComprasMes = async () => ({});
        window._fbStockListar = async () => [];
        try { navigator.clipboard.writeText = async () => {}; } catch (e) {}
        if (typeof cerrarToast === 'function') cerrarToast();
      });
      await p.clock.runFor(1500);
      const h = await tocarTodo(p, '.hdr button', ok, nom + ' · encabezado');
      const b = await tocarTodo(p, '.toolbar button, .tb-btn', ok, nom + ' · barra');
      await p.evaluate(() => { goPage('envios'); setFilt('ENVIADO'); }); await p.clock.runFor(600);
      const t = await tocarTodo(p, '.trk-block button', ok, nom + ' · bloque de Shalom');
      await p.evaluate(() => { goPage('envios'); setFilt(''); }); await p.clock.runFor(600);
      const c = await tocarTodo(p, '.card .wa-btn', ok, nom + ' · tarjeta');
      ok(h >= 5 && b >= 3 && t >= 4 && c >= 3 && p.errores.length === 0, nom + ': ' + (h + b + t + c) + ' botones tocados (' + [h, b, t, c].join('/') + '), ninguno dio error' + (p.errores.length ? ' · ' + p.errores.join(' | ') : ''));
      await p.context().close();
    }
  } finally {
    await nav.cerrar();
  }
};
