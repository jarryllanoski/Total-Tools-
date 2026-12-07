'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const E = require('./_entorno.js');

const VIEJOS = ['#8b949e', '#30363d', '#e6edf3', '#388bfd', '#1c2333', '#161b22', '#0d1117', '#3fb950', '#2ea043', '#a371f7', '#f85149', '#f78166', '#d29922', '#1f6feb'];

function bloque(css, sel) {
  const i = css.indexOf(sel);
  if (i < 0) return {};
  const j = css.indexOf('}', i);
  const out = {};
  css.slice(i, j).replace(/--([\w-]+):\s*([^;}]+)/g, (m, k, v) => { out[k] = v.trim(); });
  return out;
}

function resolver(vars, v, n) {
  if ((n || 0) > 10) return v;
  const m = /^var\(--([\w-]+)\)$/.exec(v);
  return m ? resolver(vars, vars[m[1]], (n || 0) + 1) : v;
}

function lum(hex) {
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function contraste(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

function cargarTema(o) {
  const mem = Object.assign({}, o.mem || {});
  const attrs = {};
  const meta = {content: ''};
  const marcados = [{t: 'auto', v: ''}, {t: 'oscuro', v: ''}, {t: 'claro', v: ''}];
  const doc = {readyState: 'complete', documentElement: {setAttribute: (k, v) => { attrs[k] = v; }, removeAttribute: (k) => { delete attrs[k]; }},
    querySelector: () => ({setAttribute: (k, v) => { meta.content = v; }}),
    querySelectorAll: (sel) => (sel === '[data-tema-op]' ? marcados.map((m) => ({getAttribute: () => m.t, setAttribute: (k, v) => { m.v = v; }})) : []), addEventListener() {}};
  const w = {document: doc, localStorage: o.lsRoto ? {getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); }} : {getItem: (k) => mem[k] || null, setItem: (k, v) => { mem[k] = v; }},
    matchMedia: () => ({matches: !!o.sistemaClaro, addEventListener() {}})};
  vm.runInNewContext(E.leerReal('panel/pantalla/tema.js'), {window: w});
  return {T: w.Tema, attrs, meta, mem, marcados};
}

