'use strict';
const fs = require('fs');
const path = require('path');
const E = require('./_entorno.js');

const BASE = require('./colores-base.json');
const PALETA = ['panel/pantalla/tema.css', 'panel/pantalla/tema.js', 'panel/pantalla/clasico.css'];
const COLOR = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;
const CARPETAS = ['panel', 'cliente', 'narrador'];
const SUELTOS = ['index.html', 'formulario.html', 'seguimiento.html', 'tienda.html', 'panel.css', 'auth.js', 'loading-screen.js'];

function archivos() {
  const out = [];
  const ir = (rel) => fs.readdirSync(path.join(E.RAIZ, rel), {withFileTypes: true}).forEach((x) => {
    const r = rel + '/' + x.name;
    if (x.isDirectory()) ir(r);
    else if (/\.(js|css|html)$/.test(x.name)) out.push(r);
  });
  CARPETAS.forEach(ir);
  SUELTOS.filter((f) => fs.existsSync(path.join(E.RAIZ, f))).forEach((f) => out.push(f));
  return out.sort();
}

function contar(rel) {
  return (fs.readFileSync(path.join(E.RAIZ, rel), 'utf8').match(COLOR) || []).length;
}

module.exports = async ({bloque, ok}) => {
  bloque('Paleta: no se agregan colores escritos a mano');
  {
    const crecen = [];
    let total = 0;
    archivos().forEach((f) => {
      if (PALETA.indexOf(f) >= 0) return;
      const n = contar(f);
      total += n;
      const tope = Object.prototype.hasOwnProperty.call(BASE.archivos, f) ? BASE.archivos[f] : 0;
      if (n > tope) crecen.push(f + ' (' + n + ' > ' + tope + ')');
    });
    ok(crecen.length === 0, '⚠️ ningún archivo suma colores sueltos: usa los tokens de la paleta ' + crecen.join(', '));
    ok(total <= BASE.total, 'el total de colores sueltos no sube (hoy ' + total + ', tope ' + BASE.total + ')');
    ok(Object.keys(BASE.archivos).every((f) => fs.existsSync(path.join(E.RAIZ, f))), 'la base no tiene archivos que ya no existen');
  }
  bloque('CLAUDE.md: guía del proyecto, privada');
  {
    const g = E.leerReal('CLAUDE.md');
    ok(/node tests\/correr\.js/.test(g) && /docs\/INVARIANTES\.md/.test(g) && /tests\/colores\.test\.js/.test(g), 'tiene comandos, reglas y dónde está cada cosa');
    ok(g.split('\n').length < 200, 'corta (menos de 200 líneas)');
    ok(/\/\\\.md\$\/\.test\(f\)/.test(E.leerReal('herramientas/construir.mjs')), 'no se publica en la web (la compilación excluye los .md)');
    ok(/^CLAUDE\.local\.md$/m.test(E.leerReal('.gitignore')), 'las notas personales (CLAUDE.local.md) no se suben');
    ok(!/AIza|SHALOM_API_KEY=|BEGIN PRIVATE KEY/.test(g), 'sin claves');
  }
};
