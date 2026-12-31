'use strict';
const N = require('./_navegador.js');
const {auditar} = require('./_auditoria.js');

const IMG = 'https://firebasestorage.googleapis.com/v0/b/total-tools-24ce8.firebasestorage.app/o/catalogo%2Fimg%2F';
const CAT = {v: 1, slug: 'demo', nombre: 'Tienda Demo', aviso: 'Envíos a todo el Perú', tel: '900000000', ts: 1, op: {pr: 4.8, n: 23},
  cats: [{id: 'electricas', n: 'Eléctricas'}, {id: 'medicion', n: 'Medición'}, {id: 'manuales', n: 'Manuales'}],
  p: [{c: 'DEMO001', n: 'Taladro de prueba', k: 'electricas', p: 100, t: IMG + '1.svg?alt=media', m: IMG + '1.svg?alt=media', d: 'Ficha de prueba', de: 1},
    {c: 'DEMO002', n: 'Amoladora de prueba', k: 'electricas', p: 90, t: IMG + 'DEMO002-t.png?alt=media&v=a1', m: IMG + 'DEMO002-m.png?alt=media&v=a1'},
    {c: 'DEMO003', n: 'Wincha de prueba', k: 'medicion', p: 20, s: 0, f: 'k1', x: '5 m|19 mm'},
    {c: 'DEMO004', n: 'Martillo de prueba', k: 'manuales'},
    {c: 'DEMO005', n: 'Batería de prueba 20V', k: 'electricas'}, {c: 'DEMO006', n: 'Cargador de prueba', k: 'electricas'}, {c: 'DEMO007', n: 'Batería grande de prueba', k: 'electricas'}]};
const FICHA = {v: 1, c: 'DEMO003', e: [['Largo', '5 m'], ['Ancho de cinta', '19 mm'], ['Material', 'Acero'], ['Bloqueo', 'Sí'], ['Potencia', '1 HP'], ['Peso', '200 g'], ['Color', 'Negro'], ['Uso', 'Hogar'], ['Garantía', '6 meses'], ['Compatibilidad', 'DEMO001 / ZZNOESTA9 / DEMO005 / DEMO006 / DEMO007'], ['Motor', 'Sin escobillas de alta eficiencia'], ['Velocidad sin carga', '14000/16000/18000 rpm']], ap: 'Sirve para medir distancias en obra y en casa con precisión. También para marcar cortes en madera.', re: 'Guárdala seca.', ob: 'No la dobles.', ex: [], me: '8x7x4 cm', pe: '200 g', em: 'Blíster', ma: 'TOTAL', mod: 'DEMO003', ac: ['Clip para cinturón']};
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="white"/><rect x="40" y="80" width="120" height="40" fill="gray"/></svg>';

