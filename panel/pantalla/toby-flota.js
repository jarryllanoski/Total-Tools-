(function(){
  'use strict';
  var CLAVE = 'tt_toby', TIP = 'tt_toby_tip';
  var TIPS = ['¿Un cliente dice que no llegó su producto? Pregúntame y te digo qué hacer.', 'Puedo copiarte plantillas para clientes: pídeme «pedir video» o «demora».', '¿No sabes cómo jalar el ticket de Shalom? Pregúntame.', 'En 📕 Guías tienes los procesos del equipo listos para compartir como imagen.'];
  function leer(){ try{ return JSON.parse(localStorage.getItem(CLAVE) || '{}') || {}; }catch(e){ return {}; } }
  function guardar(o){ try{ localStorage.setItem(CLAVE, JSON.stringify(o)); }catch(e){} }
  function abrirToby(q){
    if(!window.Shalom || !Shalom.modulo){ if(window.toast) toast('⚠️ Recarga la página'); return; }
    Shalom.modulo('guias').then(function(){ Guias.abrirAsistente(q); }, function(){ if(window.toast) toast('⚠️ Revisa tu conexión'); });
  }
  function montar(){
    if(document.getElementById('tobyBtn') || !document.querySelector('.hdr')) return;
    var st = leer();
    var b = document.createElement('button');
    b.type = 'button'; b.id = 'tobyBtn'; b.className = 'toby-flota' + (st.min ? ' min' : '');
    b.setAttribute('aria-label', 'Preguntar a Toby, el asistente'); b.title = 'Preguntar a Toby';
    b.innerHTML = '<img src="narrador/toby.webp?v=1" alt="" width="52" height="52" decoding="async">';
    if(st.x != null){ b.style.left = Math.min(Math.max(4, st.x), innerWidth - 60) + 'px'; b.style.right = 'auto'; }
    if(st.y != null) b.style.bottom = Math.min(Math.max(70, st.y), innerHeight - 70) + 'px';
    var css = document.createElement('style');
    css.textContent = '.toby-flota{position:fixed;right:12px;bottom:84px;z-index:960;width:58px;height:58px;padding:2px;border-radius:50%;border:2px solid var(--accion);background:var(--superficie);box-shadow:var(--sombra);cursor:pointer;touch-action:none;transition:transform .2s,opacity .2s}.toby-flota img{width:100%;height:100%;border-radius:50%;pointer-events:none}.toby-flota.min{width:30px;height:30px;opacity:.75}.toby-flota:active{transform:scale(.94)}.toby-tip{position:fixed;z-index:960;max-width:240px;background:var(--superficie);color:var(--texto);border:1px solid var(--accion);border-radius:12px;padding:8px 10px;font-size:12px;box-shadow:var(--sombra);cursor:pointer}@media (prefers-reduced-motion:reduce){.toby-flota{transition:none}}';
    document.head.appendChild(css);
    document.body.appendChild(b);
    var ini = null, movido = false;
    b.addEventListener('pointerdown', function(e){ ini = {x: e.clientX, y: e.clientY, l: b.getBoundingClientRect().left, t: b.getBoundingClientRect().top}; movido = false; try{ b.setPointerCapture(e.pointerId); }catch(x){} });
    b.addEventListener('pointermove', function(e){
      if(!ini) return;
      var dx = e.clientX - ini.x, dy = e.clientY - ini.y;
      if(!movido && Math.abs(dx) + Math.abs(dy) < 8) return;
      movido = true;
      b.style.left = Math.min(Math.max(4, ini.l + dx), innerWidth - b.offsetWidth - 4) + 'px'; b.style.right = 'auto';
      b.style.bottom = Math.min(Math.max(8, innerHeight - (ini.t + dy) - b.offsetHeight), innerHeight - b.offsetHeight - 8) + 'px';
    });
    b.addEventListener('pointerup', function(){
      if(!ini) return;
      ini = null;
      if(movido){ var r = b.getBoundingClientRect(), o = leer(); o.x = r.left < innerWidth / 2 ? 4 : innerWidth - r.width - 4; o.y = innerHeight - r.bottom; b.style.left = o.x + 'px'; guardar(o); return; }
      var o2 = leer(); if(o2.min){ o2.min = false; guardar(o2); b.classList.remove('min'); }
      abrirToby();
    });
    var hoy = new Date().toISOString().slice(0, 10), tip = '';
    try{ tip = localStorage.getItem(TIP) || ''; }catch(e){}
    if(tip !== hoy && !st.min) setTimeout(function(){
      if(document.getElementById('tbPanel') && document.getElementById('tbPanel').classList.contains('on')) return;
      var r = b.getBoundingClientRect(), t = document.createElement('div');
      t.className = 'toby-tip'; t.setAttribute('role', 'status');
      t.textContent = TIPS[new Date().getDate() % TIPS.length];
      t.style.bottom = (innerHeight - r.top + 6) + 'px';
      if(r.left < innerWidth / 2) t.style.left = Math.max(8, r.left) + 'px'; else t.style.right = Math.max(8, innerWidth - r.right) + 'px';
      t.onclick = function(){ t.remove(); abrirToby(); };
      document.body.appendChild(t);
      try{ localStorage.setItem(TIP, hoy); }catch(e){}
      setTimeout(function(){ t.remove(); }, 9000);
    }, 12000);
  }
  window.TobyPuerta = {
    abrir: abrirToby,
    minimizar: function(si){ var o = leer(); o.min = !!si; guardar(o); var b = document.getElementById('tobyBtn'); if(b) b.classList.toggle('min', !!si); }
  };
  montar();
})();
