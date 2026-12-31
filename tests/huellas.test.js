'use strict';
const E = require('./_entorno.js');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {execFileSync} = require('child_process');

module.exports = async ({bloque, ok}) => {
  bloque('Cada archivo que se carga aparte lleva la huella de su contenido');
  {
    const src = E.leerReal('herramientas/construir.mjs');
    ok(/const SCRIPT = /.test(src) && /function huellaProfunda\(/.test(src) && /versionarScripts\(f, versionarRecursos\(/.test(src), 'la compilación cambia las versiones escritas a mano por huellas');
    ok(/var MODULOS = \{/.test(E.leerReal('panel/shalom/shalom.js')) && /var CARPETA = \{/.test(E.leerReal('panel/shalom/shalom.js')), 'los módulos del panel siguen en el formato que la compilación entiende');
    ok(/var VERSION = \d+;/.test(E.leerReal('panel/pantalla/ayuda-puerta.js')), 'la puerta de Ayuda sigue en el formato que la compilación entiende');
    if (!fs.existsSync(path.join(E.RAIZ, 'herramientas/node_modules/esbuild'))) {
      ok(true, '(sin las herramientas de compilación instaladas: se omite la compilación de prueba)');
      return;
    }
    const salida = fs.mkdtempSync(path.join(os.tmpdir(), 'huellas-'));
    try {
      execFileSync('node', ['construir.mjs', salida, 'https://total-tools-24ce8.web.app/'], {cwd: path.join(E.RAIZ, 'herramientas'), stdio: 'pipe'});
      const sh = fs.readFileSync(path.join(salida, 'panel/shalom/shalom.js'), 'utf8');
      const mods = /\{"registro-masivo":[^}]*\}/.exec(sh);
      const pares = mods ? [...mods[0].matchAll(/"?([a-z-]+)"?:"([^"]*)"/g)] : [];
      ok(pares.length >= 18 && pares.every((p) => /^[0-9a-f]{10}$/.test(p[2])), 'cada módulo del panel lleva la huella de su contenido (' + pares.length + ')');
      ok(pares.some((p) => p[1] === 'catalogo') && pares.some((p) => p[1] === 'fichas'), 'incluye Catálogo y Fichas');
      const lazy = [];
      for (const f of ['cliente/tienda.js', 'cliente/tienda-3d.js', 'cliente/tienda-recorrido.js', 'panel/config/fichas.js', 'panel/pantalla/ayuda-puerta.js', 'cliente/seguimiento.js']) {
        const t = fs.readFileSync(path.join(salida, f), 'utf8');
        for (const m of t.matchAll(/([A-Za-z0-9_./-]+\.(?:js|css))\?v=([A-Za-z0-9]+)/g)) lazy.push([f, m[1], m[2]]);
      }
      const malos = lazy.filter((x) => !/^[0-9a-f]{10}$/.test(x[2]));
      ok(lazy.length >= 14 && !malos.length, 'las partes de la tienda y del panel que se cargan aparte llevan huella (' + lazy.length + ')' + (malos.length ? ' → ' + malos.map((x) => x[1] + '?v=' + x[2]).join(', ') : ''));
      ok(/var VERSION=|VERSION="[0-9a-f]{10}"|="[0-9a-f]{10}"/.test(fs.readFileSync(path.join(salida, 'panel/pantalla/ayuda-puerta.js'), 'utf8')) && !/=34[;,]/.test(fs.readFileSync(path.join(salida, 'panel/pantalla/ayuda-puerta.js'), 'utf8')), 'la Ayuda también se versiona por su contenido');
      const v1 = lazy.find((x) => x[1] === 'cliente/tienda-ficha.js' && x[0] === 'cliente/tienda.js');
      const v2 = lazy.find((x) => x[1] === 'cliente/tienda-ficha.js' && x[0] === 'panel/config/fichas.js');
      ok(v1 && v2 && v1[2] === v2[2], 'el mismo archivo lleva la misma huella desde la tienda y desde el panel');
    } finally {
      fs.rmSync(salida, {recursive: true, force: true});
    }
  }
};