module.exports = async ({bloque: b, ok}) => {
  const css = E.leerReal('panel/pantalla/tema.css');
  const oscuro = bloque(css, ':root{');
  const claro = Object.assign({}, oscuro, bloque(css, ':root[data-tema="claro"]{'));
  const auto = Object.assign({}, oscuro, bloque(css, ':root:not([data-tema="oscuro"]){'));

  b('Paleta: tres escalas de 12 tonos, en los dos temas');
  {
    const escalas = ['g', 't', 'r'].every((p) => Array.from({length: 12}, (_, i) => p + (i + 1)).every((k) => /^#[0-9a-f]{6}$/.test(oscuro[k]) && /^#[0-9a-f]{6}$/.test(claro[k])));
    ok(escalas, 'gris, teal y rojo con 12 tonos en oscuro y en claro');
    ok(oscuro.t9 === '#02787c' && claro.t9 === '#02787c' && oscuro.r9 === '#f70303' && claro.r9 === '#f70303', 'los colores exactos de la marca: teal #02787c y rojo #f70303');
    ok(JSON.stringify(Object.keys(bloque(css, ':root[data-tema="claro"]{')).sort()) === JSON.stringify(Object.keys(bloque(css, ':root:not([data-tema="oscuro"]){')).sort()),
       'el modo automático claro usa exactamente los mismos tonos que el claro elegido');
    ok(['fondo', 'superficie', 'borde', 'texto', 'texto-2', 'accion', 'accion-texto', 'peligro', 'peligro-texto'].every((k) => /^var\(--/.test(oscuro[k])),
       'el panel usa nombres con sentido, no tonos sueltos');
    ok(['bg', 'bg2', 'bd', 'text', 'text2', 'blue', 'green', 'red', 'purple', 'amber', 'blue-fill'].every((k) => /^var\(--/.test(oscuro[k])), 'los nombres viejos del panel apuntan a la paleta');
  }

  b('Contraste real (WCAG) en los dos temas');
  {
    const pares = [['texto', 'fondo', 7], ['texto', 'superficie', 7], ['texto-2', 'superficie', 4.5], ['texto-2', 'fondo', 4.5],
      ['accion-texto', 'superficie', 4.5], ['accion-texto', 'fondo', 4.5], ['sobre-accion', 'accion', 4.5], ['peligro-texto', 'superficie', 4.5]];
    [['oscuro', oscuro], ['claro', claro]].forEach(([n, v]) => {
      pares.forEach(([a, f, min]) => {
        const c = contraste(resolver(v, '#' === v[a][0] ? v[a] : 'var(--' + a + ')'), resolver(v, 'var(--' + f + ')'));
        ok(c >= min, n + ': ' + a + ' sobre ' + f + ' = ' + c.toFixed(2) + ' (mínimo ' + min + ')');
      });
    });
    ok(contraste(resolver(auto, 'var(--texto)'), resolver(auto, 'var(--fondo)')) >= 7, 'automático claro: texto legible');
  }

  b('Selector de tema: Automático, Oscuro y Claro');
  {
    const a = cargarTema({});
    ok(a.T.leer() === 'auto' && a.attrs['data-tema'] === undefined && a.attrs['data-modo'] === 'oscuro' && a.meta.content === '#0d1117', 'sin elegir: automático (sigue al sistema), en el oscuro clásico');
    ok(cargarTema({sistemaClaro: true}).meta.content === '#f6f7f8' && cargarTema({sistemaClaro: true}).T.efectivo('auto') === 'claro', 'automático con el celular en claro: barra clara');
    a.T.elegir('claro');
    ok(a.attrs['data-tema'] === 'claro' && a.mem.tt_tema === 'claro' && a.meta.content === '#f6f7f8' && a.marcados.find((m) => m.t === 'claro').v === 'true' &&
       a.marcados.find((m) => m.t === 'auto').v === 'false', 'elegir claro: se aplica, se recuerda y el botón queda marcado');
    a.T.elegir('auto');
    ok(a.attrs['data-tema'] === undefined && a.mem.tt_tema === 'auto', 'volver a automático');
    ok(a.T.elegir('rosado') === 'auto' && a.mem.tt_tema === 'auto', 'un valor inventado se ignora');
    ok(cargarTema({mem: {tt_tema: 'oscuro'}}).attrs['data-tema'] === 'oscuro', 'lo elegido se aplica al abrir');
    ok(cargarTema({mem: {tt_tema: '<script>'}}).T.leer() === 'auto', 'lo guardado se valida');
    const idx = E.leerReal('index.html');
    ok(/data-tema-op="auto" onclick="Tema\.elegir\('auto'\)">Automático/.test(idx) && /data-tema-op="claro"/.test(idx) && /data-tema-op="oscuro"/.test(idx), 'botones en Configuración → Apariencia');
  }

  b('Migración: no quedan colores viejos del panel');
  {
    const raiz = path.join(E.RAIZ, 'panel');
    const lista = [];
    const ir = (d) => fs.readdirSync(d, {withFileTypes: true}).forEach((x) => {
      const r = path.join(d, x.name);
      if (x.isDirectory()) ir(r); else if (/\.(js|css)$/.test(x.name)) lista.push(r);
    });
    ir(raiz);
    const quedan = [];
    lista.concat([path.join(E.RAIZ, 'panel.css'), path.join(E.RAIZ, 'index.html')]).forEach((f) => {
      const rel = path.relative(E.RAIZ, f);
      if (rel === 'panel/pedidos/print.js' || rel === 'panel/pantalla/tema.css' || rel === 'panel/pantalla/tema.js' || rel === 'panel/pantalla/clasico.css') return;
      fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        if (/strokeStyle|theme-color|#arranque|var\(--[\w-]+,#/.test(l)) return;
        VIEJOS.forEach((h) => { if (l.toLowerCase().includes(h)) quedan.push(rel + ':' + (i + 1) + ' ' + h); });
      });
    });
    ok(quedan.length === 0, '⚠️ ningún color de la paleta vieja en el panel (salvo la impresión en papel) ' + quedan.slice(0, 5).join(', '));
    const p = E.leerReal('panel.css');
    ok(/\.st-pend\{background:var\(--accion\)/.test(p) && /\.chip\.active\{background:var\(--texto\)/.test(p) && /\.tb-btn\.danger\{background:transparent;border-color:var\(--peligro-borde\)/.test(p),
       'jerarquía: teal solo para la acción, filtro activo invertido, rojo solo para borrar');
    ok(/prefers-reduced-motion: reduce/.test(p) && /:focus-visible\{outline:2px solid var\(--foco\)/.test(p), 'movimiento reducido y foco visible');
  }
  b('Estilo: Clásico (por defecto) o Total');
  {
    const a = cargarTema({});
    ok(a.T.leerEstilo() === 'clasico' && a.attrs['data-estilo'] === 'clasico', 'sin elegir: el estilo clásico');
    ok(cargarTema({sistemaClaro: true}).attrs['data-modo'] === 'claro' && cargarTema({sistemaClaro: true}).meta.content === '#f6f7f8',
       'el modo efectivo queda marcado (data-modo) también en Automático');
    a.T.elegirEstilo('total');
    ok(a.attrs['data-estilo'] === 'total' && a.mem.tt_estilo === 'total' && a.meta.content === '#0a0c0d', 'elegir Total: se aplica y se recuerda');
    ok(a.T.elegirEstilo('rosado') === 'total' && a.mem.tt_estilo === 'total', 'un estilo inventado se ignora');
    ok(cargarTema({mem: {tt_estilo: '<x>'}}).T.leerEstilo() === 'clasico', 'lo guardado se valida');
    ok(cargarTema({lsRoto: true}).T.leerEstilo() === 'clasico' && cargarTema({lsRoto: true}).attrs['data-estilo'] === 'clasico', 'sin almacenamiento (modo privado): clásico igual');
    ok(cargarTema({mem: {tt_tema: 'claro', tt_estilo: 'clasico'}}).attrs['data-modo'] === 'claro', 'claro elegido: data-modo claro');
    const idx = E.leerReal('index.html');
    ok(/data-estilo-op="clasico" onclick="Tema\.elegirEstilo\('clasico'\)">Clásico/.test(idx) && /data-estilo-op="total"/.test(idx), 'botones Clásico / Total en Configuración → Apariencia');
    ok(idx.indexOf('panel/pantalla/clasico.css') > idx.indexOf('panel.css?v='), 'clasico.css carga después de panel.css');
  }

  b('Clásico oscuro: la paleta de antes, solo donde corresponde');
  {
    const c = E.leerReal('panel/pantalla/clasico.css');
    const PRE = 'html[data-estilo="clasico"][data-modo="oscuro"]';
    const selectores = c.split('\n').filter((l) => l.indexOf('{') > 0).map((l) => l.slice(0, l.indexOf('{')));
    const fuera = selectores.filter((sel) => sel.split(',').some((p) => p.trim().indexOf(PRE) !== 0));
    ok(selectores.length > 100 && fuera.length === 0,
       '⚠️ cada regla (y cada parte de un selector con coma) es solo del clásico oscuro: el claro y el estilo Total no se tocan ' + fuera.slice(0, 2).join(' | '));
    const tok = bloque(c, 'html[data-estilo="clasico"][data-modo="oscuro"]{');
    ok(tok.bg === '#0d1117' && tok.bg2 === '#161b22' && tok.blue === '#388bfd' && tok['blue-fill'] === '#1f6feb' && tok.green === '#2ea043' && tok.purple === '#a371f7',
       'los colores exactos de antes (fondo #0d1117, tarjetas #161b22, azul #388bfd)');
    ok(/\.st-pend\{[^}]*color:var\(--red\)/.test(c) && /\.st-env\{[^}]*color:var\(--blue\)/.test(c) && /\.st-ent\{[^}]*color:var\(--green\)/.test(c) && /\.st-cust\{[^}]*color:var\(--purple\)/.test(c),
       'el botón de estado vuelve a pintarse por etapa');
    ok(/\.chip\.active\{background:var\(--blue-fill\)/.test(c) && /#sPend\{color:var\(--red\)\}/.test(c), 'filtro activo azul y números de colores, como antes');
    ok(/html\[data-estilo="clasico"\]\[data-modo="oscuro"\] \.ic\{background:none!important;-webkit-mask:none!important;mask:none!important/.test(c) &&
       /\.ic::before\{content:attr\(data-e\) "\\FE0F"\}/.test(c), 'emojis de colores en el oscuro clásico (el emoji original de cada ícono)');
    ok(/#sPend\+\.stat-l::before\{content:"\\1F7E1  " \/ ""\}/.test(c) && /#sEnt\+\.stat-l::before/.test(c), 'y los puntos de color junto a los números, como antes (sin que el lector de pantalla los lea)');
    ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(c), 'sin emojis escritos en el código: se usan sus códigos');
    ok(/\.tema-sel button\[aria-pressed="true"\]\{background:var\(--blue-fill\);color:#fff\}/.test(c), 'en Apariencia, la opción elegida se ve (azul) en el oscuro clásico');
    const ep = E.leerReal('panel/pedidos/estados-papelera.js');
    ok(/\$\{isCur\?' sopt-actual':''\}/.test(ep) && !/brightness\(1\.3\)/.test(ep) && /\.sopt\.sopt-actual\{border-width:3px;border-color:var\(--accion\)/.test(E.leerReal('panel.css')),
       '⚠️ la etiqueta actual se marca con el color de acción (antes, en claro, su borde desaparecía)');
    const pares = [['texto', 'fondo', 7], ['texto', 'superficie', 7], ['texto-2', 'superficie', 4.5], ['texto-2', 'fondo', 4.5],
      ['accion-texto', 'superficie', 4.5], ['sobre-accion', 'accion', 4.5], ['peligro-texto', 'superficie', 4.5]];
    pares.forEach(([x, y, min]) => {
      const k = contraste(tok[x], tok[y]);
      ok(k >= min, 'clásico oscuro: ' + x + ' sobre ' + y + ' = ' + k.toFixed(2) + ' (mínimo ' + min + ')');
    });
  }
};
