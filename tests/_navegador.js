'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const E = require('./_entorno.js');

const TIPOS = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json'};
const AHORA = Date.parse('2026-12-07T15:00:00-05:00');

function disponible() {
  if (process.env.SIN_NAVEGADOR) return null;
  try { return require('playwright').chromium; } catch (e) { return null; }
}

async function abrir() {
  const chromium = disponible();
  if (!chromium) return null;
  const srv = http.createServer((req, res) => {
    const f = path.join(E.RAIZ, decodeURIComponent(req.url.split('?')[0]));
    if (!f.startsWith(E.RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    const cab = {'Content-Type': (TIPOS[path.extname(f)] || 'application/octet-stream') + '; charset=utf-8'};
    if (/\/cliente\/tienda-sw\.js$/.test(f)) cab['Service-Worker-Allowed'] = '/';
    res.writeHead(200, cab);
    fs.createReadStream(f).pipe(res);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch();
  return {
    base,
    async pagina(o) {
      const op = o || {};
      const ctx = await b.newContext({viewport: op.viewport || {width: 390, height: 844}, deviceScaleFactor: 1, reducedMotion: 'reduce', locale: 'es-PE', timezoneId: 'America/Lima'});
      await ctx.addInitScript((t) => {
        try { if (t) localStorage.setItem('tt_tema', t); } catch (e) {}
        Math.random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
      }, op.tema || '');
      await ctx.route(/gstatic\.com\/firebasejs/, (r) => r.fulfill({contentType: 'text/javascript', body: ''}));
      await ctx.route(/fonts\.(googleapis|gstatic)\.com|accounts\.google\.com|google-analytics|googletagmanager/, (r) => r.abort());
      await ctx.route(/cloudfunctions\.net|firestore\.googleapis|identitytoolkit|securetoken/, (r) => {
        const u = new URL(r.request().url());
        if (op.api) { const x = op.api(u.searchParams.get('action'), r.request()); if (x) return r.fulfill({json: x}); }
        return r.fulfill({json: {status: 'ok', config: {phone: '933724178', name: 'Total Tools'}}});
      });
      const p = await ctx.newPage();
      if (op.reloj !== false) await p.clock.install({time: AHORA});
      p.errores = [];
      p.on('pageerror', (e) => p.errores.push(e.message));
      return p;
    },
    async cerrar() { await b.close(); srv.close(); },
  };
}

const PEDIDOS = (n) => {
  const d = (h) => new Date(AHORA - h * 36e5).toISOString();
  const est = ['NUEVO PEDIDO', 'EN PROCESO', 'POR ALISTAR', 'ALISTADO', 'ENVIADO', 'LLEGÓ A DESTINO', 'PENDIENTE DE PAGO'];
  return Array.from({length: n}, (_, i) => ({id: 'id_' + (1790000000000 + i), name: 'CLIENTE DEMO ' + i, phone: '9' + String(10000000 + i), courier: i % 3 ? 'SHALOM' : 'DELIVERY',
    status: est[i % est.length], createdAt: d(i * 5), date: '2026-12-0' + (1 + (i % 7)), address: 'Av. Inventada ' + i, cost: String(10 + i), shalomGuia: i % 3 ? '1234' + i : ''}));
};

async function panel(nav, o) {
  const op = o || {};
  const p = await nav.pagina(op);
  await p.goto(nav.base + 'index.html');
  await p.clock.runFor(4000);
  await p.evaluate((x) => {
    ['authOverlay', 'arranque'].forEach((id) => { const e = document.getElementById(id); if (e) e.remove(); });
    window._nubeLista = true;
    document.body.style.display = 'none'; void document.body.offsetHeight; document.body.style.display = '';
    S.shipments = x.ships;
    if (x.marcar) S.shipments[0].reclamo = {estado: 'RECIBIDO', tipo: 'falla', motivo: 'No enciende'};
    renderYa();
  }, {ships: op.ships || PEDIDOS(8), marcar: op.reclamo});
  await p.clock.runFor(500);
  return p;
}

async function seguimiento(nav, pedido, o) {
  const op = Object.assign({}, o || {}, {tema: '', api: (a) => (a === 'track' ? {status: 'ok', order: pedido, opiniones: {n: 3, prom: 5, lista: [{estrellas: 5, texto: 'Muy rápido', de: 'Ana', mes: 'dic 2026'}]}} : null)});
  const p = await nav.pagina(op);
  await p.goto(nav.base + 'seguimiento.html?seg=t1_' + 'A'.repeat(22));
  await p.clock.runFor(6000);
  return p;
}

module.exports = {disponible, abrir, panel, seguimiento, PEDIDOS, AHORA};