async function abrir(nav, vp, modo) {
  const p = await nav.pagina({viewport: vp, reloj: false});
  await p.context().addInitScript((m) => { try { localStorage.setItem('td_modo', m); } catch (e) {} }, modo || 'catalogo');
  await p.context().route(/firebasestorage\.googleapis\.com/, (r) => /catalogo%2Fdemo\.json/.test(r.request().url()) ? (p.sinCatalogo ? r.abort() : r.fulfill({json: CAT})) : /catalogo%2Ffichas%2FDEMO003\.json\?alt=media&v=k1/.test(r.request().url()) ? r.fulfill({json: FICHA}) : r.fulfill({contentType: 'image/svg+xml', body: SVG}));
  await p.context().route(/total-tools-24ce8\.web\.app\/img\//, (r) => (p.sinServicio ? r.fulfill({status: 404, body: ''}) : r.fulfill({contentType: 'image/svg+xml', body: SVG})));
  await p.context().route(/cloudfunctions\.net/, (r) => r.fulfill({json: {ok: true, otros: [], chat: [], gente: 1, sala: 1, yo: 'x', status: 'ok', m: []}}));
  return p;
}

module.exports = async ({bloque, ok}) => {
  bloque('Tienda pública en un navegador de verdad');
  const nav = await N.abrir();
  if (!nav) { ok(true, '(sin Playwright en este entorno: se omite)'); return; }
  try {
    const revisar = async (n, p) => {
      await p.evaluate(() => document.getAnimations().forEach((x) => { try { x.finish(); } catch (e) {} }));
      const r = await p.evaluate(auditar);
      ok(r.length === 0 && p.errores.length === 0, n + (r.length ? ' → ' + r.slice(0, 4).map((x) => x.tipo + ' ' + x.donde).join(' | ') : '') + (p.errores.length ? ' · errores: ' + p.errores.join(' | ') : ''));
    };
    for (const [nom, vp] of [['celular', {width: 390, height: 844}], ['computadora', {width: 1366, height: 860}]]) {
      const p = await abrir(nav, vp);
      await p.goto(nav.base + 'tienda.html?c=demo');
      await p.waitForSelector('.td-celda');
      ok((await p.$$('.td-celda')).length === 7 && (await p.textContent('#tdAviso')) === 'Envíos a todo el Perú', nom + ': catálogo con sus productos y aviso');
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), nom + ': sin desplazamiento de lado');
      await revisar(nom + ': catálogo accesible', p);
      await p.click('.td-cat[data-cat="medicion"]');
      ok((await p.$$('.td-celda')).length === 1, nom + ': filtrar por categoría');
      await p.click('.td-cat[data-cat=""]');
      await p.click('.td-celda[data-p="DEMO002"]');
      await p.waitForSelector('.td-compra');
      ok(/c=demo&p=DEMO002/.test(p.url()), nom + ': cada producto tiene su link');
      await revisar(nom + ': vista de producto accesible', p);
      ok(/Pronto agregaremos la ficha técnica/.test(await p.textContent('#tdFicha')) && !(await p.$('.td-info-btn[data-info]')) && (await p.$$('#tdFicha [data-preguntar]')).length === 1, nom + ': sin ficha avisa y ofrece preguntar, sin ⓘ vacío');
      await p.click('[data-agregar]');
      await p.click('[data-volver]');
      ok(await p.evaluate(() => document.getElementById('tdProducto').hidden), nom + ': «Volver» regresa al catálogo');
      await p.evaluate(() => Tienda.abrirProducto('DEMO003', true));
      await p.waitForSelector('#tdFicha .tf-tabla', {timeout: 5000});
      await p.click(nom === 'celular' ? '.td-solo-cel[data-info]' : '.td-info-btn[data-info]');
      await p.waitForFunction(() => { const r = document.getElementById('tdFicha').getBoundingClientRect(); return r.top >= 0 && r.top < 160; }, null, {timeout: 4000});
      ok(await p.evaluate(() => document.activeElement && document.activeElement.id === 'tdFicha' && !document.querySelector('[role="dialog"][aria-label="Información del producto"]')), nom + ': el ⓘ lleva a la ficha de la misma página (sin capa encima) y deja el foco ahí');
      ok((await p.$$('#tdFicha .tf-f')).length === 12 && (await p.$$('#tdFicha .tf-f:not([hidden])')).length === 8 && (await p.textContent('#tdChips')).replace(/\s+/g, '') === '5m19mm' && /Clip para cinturón/.test(await p.textContent('#tdFicha')) && /Caja 8x7x4 cm · 200 g · Blíster/.test(await p.textContent('#tdFicha')), nom + ': la ficha técnica se muestra ordenada (datos clave, 8 filas a la vista, incluye y caja)');
      ok(/★ 4\.8/.test(await p.textContent('.td-op')) && /23 clientes calificaron la tienda/.test(await p.textContent('.td-op')), nom + ': estrellas reales de la tienda junto al botón Agregar');
      await p.click('#tdFicha [data-tfver]');
      ok((await p.$$('#tdFicha .tf-f:not([hidden])')).length === 12 && (await p.textContent('#tdFicha [data-tfver]')) === 'Ver menos', nom + ': «Ver las 12» muestra todas');
      await p.click('#tdFicha [data-tfterm]');
      ok(/caballos de fuerza/.test(await p.textContent('#tdFicha .tf-def:not([hidden])')) && (await p.getAttribute('#tdFicha [data-tfterm]', 'aria-expanded')) === 'true', nom + ': tocar «Potencia» explica qué es HP');
      await p.click('#tdFicha [data-tfmas]');
      ok(/marcar cortes en madera/.test(await p.textContent('#tdFicha .tf-b')), nom + ': «Leer más» muestra todo el texto');
      ok((await p.$$('#tdFicha .tf-ir')).length === 4 && (await p.$$('#tdFicha .tf-cod')).length >= 1, nom + ': «Compatible con» solo muestra lo que está en el catálogo, y los códigos del texto se pueden tocar');
      ok(await p.evaluate(() => { const c = document.getElementById('tdFicha'); const caja = c.getBoundingClientRect(); return Array.from(c.querySelectorAll('.tf, .tf-f, .tf-b p')).every((e) => e.getBoundingClientRect().right <= caja.right + 1) && c.scrollWidth <= c.clientWidth; }), nom + ': con muchos compatibles y valores largos nada se sale de la pantalla (los compatibles se deslizan de lado)');
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), nom + ': la ficha abierta no desborda de lado');
      await revisar(nom + ': ficha técnica abierta accesible', p);
      await p.click('#tdFicha .tf-ir[data-tfir="DEMO001"]');
      await p.waitForFunction(() => /p=DEMO001/.test(location.search));
      ok(/Taladro de prueba/.test(await p.textContent('.td-nom')), nom + ': tocar un compatible abre ese producto');
      await p.click('[data-volver]');
      await p.waitForFunction(() => /p=DEMO003/.test(location.search) && document.querySelector('#tdFicha .tf-tabla'));
      ok(/Wincha de prueba/.test(await p.textContent('.td-nom')), nom + ': «Volver» desde el compatible regresa a la ficha anterior');
      ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), nom + ': la ficha no desborda de lado');
      await revisar(nom + ': ficha técnica accesible', p);
      if (nom === 'celular') {
        await p.click('[data-preguntar]');
        await p.waitForSelector('#asQ');
        ok(/su ficha técnica/.test(await p.textContent('#asMsgs')) && /¿Qué incluye\?/.test(await p.textContent('#asChips')), 'Toby ofrece contar lo que dice la ficha');
        await p.click('#asChips [data-ask="¿Qué incluye?"]');
        await p.waitForFunction(() => /Incluye: Clip para cinturón/.test(document.getElementById('asMsgs').textContent));
        await p.fill('#asQ', '¿cuánto pesa?');
        await p.press('#asQ', 'Enter');
        await p.waitForFunction(() => /Pesa 200 g/.test(document.getElementById('asMsgs').textContent));
        ok(true, 'Toby responde qué incluye y cuánto pesa con la ficha del producto');
        await p.click('[data-ascerrar]');
      }
      await p.click('[data-volver]');
      await p.click('#tdCarritoBtn');
      await p.waitForSelector('[data-pedir]');
      await revisar(nom + ': carrito accesible', p);
      await p.keyboard.press('Escape');
      await p.close();
    }
    const d = await abrir(nav, {width: 390, height: 844}, 'tienda');
    await d.goto(nav.base + 'tienda.html?c=demo');
    await d.waitForSelector('#rcPuerta .rc-pj');
    await revisar('entrada: elegir personaje accesible', d);
    await d.click('[data-entrar]');
    await d.waitForSelector('#rcLienzo');
    await d.waitForTimeout(300);
    ok(await d.evaluate(() => !!Recorrido.estado() && Recorrido.estado().mapa.gondolas.length === 3), 'la tienda recorrible arma sus 3 góndolas');
    ok(await d.evaluate(() => Recorrido.es3d === true && !!Recorrido.interno().delfi && !!Recorrido.interno().carro3d), 'con WebGL entra a la tienda 3D, con Delfi y tu carrito');
    await d.evaluate(() => Recorrido.abrirTira(Recorrido.interno().mapa.gondolas[0].cat));
    await d.waitForSelector('.t3-tira');
    await revisar('tienda 3D: barra de botones y estante accesibles', d);
    await d.click('[data-planta]');
    ok(await d.evaluate(() => Recorrido.interno().planta === true && document.querySelector('[data-planta]').getAttribute('aria-pressed') === 'true'), 'vista de planta se activa y lo anuncia');
    await d.click('[data-planta]');
    await d.evaluate(() => Recorrido.irAProducto('DEMO003'));
    await d.waitForSelector('.t3-vista', {timeout: 8000});
    ok(await d.evaluate(() => Recorrido.interno().viendo.p.c === 'DEMO003' && document.getElementById('tdProducto').hidden), 'caminar hasta un producto lo muestra dentro de la tienda 3D (sin salir a la página formal)');
    await d.waitForSelector('#t3Ficha .tf-tabla', {state: 'attached', timeout: 5000});
    await d.click('#t3Ficha summary');
    ok((await d.$$('#t3Ficha .tf-f')).length === 12 && (await d.$$('#t3Ficha .tf-chico')).length === 1 && /★ 4\.8/.test(await d.textContent('.t3-vista')) && !(await d.evaluate(() => document.getElementById('t3Chips').hidden)), 'en la tienda 3D el producto muestra su ficha técnica');
    await revisar('vista del producto en 3D accesible', d);
    await d.click('[data-vagregar]');
    await d.waitForTimeout(600);
    ok(await d.evaluate(() => Tienda.carrito().some((x) => x.c === 'DEMO003')), 'agregar desde la tienda 3D llena el carrito');
    await d.click('[data-asesor]');
    await d.waitForSelector('#asQ');
    await d.fill('#asQ', 'martillo');
    await d.press('#asQ', 'Enter');
    await d.waitForSelector('.as-prod');
    ok(/Martillo de prueba/.test(await d.textContent('#asMsgs')), 'Toby encuentra el producto');
    await revisar('chat del asesor accesible', d);
    await d.close();
    const nv = await abrir(nav, {width: 390, height: 844}, '');
    const pedidos3d = [];
    nv.on('request', (rq) => { if (/three\.min\.js|tienda-3d\.js|tienda-extra\.css/.test(rq.url())) pedidos3d.push(rq.url()); });
    await nv.goto(nav.base + 'tienda.html?c=demo');
    await nv.waitForSelector('.td-celda');
    await nv.waitForTimeout(1500);
    ok((await nv.$('.td-inv [data-entrar3d]')) && !(await nv.$('#rcPuerta:not([hidden])')) && pedidos3d.length === 0, 'visitante nuevo: ve el catálogo al instante, con invitación al 3D, y el motor 3D no se descarga');
    ok(await nv.evaluate(() => { const i = document.querySelector('.td-celda img'); return i && !i.hasAttribute('loading') && i.getAttribute('fetchpriority') === 'high'; }), 'la primera foto baja con prioridad');
    await revisar('catálogo con invitación accesible', nv);
    await nv.click('.td-inv [data-inv-no]');
    ok(!(await nv.$('.td-inv')) && await nv.evaluate(() => localStorage.getItem('td_inv') === 'no'), 'la invitación se oculta para siempre');
    await nv.click('#tdAsesorBtn');
    await nv.waitForSelector('#asChat:not([hidden])');
    ok(await nv.evaluate(() => getComputedStyle(document.getElementById('asChat')).position === 'fixed') && pedidos3d.some((u) => /tienda-extra\.css/.test(u)) && !pedidos3d.some((u) => /three/.test(u)), 'el chat trae sus estilos al abrirse, sin el motor 3D');
    await nv.close();
    const sv = await abrir(nav, {width: 390, height: 844});
    const pedidosImg = [];
    sv.on('request', (rq) => { if (/web\.app\/img\//.test(rq.url())) pedidosImg.push(rq.url()); });
    await sv.goto(nav.base + 'tienda.html?c=demo');
    await sv.waitForSelector('.td-celda[data-p="DEMO002"] img');
    await sv.waitForFunction(() => { const i = document.querySelector('.td-celda[data-p="DEMO002"] img'); return i && i.complete && i.naturalWidth > 0; });
    ok(pedidosImg.length >= 1 && pedidosImg.every((u) => /\/img\/(256|384|512|640)\/(avif|webp)\/DEMO002-m\.png\?v=a1$/.test(u)) && await sv.evaluate(() => /\/img\//.test(document.querySelector('.td-celda[data-p="DEMO002"] img').currentSrc)), 'celular: la grilla pide al servicio de fotos el tamaño justo para su pantalla');
    await sv.close();
    const caido = await abrir(nav, {width: 390, height: 844});
    caido.sinServicio = true;
    await caido.goto(nav.base + 'tienda.html?c=demo');
    await caido.waitForFunction(() => { const i = document.querySelector('.td-celda[data-p="DEMO002"] img'); return i && i.getAttribute('data-respaldo') === '1' && i.complete && i.naturalWidth > 0; }, null, {timeout: 8000});
    ok(/firebasestorage[^"]*DEMO002-t\.png/.test(await caido.evaluate(() => document.querySelector('.td-celda[data-p="DEMO002"] img').currentSrc)), 'si el servicio de fotos falla, la foto original se muestra igual');
    await caido.close();
    const sw = await abrir(nav, {width: 390, height: 844});
    await sw.goto(nav.base + 'tienda.html?c=demo');
    await sw.waitForSelector('.td-celda');
    const reg = await sw.evaluate(async () => { try { await navigator.serviceWorker.register('cliente/tienda-sw.js', {scope: 'tienda'}); await navigator.serviceWorker.ready; return true; } catch (e) { return String(e); } });
    await sw.reload();
    await sw.waitForSelector('.td-celda');
    const controla = await sw.evaluate(() => !!navigator.serviceWorker.controller);
    ok(reg === true && controla, 'el guardado de la tienda se activa y controla solo la tienda');
    sw.sinCatalogo = true;
    await sw.reload();
    await sw.waitForSelector('.td-celda', {timeout: 10000});
    ok((await sw.$$('.td-celda')).length === 7 && /Sin conexión: estás viendo el catálogo guardado/.test(await sw.textContent('body')), 'sin conexión muestra el catálogo guardado y lo avisa');
    await sw.close();
    const t = await abrir(nav, {width: 390, height: 844});
    await t.goto(nav.base + 'tienda.html?c=demo');
    await t.waitForSelector('.td-celda');
    await t.click('#tdAsesorBtn');
    await t.waitForSelector('#asChips [data-ask="Eléctricas"]');
    await t.click('#asChips [data-ask="Eléctricas"]');
    await t.waitForSelector('[data-vercat="electricas"]');
    ok(/En Eléctricas tenemos 5 productos/.test(await t.textContent('#asMsgs')) && (await t.$$('#asMsgs .as-prod')).length === 4 && !(await t.$('[data-humano]')), 'Toby entiende el botón de categoría: cuántos hay y 4 de ejemplo, sin pasar a una persona');
    await t.click('[data-vercat="electricas"]');
    ok(await t.evaluate(() => document.getElementById('asChat').hidden && document.querySelector('.td-cat[data-cat="electricas"]').getAttribute('aria-pressed') === 'true' && document.querySelectorAll('.td-celda').length === 5), '«Ver los 5» cierra el chat y filtra el catálogo');
    await t.click('#tdAsesorBtn');
    await t.fill('#asQ', 'zzqq');
    await t.press('#asQ', 'Enter');
    await t.waitForFunction(() => /No encontré «zzqq»/.test(document.getElementById('asMsgs').textContent));
    ok(!(await t.$('[data-humano]')) && (await t.$$('#asChips .as-chip')).length >= 2, 'a la primera falla da opciones, no pasa a una persona');
    await t.waitForTimeout(400);
    await t.fill('#asQ', 'wwkk');
    await t.press('#asQ', 'Enter');
    await t.waitForSelector('[data-humano]');
    ok(/Tampoco lo encuentro/.test(await t.textContent('#asMsgs')), 'a la segunda falla ofrece una persona');
    await t.fill('#asQ', '¿cuánto pesa la DEMO003?');
    await t.press('#asQ', 'Enter');
    await t.waitForFunction(() => /Según la ficha de Wincha de prueba: Pesa 200 g/.test(document.getElementById('asMsgs').textContent), null, {timeout: 6000});
    ok((await t.$$('#asMsgs .as-prod [data-agregar-c="DEMO003"]')).length >= 1, 'Toby lee la ficha de cualquier producto por su código y responde con su tarjeta');
    await t.click('[data-humano]');
    await t.waitForSelector('[data-volver-toby]:not([hidden])');
    ok(/Hablando con el equipo/.test(await t.textContent('#asEstado')), 'al pasar con el equipo, arriba dice quién responde');
    await t.click('[data-volver-toby]');
    ok(/Responde al instante/.test(await t.textContent('#asEstado')) && await t.isHidden('[data-volver-toby]'), '«Volver con Toby» lo devuelve al instante');
    await t.click('#asChips [data-ask="Medición"]');
    await t.waitForFunction(() => /En Medición tenemos 1 producto/.test(document.getElementById('asMsgs').textContent));
    ok(true, 'después de hablar con el equipo, Toby sigue respondiendo');
    await revisar('chat con categorías accesible', t);
    await t.close();
  } finally { await nav.cerrar(); }
};
