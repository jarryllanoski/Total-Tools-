'use strict';
const E = require('./_entorno.js');
const N = require('./_navegador.js');

module.exports = async ({bloque, ok}) => {
  const src = E.leerReal('panel/config/catalogo.js');
  const fi = E.leerReal('panel/config/fichas.js');

  bloque('Catálogo del panel: botones simples y sin borrar por accidente');
  {
    ok(!/traer20|Probar con los primeros 20|Traer solo fotos|data-borrarfotos|data-fi="borrar"/.test(src + fi), 'se fueron «Probar con los primeros 20», «Traer solo fotos» y los botones de borrar sueltos');
    ok(!/global\.confirm\('¿Borrar TODAS/.test(src + fi), 'borrar ya no depende de un «Aceptar» que se toca sin leer');
    ok(/'<button type="button" class="ct-b pri" data-fi="completar">✨ Completar catálogo \(fotos y fichas\)<\/button>' \+ riesgoHtml\('fotos'/.test(src) && /deSafari\(\) === 1 \? 'Borrar la foto traída de Safari' : 'Borrar las ' \+ deSafari\(\) \+ ' fotos traídas de Safari'/.test(src), 'Fotos: un solo botón principal y la zona de riesgo aparte');
    ok(/<details class="ct-mas"><summary>Más opciones<\/summary><button type="button" class="ct-b" data-fi="traer">📄 Traer solo fichas<\/button><\/details>/.test(fi), 'Fichas: lo demás va en «Más opciones»');
    ok(/data-publicar' \+ \(_v\.publicando \? ' disabled aria-busy="true">⏳ Publicando…' : '>🚀 Publicar ahora'\)/.test(src) && /if\(_v\.publicando\) return;\n    _v\.publicando = true;/.test(src), 'Publicar se desactiva y muestra progreso mientras trabaja (no se publica dos veces)');
    ok(/if\(b\.hasAttribute\('data-parar'\)\)\{ _v\.parar = true; b\.disabled = true; b\.textContent = 'Deteniendo…'; return; \}/.test(src), 'Detener responde al instante');
  }

  const chromium = N.disponible();
  if (!chromium) return;
  bloque('Zona de riesgo en el navegador: BORRAR, 10 segundos y Cancelar');
  {
    const b = await chromium.launch();
    const p = await b.newPage({viewport: {width: 390, height: 844}});
    await p.clock.install();
    await p.setContent('<!doctype html><html data-tema="claro"><body><div id="x"></div></body></html>');
    await p.addScriptTag({content: src.replace(/\}\)\(window\);\s*$/, 'global.__paso = riesgoPaso; global.__R = RIESGOS; global.__pintar = function(){}; RIESGOS.fotos = function(){ global.__borradas = (global.__borradas || 0) + 1; };\n})(window);')});
    await p.evaluate(() => {
      document.getElementById('x').innerHTML = window.Catalogo.riesgoHtml('fotos', 'Borrar las 12 fotos traídas de Safari', 12);
      document.getElementById('x').addEventListener('click', (e) => { const t = e.target.closest('button'); if (t) window.__paso(t); });
      document.querySelector('details').open = true;
    });
    ok(await p.textContent('[data-riesgo]') === '🗑️ Borrar las 12 fotos traídas de Safari', 'dice exactamente qué y cuántas se borran');
    ok(await p.evaluate(() => window.Catalogo.riesgoHtml('fotos', 'x', 0) === ''), 'si no hay nada que borrar, no aparece');
    await p.click('[data-riesgo]');
    ok(await p.isDisabled('[data-riesgo-si]'), 'el botón de borrar empieza apagado');
    await p.fill('[data-riesgo-in]', 'borrar');
    ok(await p.isDisabled('[data-riesgo-si]'), 'hay que escribir BORRAR tal cual');
    await p.evaluate(() => { const x = document.querySelector('[data-riesgo-si]'); x.disabled = false; x.click(); });
    await p.clock.runFor(11000);
    ok(!(await p.evaluate(() => window.__borradas)), 'aunque fuercen el botón, sin BORRAR escrito no hace nada');
    await p.fill('[data-riesgo-in]', 'BORRAR');
    await p.click('[data-riesgo-si]');
    await p.clock.runFor(5000);
    ok(/Se borra en 5 s/.test(await p.textContent('[data-riesgo-si]')) && !(await p.evaluate(() => window.__borradas)), 'cuenta regresiva visible; todavía no borra');
    await p.click('[data-riesgo-no]');
    await p.clock.runFor(8000);
    ok(!(await p.evaluate(() => window.__borradas)), 'Cancelar durante la cuenta lo detiene');
    await p.evaluate(() => { document.getElementById('x').innerHTML = window.Catalogo.riesgoHtml('fotos', 'Borrar', 3); document.querySelector('details').open = true; });
    await p.click('[data-riesgo]');
    await p.fill('[data-riesgo-in]', 'BORRAR');
    await p.click('[data-riesgo-si]');
    await p.clock.runFor(9000);
    ok(!(await p.evaluate(() => window.__borradas)), 'a los 9 segundos aún no');
    await p.clock.runFor(1500);
    ok(await p.evaluate(() => window.__borradas) === 1, 'a los 10 segundos borra una sola vez');
    await p.evaluate(() => { document.getElementById('x').innerHTML = window.Catalogo.riesgoHtml('fotos', 'Borrar', 3); document.querySelector('details').open = true; });
    await p.click('[data-riesgo]');
    await p.fill('[data-riesgo-in]', 'BORRAR');
    await p.click('[data-riesgo-si]');
    await p.clock.runFor(3000);
    await p.evaluate(() => { document.getElementById('x').innerHTML = ''; });
    await p.clock.runFor(10000);
    ok(await p.evaluate(() => window.__borradas) === 1, 'si cierras la hoja durante la cuenta, no borra');
    await b.close();
  }
};
