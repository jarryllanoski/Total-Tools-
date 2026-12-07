'use strict';
const fs = require('fs');
const path = require('path');
const N = require('./_navegador.js');

const CARPETA = path.join(__dirname, 'referencias');
const FALLAS = path.join(CARPETA, 'fallas');
const TOLERANCIA = 0.0002;
const HOY = new Date(N.AHORA).toISOString();
const BASE = {id: 'id_1790000000001', name: 'MARIA DEMO', createdAt: HOY, date: '2026-12-05', phone: '999000111', code: 'X'};

const PANTALLAS = [
  ['panel-oscuro', (nav) => N.panel(nav, {tema: 'oscuro', reclamo: true})],
  ['panel-claro', (nav) => N.panel(nav, {tema: 'claro', reclamo: true})],
  ['panel-pc-oscuro', (nav) => N.panel(nav, {tema: 'oscuro', reclamo: true, viewport: {width: 1280, height: 800}})],
  ['nuevo-envio-claro', async (nav) => { const p = await N.panel(nav, {tema: 'claro'}); await p.evaluate(() => openForm(null)); await p.clock.runFor(600); return p; }],
  ['ingreso-oscuro', async (nav) => { const p = await nav.pagina({tema: 'oscuro'}); await p.goto(nav.base + 'index.html'); await p.clock.runFor(3000); return p; }],
  ['seguimiento-viaje', (nav) => N.seguimiento(nav, Object.assign({}, BASE, {status: 'ENVIADO', courier: 'ENCOMIENDA SHALOM', shalomGuia: '12345678', shalomCodigo: 'AB12', trackingOrderNumber: '12345678', trackingStatus: 'EN TRANSITO', trackingLastUpdate: HOY}))],
  ['seguimiento-calificar', (nav) => N.seguimiento(nav, Object.assign({}, BASE, {status: 'FINALIZADO', courier: 'DELIVERY', address: 'Av. Inventada 123', resenaAbierta: true, frozen: true}))],
];

async function comparar(pagina, a, b) {
  return pagina.evaluate(async ([x, y]) => {
    const cargar = (s) => new Promise((ok, mal) => { const im = new Image(); im.onload = () => ok(im); im.onerror = mal; im.src = 'data:image/png;base64,' + s; });
    const [ia, ib] = await Promise.all([cargar(x), cargar(y)]);
    if (ia.width !== ib.width || ia.height !== ib.height) return {razon: 'tamaño ' + ia.width + 'x' + ia.height + ' vs ' + ib.width + 'x' + ib.height, parte: 1};
    const lienzo = (im) => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const k = c.getContext('2d'); k.drawImage(im, 0, 0); return [c, k.getImageData(0, 0, im.width, im.height)]; };
    const [, da] = lienzo(ia); const [cb, db] = lienzo(ib);
    const kb = cb.getContext('2d');
    const marca = kb.getImageData(0, 0, ib.width, ib.height);
    let distintos = 0;
    for (let i = 0; i < da.data.length; i += 4) {
      const d = Math.max(Math.abs(da.data[i] - db.data[i]), Math.abs(da.data[i + 1] - db.data[i + 1]), Math.abs(da.data[i + 2] - db.data[i + 2]));
      if (d > 32) { distintos++; marca.data[i] = 255; marca.data[i + 1] = 0; marca.data[i + 2] = 255; marca.data[i + 3] = 255; }
    }
    kb.putImageData(marca, 0, 0);
    return {parte: distintos / (da.data.length / 4), diff: cb.toDataURL('image/png').split(',')[1]};
  }, [a.toString('base64'), b.toString('base64')]);
}

module.exports = async ({bloque, ok}) => {
  bloque('Capturas comparadas: ninguna pantalla cambia sin querer');
  const nav = await N.abrir();
  if (!nav) { ok(true, '(sin Playwright en este entorno: se omiten las capturas)'); return; }
  const actualizar = !!process.env.ACTUALIZAR_CAPTURAS;
  fs.mkdirSync(CARPETA, {recursive: true});
  try {
    const lienzo = await nav.pagina({});
    await lienzo.goto('about:blank');
    for (const [nombre, abrir] of PANTALLAS) {
      const p = await abrir(nav);
      await p.evaluate(() => document.getAnimations().forEach((x) => { try { x.finish(); } catch (e) {} }));
      const foto = await p.screenshot({animations: 'disabled', caret: 'hide', fullPage: true});
      await p.context().close();
      const ref = path.join(CARPETA, nombre + '.png');
      if (actualizar || !fs.existsSync(ref)) {
        fs.writeFileSync(ref, foto);
        ok(true, nombre + ': referencia guardada');
        continue;
      }
      const r = await comparar(lienzo, fs.readFileSync(ref), foto);
      const bien = !r.razon && r.parte <= TOLERANCIA;
      if (!bien) {
        fs.mkdirSync(FALLAS, {recursive: true});
        fs.writeFileSync(path.join(FALLAS, nombre + '-ahora.png'), foto);
        if (r.diff) fs.writeFileSync(path.join(FALLAS, nombre + '-diferencia.png'), Buffer.from(r.diff, 'base64'));
      }
      ok(bien, nombre + ': ' + (r.razon || ((r.parte * 100).toFixed(2) + '% distinto')) + ' (tope ' + (TOLERANCIA * 100) + '%)' +
        (bien ? '' : ' → mira tests/referencias/fallas; si el cambio es a propósito: ACTUALIZAR_CAPTURAS=1 node tests/correr.js pantallas'));
    }
  } finally {
    await nav.cerrar();
  }
};
