(function(global){
  'use strict';

  var API = 'https://us-central1-total-tools-24ce8.cloudfunctions.net/formApi?action=';
  var _j = null;

  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function $(id){ return global.document.getElementById(id); }
  function _ls(k, v){ try{ if(v === undefined) return global.localStorage.getItem(k); global.localStorage.setItem(k, v); }catch(e){} return null; }
  function _reducido(){ try{ return global.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } }

  function diaLima(ms){ return new Date((ms || Date.now()) - 5 * 3600000).toISOString().slice(0, 10); }

  function semilla(texto){
    var h = 2166136261;
    for(var i = 0; i < texto.length; i++){ h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return function(){ h ^= h << 13; h >>>= 0; h ^= h >> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
  }

  function lugaresToby(mapa, dia){
    var r = semilla('toby|' + dia), out = [], intentos = 0;
    while(out.length < 3 && intentos++ < 500){
      var x = 1 + Math.floor(r() * ((mapa.mx || mapa.W) - 2)), y = 1 + Math.floor(r() * Math.max(1, mapa.muro - 2));
      if(!global.Plano.libre(mapa, x, y)) continue;
      if(out.some(function(p){ return Math.abs(p.x - x) + Math.abs(p.y - y) < 5; })) continue;
      out.push({x: x, y: y});
    }
    return out;
  }

  function angulo(i, n){ var seg = 360 / n; return 360 * 6 + (360 - (i + 0.5) * seg); }

  function premioHoy(){
    try{ var p = JSON.parse(_ls('td_premio') || 'null'); return p && p.dia === diaLima() ? p : null; }catch(e){ return null; }
  }

  function miDev(){
    if(global.Sala && global.Sala.miId) return global.Sala.miId();
    var id = _ls('td_pid');
    if(id && /^p_[A-Za-z0-9]{12,24}$/.test(id)) return id;
    var a = new Uint8Array(12), abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', s = '';
    try{ global.crypto.getRandomValues(a); }catch(e){}
    for(var j = 0; j < a.length; j++) s += abc[a[j] % abc.length];
    id = 'p_' + s + 'x'; _ls('td_pid', id);
    return id;
  }

  function ruedaSvg(premios){
    var n = premios.length, cx = 150, r = 140, partes = '';
    var colores = ['var(--t9)', 'var(--g12)', 'var(--t8)', 'var(--g10)', 'var(--t10)', 'var(--g11)', 'var(--t7)', 'var(--g9)'];
    premios.forEach(function(t, i){
      var a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
      var x0 = cx + r * Math.cos(a0), y0 = cx + r * Math.sin(a0), x1 = cx + r * Math.cos(a1), y1 = cx + r * Math.sin(a1);
      var am = (a0 + a1) / 2, tx = cx + r * 0.6 * Math.cos(am), ty = cx + r * 0.6 * Math.sin(am);
      partes += '<path d="M' + cx + ' ' + cx + 'L' + x0.toFixed(1) + ' ' + y0.toFixed(1) + 'A' + r + ' ' + r + ' 0 0 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'Z" style="fill:' + colores[i % colores.length] + '"/>' +
        '<text x="' + tx.toFixed(1) + '" y="' + ty.toFixed(1) + '" transform="rotate(' + (am * 180 / Math.PI + 90).toFixed(1) + ' ' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ')" text-anchor="middle" dominant-baseline="middle" style="fill:var(--blanco);font:700 11px system-ui,sans-serif">' + esc(t.length > 18 ? t.slice(0, 17) + '…' : t) + '</text>';
    });
    return '<svg viewBox="0 0 300 300" class="jg-rueda" id="jgRueda" aria-hidden="true">' + partes + '<circle cx="150" cy="150" r="22" style="fill:var(--blanco)"/></svg>';
  }

  function abrirRuleta(){
    if(!_j || !_j.cfg || !_j.cfg.activa) return;
    var c = $('jgRuleta');
    if(!c){ c = global.document.createElement('div'); c.id = 'jgRuleta'; c.className = 'jg-capa'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true'); c.setAttribute('aria-label', 'Ruleta del día'); global.document.body.appendChild(c); }
    var hoy = premioHoy();
    var extra = _ls('td_tobys') === diaLima() + '|3' && !_ls('td_extra_' + diaLima());
    c.innerHTML = '<div class="jg-caja"><button type="button" class="td-ico jg-x" data-jcerrar aria-label="Cerrar" title="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" style="fill:none;stroke:currentColor;stroke-width:2"/></svg></button>' +
      '<h2>Ruleta del día</h2><p class="jg-sub">Un giro por día. El premio sale en tu pedido por WhatsApp.</p>' +
      '<div class="jg-ruleta"><span class="jg-flecha" aria-hidden="true"></span>' + ruedaSvg(_j.cfg.premios) + '</div>' +
      '<div class="jg-res" id="jgRes" role="status" aria-live="polite">' + (hoy ? 'Hoy te tocó: <b>' + esc(hoy.t) + '</b>' + (hoy.cod ? ' · código <b class="td-mono">' + esc(hoy.cod) + '</b>' : '') : '') + '</div>' +
      ((!hoy || extra) ? '<button type="button" class="td-pildora" data-jgirar>' + (extra ? 'Usar mi giro extra' : 'Girar') + '</button>' : '<button type="button" class="td-pildora sec" data-jcerrar>Seguir comprando</button>') + '</div>';
    c.hidden = false;
  }

  async function girar(){
    var b = global.document.querySelector('[data-jgirar]'); if(b){ b.disabled = true; }
    var extra = _ls('td_tobys') === diaLima() + '|3' && !_ls('td_extra_' + diaLima()) && !!premioHoy();
    var res = $('jgRes');
    try{
      var r = await global.fetch(API + 'ruleta', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({dev: miDev(), extra: extra})});
      var j = await r.json().catch(function(){ return {}; });
      if(j.status === 'ya_giro'){ res.textContent = 'Ya giraste hoy. Vuelve mañana.'; return; }
      if(j.status !== 'ok'){ res.textContent = 'La ruleta no está disponible ahora.'; return; }
      var rueda = $('jgRueda');
      if(rueda){ rueda.style.transition = _reducido() ? 'none' : 'transform 4.2s cubic-bezier(.12,.6,.1,1)'; rueda.style.transform = 'rotate(' + angulo(j.i, _j.cfg.premios.length) + 'deg)'; }
      setTimeout(function(){
        var p = {t: j.premio, cod: j.cod || '', dia: diaLima()};
        if(extra) _ls('td_extra_' + diaLima(), '1');
        if(p.cod || !premioHoy()) _ls('td_premio', JSON.stringify(p));
        res.innerHTML = (p.cod ? '¡Ganaste <b>' + esc(p.t) + '</b>! Tu código: <b class="td-mono">' + esc(p.cod) + '</b>. Ya está en tu pedido.' : esc(p.t) + '. ¡Mañana tienes otro giro!');
        if(b) b.remove();
      }, _reducido() ? 0 : 4300);
    }catch(e){ res.textContent = 'Sin conexión. Inténtalo en un momento.'; if(b) b.disabled = false; }
  }

  function kiosko(r){
    var R = global.Recorrido, T = global.THREE, k = r.mapa.kiosko;
    var g = new T.Group();
    var base = R.caja(0.9, 1.0, 0.6, R.mat('t8')); base.position.set(0, 0.5, 0); g.add(base);
    var tapa = R.caja(1.0, 0.06, 0.7, R.mat('arte-madera')); tapa.position.set(0, 1.03, 0); g.add(tapa);
    var cv = global.document.createElement('canvas'); cv.width = cv.height = 256;
    var cx = cv.getContext('2d');
    var n = _j.cfg.premios.length, cols = ['t9', 'g12', 't8', 'g10', 't10', 'g11', 't7', 'g9'];
    for(var i = 0; i < n; i++){ cx.beginPath(); cx.moveTo(128, 128); cx.arc(128, 128, 124, i / n * Math.PI * 2, (i + 1) / n * Math.PI * 2); cx.closePath(); cx.fillStyle = R.col(cols[i % cols.length]).getStyle(); cx.fill(); }
    cx.beginPath(); cx.arc(128, 128, 22, 0, Math.PI * 2); cx.fillStyle = R.col('blanco').getStyle(); cx.fill();
    var disco = new T.Mesh(new T.CircleGeometry(0.62, 40), new T.MeshBasicMaterial({map: new T.CanvasTexture(cv)}));
    disco.position.set(0, 1.75, 0.32); g.add(disco);
    var aro = new T.Mesh(new T.TorusGeometry(0.64, 0.045, 8, 40), R.mat('arte-casco')); aro.position.copy(disco.position); g.add(aro);
    var atras = new T.Mesh(new T.CircleGeometry(0.66, 32), R.mat('g11')); atras.position.set(0, 1.75, 0.3); atras.rotation.y = Math.PI; g.add(atras);
    var foco = new T.SphereGeometry(0.045, 8, 6), luces = [];
    for(var q = 0; q < 12; q++){ var f = new T.Mesh(foco, new T.MeshBasicMaterial({color: R.col(q % 2 ? 'blanco' : 'arte-casco')})); f.position.set(Math.cos(q / 12 * Math.PI * 2) * 0.72, 1.75 + Math.sin(q / 12 * Math.PI * 2) * 0.72, 0.34); g.add(f); luces.push(f); }
    var cartel = R.etiqueta('RULETA DEL DÍA', {fondo: R.col('t9').getStyle(), fuente: 30, alto: 56, escala: 0.0065}); cartel.position.set(0, 2.75, 0); g.add(cartel);
    g.position.set(k.x + 0.5, 0, k.y + 0.5);
    g.userData = {disco: disco, luces: luces};
    [base, disco].forEach(function(m){ m.userData = {accion: abrirRuleta}; r.tocables.push(m); });
    r.escena.add(g);
    r.kioskoG = g;
    _j.disco = disco;
  }

  function tobys(r){
    var T = global.THREE, dia = diaLima();
    var hallados = (_ls('td_tobys') || '').indexOf(dia + '|') === 0 ? Number((_ls('td_tobys') || '').split('|')[1]) || 0 : 0;
    var hechos = (_ls('td_tobys_l') || '').indexOf(dia + ':') === 0 ? (_ls('td_tobys_l') || '').split(':')[1].split(',') : [];
    var tx = new T.TextureLoader().load('narrador/toby.webp?v=1');
    _j.tobys = [];
    lugaresToby(r.mapa, dia).forEach(function(p, i){
      if(hechos.indexOf(String(i)) >= 0) return;
      var sp = new T.Sprite(new T.SpriteMaterial({map: tx}));
      sp.scale.set(0.42, 0.42, 1);
      sp.position.set(p.x + 0.5, 0.35, p.y + 0.5);
      sp.userData = {accion: function(){
        r.escena.remove(sp);
        hechos.push(String(i)); hallados = hechos.length;
        _ls('td_tobys_l', dia + ':' + hechos.join(','));
        _ls('td_tobys', dia + '|' + hallados);
        if(global.Tienda.toast) global.Tienda.toast(hallados >= 3 ? '¡Encontraste los 3 Tobys! Tienes un giro extra en la ruleta' : 'Encontraste un Toby escondido (' + hallados + ' de 3)');
        if(hallados === 3) setTimeout(abrirRuleta, 1500);
      }};
      r.escena.add(sp); r.tocables.push(sp);
      _j.tobys.push(sp);
    });
  }

  async function iniciar(){
    var r = global.Recorrido.interno(); if(!r) return;
    _j = {cfg: null, tobys: []};
    try{
      var res = await global.fetch(API + 'ruletacfg');
      _j.cfg = res.ok ? await res.json() : null;
    }catch(e){ _j.cfg = null; }
    if(!global.Recorrido.interno()) return;
    if(_j.cfg && _j.cfg.activa && Array.isArray(_j.cfg.premios) && _j.cfg.premios.length >= 2){
      kiosko(r);
      tobys(r);
    }
    var prev = global.Recorrido.alCuadro3d;
    global.Recorrido.alCuadro3d = function(dt, t){ if(prev) prev(dt, t); if(_j){ (_j.tobys || []).forEach(function(s, i){ s.position.y = 0.35 + Math.sin(t * 2.4 + i) * 0.06; }); if(_j.disco) _j.disco.rotation.z += dt * 0.4; } };
  }

  global.document.addEventListener('click', function(e){
    var b = e.target.closest('#jgRuleta button'); if(!b) return;
    if(b.hasAttribute('data-jcerrar')){ $('jgRuleta').hidden = true; return; }
    if(b.hasAttribute('data-jgirar')) girar();
  });

  global.Juegos = {iniciar: iniciar, abrirRuleta: abrirRuleta, lugaresToby: lugaresToby, angulo: angulo, premioHoy: premioHoy, diaLima: diaLima, semilla: semilla};
})(window);
