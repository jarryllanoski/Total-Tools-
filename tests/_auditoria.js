'use strict';

function auditar() {
  const out = [];
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
      if (e.hasAttribute('hidden') || e.getAttribute('aria-hidden') === 'true') return false;
    }
    return true;
  };
  const donde = (el) => {
    const id = el.id ? '#' + el.id : '';
    const cl = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    const t = (el.textContent || el.getAttribute('placeholder') || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    return el.tagName.toLowerCase() + id + cl + (t ? ' «' + t + '»' : '');
  };
  const nombre = (el) => {
    const l = el.getAttribute('aria-label');
    if (l && l.trim()) return l.trim();
    const lb = el.getAttribute('aria-labelledby');
    if (lb) { const t = lb.split(/\s+/).map((i) => (document.getElementById(i) || {}).textContent || '').join(' ').trim(); if (t) return t; }
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
      if (el.id) { const lab = document.querySelector('label[for="' + CSS.escape(el.id) + '"]'); if (lab && lab.textContent.trim()) return lab.textContent.trim(); }
      const pl = el.closest('label'); if (pl && pl.textContent.trim()) return pl.textContent.trim();
      if (el.type === 'button' || el.type === 'submit') return (el.value || '').trim();
      return (el.getAttribute('title') || el.getAttribute('placeholder') || '').trim();
    }
    const copia = el.cloneNode(true);
    copia.querySelectorAll('[aria-hidden="true"]').forEach((x) => x.remove());
    const txt = (copia.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt) return txt;
    const img = el.querySelector('img[alt]'); if (img && img.alt.trim()) return img.alt.trim();
    const svgT = el.querySelector('svg title'); if (svgT && svgT.textContent.trim()) return svgT.textContent.trim();
    return (el.getAttribute('title') || '').trim();
  };
  const rgba = (s) => { const m = /rgba?\(([^)]+)\)/.exec(s || ''); if (!m) return null; const p = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const mezcla = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const fondo = (el) => {
    const capas = [];
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
      const c = rgba(cs.backgroundColor);
      if (c && c[3] > 0) { capas.push(c); if (c[3] >= 1) break; }
    }
    let r = [255, 255, 255, 1];
    for (let i = capas.length - 1; i >= 0; i--) r = mezcla(capas[i], r);
    return r;
  };
  const lum = (c) => { const f = c.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4))); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; };
  const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

  const interactivos = [...document.querySelectorAll('button, a[href], input:not([type=hidden]), select, textarea, [role=button], [onclick]')].filter(visible);
  const cajas = interactivos.map((el) => [el, el.getBoundingClientRect()]);
  const amontonado = (el, r) => {
    const cx = r.left + r.width / 2; const cy = r.top + r.height / 2;
    return cajas.some(([o, q]) => {
      if (o === el || o.contains(el) || el.contains(o)) return false;
      const ox = Math.max(q.left, Math.min(cx, q.right)); const oy = Math.max(q.top, Math.min(cy, q.bottom));
      const ancho = q.width < 24 || q.height < 24 ? 24 : 12;
      return Math.hypot(ox - cx, oy - cy) < ancho;
    });
  };
  interactivos.forEach((el) => {
    if (el.closest('[aria-disabled="true"], :disabled')) return;
    if (el.closest('[onclick]') !== el && el.hasAttribute('onclick') === false && !/^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.getAttribute('role') !== 'button') return;
    if (!nombre(el)) out.push({tipo: 'sin-nombre', donde: donde(el)});
    const r = el.getBoundingClientRect();
    const enLinea = el.tagName === 'A' && getComputedStyle(el).display === 'inline';
    if (!enLinea && !/^(INPUT)$/.test(el.tagName) && (r.width < 24 || r.height < 24) && amontonado(el, r)) out.push({tipo: 'toque-chico', donde: donde(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height)});
  });
  [...document.querySelectorAll('img')].filter(visible).forEach((im) => { if (!im.hasAttribute('alt')) out.push({tipo: 'img-sin-alt', donde: donde(im) + ' ' + (im.getAttribute('src') || '').slice(0, 40)}); });
  const caminante = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const vistos = new Set();
  for (let n = caminante.nextNode(); n; n = caminante.nextNode()) {
    if (!n.textContent.trim()) continue;
    const el = n.parentElement;
    if (!el || vistos.has(el) || !visible(el)) continue;
    vistos.add(el);
    if (el.closest('svg, [aria-hidden="true"], .silueta, input, textarea, select, option, [aria-disabled="true"], :disabled')) continue;
    const cs = getComputedStyle(el);
    const c = rgba(cs.color); const f = fondo(el);
    if (!c || !f) continue;
    const real = mezcla([c[0], c[1], c[2], c[3] * Number(cs.opacity || 1)], f);
    const tam = parseFloat(cs.fontSize); const grueso = Number(cs.fontWeight) >= 700;
    const min = (tam >= 24 || (tam >= 18.66 && grueso) || el.closest('[role="img"]')) ? 3 : 4.5;
    const k = contraste(real, f);
    if (k < min) out.push({tipo: 'contraste', donde: donde(el) + ' ' + k.toFixed(2) + ' < ' + min});
  }
  if (!document.documentElement.lang) out.push({tipo: 'sin-idioma', donde: 'html'});
  return out;
}

module.exports = {auditar};
