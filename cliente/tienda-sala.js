(function(global){
  'use strict';

  var URL_SALA = 'https://us-central1-total-tools-24ce8.cloudfunctions.net/tiendaSala';
  var RAPIDO = 1500, LENTO = 3500, CASTIGO = 12000, BURBUJA_MS = 6000;
  var MOTIVOS = {privado: 'Por tu seguridad, no compartas teléfonos, correos ni links.', groseria: 'Ese mensaje no se puede enviar. Mantengamos un buen ambiente.', rapido: 'Espera unos segundos entre mensajes.', vacio: ''};

  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _ls(k, v){ try{ if(v === undefined) return global.localStorage.getItem(k); global.localStorage.setItem(k, v); }catch(e){} return null; }
  function $(id){ return global.document.getElementById(id); }

  var REACCIONES = {':hola:': 'saluda', ':bien:': 'aprueba', ':gracias:': 'agradece'};
  function esReaccion(t){ return Object.prototype.hasOwnProperty.call(REACCIONES, t); }
  function mostrarCarro(){ return _ls('td_vercarro') === '1'; }

  function miId(){
    var id = _ls('td_pid');
    if(id && /^p_[A-Za-z0-9]{12,24}$/.test(id)) return id;
    var a = new Uint8Array(12), abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', s = '';
    try{ global.crypto.getRandomValues(a); }catch(e){ for(var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
    for(var j = 0; j < a.length; j++) s += abc[a[j] % abc.length];
    id = 'p_' + s + 'x'; _ls('td_pid', id);
    return id;
  }

  function mezclar(actuales, llegados, ahora){
    var porId = {};
    (actuales || []).forEach(function(o){ porId[o.id] = o; });
    return (llegados || []).map(function(n){
      var o = porId[n.id];
      if(!o) return {id: n.id, x: n.x, y: n.y, tx: n.x, ty: n.y, dir: n.dir, look: n.look, apodo: n.apodo, andando: n.andando, carro: n.carro || 0, ver: n.ver || [], visto: ahora};
      o.tx = n.x; o.ty = n.y; o.dir = n.dir; o.look = n.look; o.apodo = n.apodo; o.andando = n.andando; o.carro = n.carro || 0; o.ver = n.ver || []; o.visto = ahora;
      return o;
    });
  }

  function acercar(otros, dt){
    var mueve = false;
    (otros || []).forEach(function(o){
      var dx = o.tx - o.x, dy = o.ty - o.y, d = Math.sqrt(dx * dx + dy * dy);
      if(d > 6){ o.x = o.tx; o.y = o.ty; return; }
      if(d < 0.01){ o.x = o.tx; o.y = o.ty; return; }
      var paso = Math.min(d, 4 * dt);
      o.x += dx / d * paso; o.y += dy / d * paso; mueve = true;
    });
    return mueve;
  }

  var ICONOS = {
    ':hola:': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11m0-6.5a1.5 1.5 0 0 1 3 0V11m0-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5-2.7L3 15.5a1.6 1.6 0 0 1 2.6-1.9L8 16"/></svg>',
    ':bien:': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11v9H4v-9zM7 11l4-7a2 2 0 0 1 3 2l-1 4h5a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7"/></svg>',
    ':gracias:': '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>'
  };
  var _s = null;

  function _hud(){
    var hud = global.document.querySelector('.rc-hud');
    if(!hud || $('rcGente')) return;
    var b = global.document.createElement('button');
    b.type = 'button'; b.id = 'rcGente'; b.className = 'rc-b rc-largo';
    b.setAttribute('aria-label', 'Chat de la tienda'); b.title = 'Chat de la tienda';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.4 3-5 6-5s5.4 1.6 6 5"/><circle cx="17" cy="9" r="2.4"/><path d="M15.5 14.2c2.6-.4 4.8.9 5.5 3.8"/></svg><span id="rcGenteN">1</span>';
    var esp = hud.querySelector('.rc-esp');
    hud.insertBefore(b, esp);
    b.addEventListener('click', alternarChat);
  }

  function _panel(){
    var p = $('rcChat');
    if(p) return p;
    p = global.document.createElement('div');
    p.id = 'rcChat'; p.className = 'rc-chat'; p.hidden = true;
    p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Chat de la tienda');
    p.innerHTML = '<div class="rc-chat-cab"><b>Chat de la tienda</b><small id="rcChatInfo"></small><button type="button" class="td-ico" data-cerrarchat aria-label="Cerrar" title="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" style="fill:none;stroke:currentColor;stroke-width:2"/></svg></button></div>' +
      '<div class="rc-chat-l" id="rcChatL" aria-live="polite"><div class="rc-chat-nota">Saluda a quienes están en la tienda. No compartas teléfonos ni datos personales.</div></div>' +
      '<div class="rc-reac" role="group" aria-label="Reacciones rápidas"><button type="button" data-reac=":hola:" aria-label="Saludar" title="Saludar">' + ICONOS[':hola:'] + '</button><button type="button" data-reac=":bien:" aria-label="Aprobar" title="Aprobar">' + ICONOS[':bien:'] + '</button><button type="button" data-reac=":gracias:" aria-label="Agradecer" title="Agradecer">' + ICONOS[':gracias:'] + '</button>' +
      '<label class="rc-vercarro"><input type="checkbox" id="rcVerCarro"' + (mostrarCarro() ? ' checked' : '') + '> Mostrar lo que llevo</label></div>' +
      '<form class="as-form" id="rcChatF"><input id="rcChatQ" maxlength="120" autocomplete="off" placeholder="Escribe un mensaje" aria-label="Mensaje para la tienda"><button type="submit" class="td-pildora">Enviar</button></form>';
    var cont = $('rcTienda'); (cont || global.document.body).appendChild(p);
    p.addEventListener('click', function(e){ if(e.target.closest('[data-cerrarchat]')) alternarChat(); var rb = e.target.closest('[data-reac]'); if(rb) enviar(rb.getAttribute('data-reac')); });
    p.addEventListener('change', function(e){ if(e.target.id === 'rcVerCarro') _ls('td_vercarro', e.target.checked ? '1' : '0'); });
    $('rcChatF').addEventListener('submit', function(e){ e.preventDefault(); var q = $('rcChatQ'); var t = q.value.trim(); if(!t) return; q.value = ''; enviar(t); });
    return p;
  }

  function alternarChat(){ var p = _panel(); p.hidden = !p.hidden; if(!p.hidden){ var q = $('rcChatQ'); if(q) q.focus(); var l = $('rcChatL'); if(l) l.scrollTop = l.scrollHeight; var b = $('rcGente'); if(b) b.classList.remove('as-nuevo'); } }

  function _linea(m, propio){
    var l = $('rcChatL'); if(!l) return;
    var d = global.document.createElement('div');
    d.className = 'rc-chat-m' + (propio ? ' yo' : '');
    d.innerHTML = '<b>' + esc(m.a) + '</b> ' + (esReaccion(m.t) ? '<i>' + REACCIONES[m.t] + '</i>' : esc(m.t));
    l.appendChild(d);
    while(l.children.length > 60) l.removeChild(l.children[1]);
    l.scrollTop = l.scrollHeight;
  }

  function enviar(t){
    if(!_s) return;
    _s.msg = String(t).slice(0, 120);
    var r = global.Recorrido.estado(); if(r){ r.miMsg = _s.msg; r.miMsgHasta = Date.now() + BURBUJA_MS; global.Recorrido.pedirCuadro(); }
    _latir(true);
  }

  async function _latir(ya){
    if(!_s) return;
    clearTimeout(_s.timer);
    var r = global.Recorrido.estado();
    if(!r || global.document.hidden){ _s.timer = setTimeout(_latir, LENTO); return; }
    var car = global.Tienda.carrito ? global.Tienda.carrito() : [];
    var cuerpo = {id: _s.id, sala: global.Tienda._v.slug, x: r.yo.x, y: r.yo.y, dir: r.yo.dir, look: (r.look && r.look.id) || 'maestro', apodo: r.apodo || '', andando: !!r.ruta.length, desde: _s.desde,
      carro: car.reduce(function(a, x){ return a + x.n; }, 0), ver: mostrarCarro() ? car.slice(-3).map(function(x){ return x.c; }) : []};
    if(_s.msg){ cuerpo.msg = _s.msg; }
    var enviado = _s.msg; _s.msg = '';
    var espera = r.ruta.length || Date.now() - _s.ultMov < 4000 ? RAPIDO : LENTO;
    try{
      var res = await global.fetch(URL_SALA, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(cuerpo)});
      if(res.status === 429 || res.status === 503){ espera = CASTIGO; }
      else if(res.ok){
        var j = await res.json();
        var ahora = Date.now();
        r.otros = mezclar(r.otros, j.otros, ahora);
        var n = $('rcGenteN'); if(n) n.textContent = String(j.gente || 1);
        var info = $('rcChatInfo'); if(info) info.textContent = (j.gente || 1) + ' en la tienda' + (j.sala > 1 ? ' · sala ' + j.sala : '');
        if(j.rechazo && enviado){ _linea({a: 'Tienda', t: MOTIVOS[j.rechazo] || 'No se pudo enviar.'}, false); if(r){ r.miMsg = ''; } }
        (j.chat || []).forEach(function(m){
          _s.desde = Math.max(_s.desde, m.ts);
          var propio = m.de === j.yo;
          _linea(m, propio);
          if(!propio){
            var o = (r.otros || []).filter(function(x){ return x.id === m.de; })[0];
            if(o){ o.msg = m.t; o.msgHasta = ahora + BURBUJA_MS; }
            var p = $('rcChat'), b = $('rcGente'); if(p && p.hidden && b) b.classList.add('as-nuevo');
          }
        });
        global.Recorrido.pedirCuadro();
      }
    }catch(e){ espera = LENTO * 2; }
    if(_s) _s.timer = setTimeout(_latir, ya ? RAPIDO : espera);
  }

  function iniciar(){
    if(_s) return;
    _s = {id: miId(), desde: 0, timer: 0, msg: '', ultMov: 0};
    _hud();
    _panel();
    global.Recorrido.alMoverme = function(){ if(_s) _s.ultMov = Date.now(); };
    global.Recorrido.alCuadro = function(dt){
      var r = global.Recorrido.estado(); if(!r) return false;
      var ahora = Date.now();
      (r.otros || []).forEach(function(o){ if(o.msg && ahora > o.msgHasta) o.msg = ''; });
      if(r.miMsg && ahora > r.miMsgHasta) r.miMsg = '';
      return acercar(r.otros, dt);
    };
    global.Recorrido.alSalir = detener;
    _latir(true);
  }

  function detener(){ if(!_s) return; clearTimeout(_s.timer); _s = null; var p = $('rcChat'); if(p) p.remove(); }

  global.document.addEventListener('visibilitychange', function(){ if(_s && !global.document.hidden) _latir(true); });

  global.Sala = {esReaccion: esReaccion, REACCIONES: REACCIONES, ICONOS: ICONOS, mostrarCarro: mostrarCarro, iniciar: iniciar, detener: detener, mezclar: mezclar, acercar: acercar, miId: miId, enviar: enviar, MOTIVOS: MOTIVOS};
})(window);
