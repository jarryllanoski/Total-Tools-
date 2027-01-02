'use strict';
const fs = require('fs');
const path = require('path');
const E = require('./_entorno.js');
const N = require('./_navegador.js');

const TOPES = {
  'index.html': {kb: 900, archivos: 85},
  'seguimiento.html': {kb: 230, archivos: 14},
  'formulario.html': {kb: 270, archivos: 26},
  'tienda.html': {kb: 60, archivos: 3},
};
const MAX_ARCHIVO_KB = 70;

function recursos(html) {
  const t = E.leerReal(html);
  return (t.match(/(?:src|href)="([^"]+\.(?:js|css))(?:\?[^"]*)?"/g) || [])
    .map((m) => /="([^"?]+)/.exec(m)[1]).filter((r) => !/^https?:/.test(r));
}

module.exports = async ({bloque, ok}) => {
  bloque('Presupuesto de peso: cada página carga lo justo');
  {
    Object.entries(TOPES).forEach(([html, tope]) => {
      const r = recursos(html);
      const kb = Math.round(r.reduce((t, f) => t + fs.statSync(path.join(E.RAIZ, f)).size, 0) / 1024);
      ok(kb <= tope.kb && r.length <= tope.archivos, html + ': ' + kb + ' KB en ' + r.length + ' archivos (tope ' + tope.kb + ' KB y ' + tope.archivos + ')');
    });
    const grandes = [...new Set(Object.keys(TOPES).flatMap(recursos))].map((f) => [f, Math.round(fs.statSync(path.join(E.RAIZ, f)).size / 1024)]).filter((x) => x[1] > MAX_ARCHIVO_KB);
    ok(grandes.length === 0, 'ningún archivo pasa de ' + MAX_ARCHIVO_KB + ' KB (si crece, se parte en módulos) ' + grandes.map((x) => x.join(' ')).join(', '));
    const aparte = ['cliente/tienda-recorrido.js', 'cliente/tienda-asesor.js', 'cliente/tienda-ficha.js', 'cliente/tienda-sala.js', 'cliente/tienda-plano.js', 'cliente/tienda-3d.js', 'cliente/tienda-3d-gente.js', 'cliente/tienda-3d-mundo.js', 'cliente/tienda-3d-caja.js'].map((f) => [f, Math.round(fs.statSync(path.join(E.RAIZ, f)).size / 1024)]);
    ok(aparte.every((x) => x[1] <= (/tienda-3d\.js$/.test(x[0]) ? 70 : 45)), 'las partes de la tienda que se cargan aparte pesan poco: ' + aparte.map((x) => x[0].split('/')[1] + ' ' + x[1] + ' KB').join(', '));
    const head = (h) => { const t = fs.readFileSync(path.join(E.RAIZ, h), 'utf8'); return t.slice(0, t.indexOf('</head>')); };
    const bloquean = (h) => (head(h).match(/<script(?![^>]*\b(?:defer|async)\b)[^>]*\bsrc="[^"]+"/g) || []);
    ok(bloquean('index.html').length === 1 && /tema\.js/.test(bloquean('index.html')[0]), 'en el panel solo el tema carga antes de pintar (evita el parpadeo claro/oscuro)');
    ok(bloquean('seguimiento.html').length === 0 && bloquean('formulario.html').length === 0, 'el seguimiento y el formulario no bloquean la primera pintura');
  }

  bloque('Presupuesto de tiempo en un navegador de verdad');
  const nav = await N.abrir();
  if (!nav) { ok(true, '(sin Playwright en este entorno: se omite la medición en navegador)'); return; }
  try {
    const p = await nav.pagina({reloj: false, tema: 'oscuro'});
    const t0 = Date.now();
    await p.goto(nav.base + 'index.html', {waitUntil: 'load'});
    const carga = Date.now() - t0;
    ok(carga < 3000, 'el panel carga en ' + carga + ' ms (tope 3000)');
    await p.waitForTimeout(800);
    const r = await p.evaluate((ships) => {
      ['authOverlay', 'arranque'].forEach((id) => { const e = document.getElementById(id); if (e) e.remove(); });
      window._nubeLista = true; S.shipments = ships;
      const m = (f) => { const a = performance.now(); f(); return performance.now() - a; };
      const primera = m(() => renderYa());
      const nodos = document.getElementsByTagName('*').length;
      document.getElementById('fSearch').value = 'cliente demo 2';
      const buscar = m(() => renderYa());
      document.getElementById('fSearch').value = '';
      renderYa();
      return {primera: Math.round(primera), buscar: Math.round(buscar), nodos, tarjetas: document.querySelectorAll('.card[data-id]').length};
    }, N.PEDIDOS(1000));
    ok(r.tarjetas === 50, 'con 1000 pedidos se pintan 50 tarjetas, no 1000');
    ok(r.primera < 150, 'pintar la lista con 1000 pedidos: ' + r.primera + ' ms (tope 150; un cuadro se nota a partir de ~100)');
    ok(r.buscar < 100, 'buscar entre 1000 pedidos: ' + r.buscar + ' ms (tope 100)');
    ok(r.nodos < 3500, 'la página tiene ' + r.nodos + ' elementos (tope 3500: menos memoria en celulares baratos)');
    ok(p.errores.length === 0, 'sin errores en la página ' + p.errores.join(' | '));
    await p.context().close();

    const ped = {id: 'id_1790000000001', name: 'MARIA DEMO', createdAt: new Date(N.AHORA).toISOString(), status: 'ENVIADO', courier: 'DELIVERY', code: 'X'};
    const ps = await nav.pagina({reloj: false, api: (a) => (a === 'track' ? {status: 'ok', order: ped} : null)});
    const t1 = Date.now();
    await ps.goto(nav.base + 'seguimiento.html?seg=t1_' + 'A'.repeat(22));
    await ps.waitForSelector('.track-card', {timeout: 15000});
    const seg = Date.now() - t1;
    ok(seg < 2500, 'el cliente ve su pedido en ' + seg + ' ms con la red al instante (tope 2500)');
    await ps.context().close();
  } finally {
    await nav.cerrar();
  }
};
