(function(global){
  'use strict';

  var TABS = [['pendientes', '🔔 Pendientes'], ['acciones', '🕐 Acciones'], ['vistas', '👁️ Vistas']];
  var _tab = 'pendientes';

  var ESTILOS = '.avp-hoja{position:fixed;inset:0;z-index:9980;display:none;align-items:flex-start;justify-content:flex-end;background:color-mix(in srgb,var(--negro) 45%,transparent)}.avp-hoja.on{display:flex}.avp-cuerpo{width:min(440px,100vw);max-height:100vh;overflow:auto;background:var(--superficie);color:var(--texto);border-left:1px solid var(--borde-fuerte);padding:14px 14px 24px;box-sizing:border-box;min-height:100vh;animation:avpEntra .2s var(--curva,ease)}@keyframes avpEntra{from{transform:translateX(24px);opacity:0}to{transform:none;opacity:1}}.avp-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}.avp-x{min-width:36px;min-height:36px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.avp-tabs{display:flex;gap:6px;margin-bottom:12px}.avp-tab{flex:1;min-height:38px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;font-weight:700;cursor:pointer}.avp-tab[aria-selected="true"]{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.avp-card{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--borde-fuerte);border-radius:12px;padding:11px 12px;margin-bottom:8px;background:color-mix(in srgb,var(--blue) 6%,transparent)}.avp-card.urg{background:color-mix(in srgb,var(--amber) 9%,transparent);border-color:color-mix(in srgb,var(--amber) 40%,transparent)}.avp-card .ico{font-size:18px;line-height:1.2}.avp-card b{display:block;font-size:13px}.avp-ir{margin-top:4px;padding:0;border:none;background:none;color:var(--accion);font:inherit;font-size:12px;font-weight:700;text-decoration:underline;cursor:pointer;min-height:24px}.avp-fila{width:100%;display:grid;grid-template-columns:28px minmax(0,1fr) auto;gap:8px;align-items:center;text-align:left;padding:9px 6px;border:none;border-bottom:1px solid var(--borde);background:transparent;color:var(--texto);font:inherit;font-size:13px;cursor:pointer;border-radius:8px}.avp-fila:hover{background:color-mix(in srgb,var(--texto) 6%,transparent)}.avp-fila small{display:block;color:var(--text2);font-size:11px}.avp-cuando{font-size:11px;color:var(--text2);white-space:nowrap}.avp-rapidas{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}.avp-rap{min-height:54px;border-radius:12px;border:1px solid var(--borde-fuerte);background:color-mix(in srgb,var(--accion) 10%,transparent);color:var(--texto);font:inherit;font-size:12px;font-weight:700;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:6px;text-align:center}.avp-rap b{font-size:16px}.avp-rap:disabled{opacity:.5;cursor:default}.avp-vacio{font-size:12px;color:var(--text2);padding:14px 4px}.avp-pie{font-size:11px;color:var(--text2);margin-top:12px}@media (max-width:480px){.avp-hoja{align-items:flex-end}.avp-cuerpo{min-height:0;max-height:88vh;border-left:none;border-top:1px solid var(--borde-fuerte);border-radius:16px 16px 0 0}}@media (prefers-reduced-motion:reduce){.avp-cuerpo{animation:none}}';

  function _el(id){ return global.document.getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

  function hace(ts, ahora){
    var s = Math.max(0, Math.round(((ahora || Date.now()) - ts) / 1000));
    if(s < 60) return 'ahora';
    if(s < 3600) return 'hace ' + Math.floor(s / 60) + ' min';
    if(s < 86400) return 'hace ' + Math.floor(s / 3600) + ' h';
    var d = Math.floor(s / 86400);
    return d === 1 ? 'ayer' : 'hace ' + d + ' días';
  }

  function pendientesHtml(g){
    if(!g.length) return '<div class="avp-vacio">✅ Todo al día. Aquí aparece lo que necesita tu atención.</div>';
    return g.map(function(x){
      var n = x.ids.length;
      return '<div class="avp-card' + (x.urgente ? ' urg' : '') + '"><span class="ico">' + _esc(x.ico) + '</span><div><b>' + n + ' · ' + _esc(x.texto) + '</b>' +
        '<button type="button" class="avp-ir" data-ver="' + _esc(x.k) + '">Ver →</button></div></div>';
    }).join('');
  }

  function accionesHtml(lista, yo, ahora){
    var A = global.Avisos;
    var g = A.agrupar(lista);
    if(!g.length) return '<div class="avp-vacio">Todavía no hay acciones registradas. Cada cambio de etiqueta, impresión, registro o borrado aparece aquí para todo tu equipo.</div>';
    return g.map(function(x){
      var quien = x.u ? (x.u === yo ? 'Tú' : '👤 ' + x.u) : '';
      return '<button type="button" class="avp-fila" data-ir="' + _esc(x.n === 1 ? x.id : '') + '"><span>' + _esc(x.i) + '</span><span>' + _esc(A.textoDe(x)) +
        '<small>' + _esc(quien) + '</small></span><span class="avp-cuando">' + _esc(hace(x.ts, ahora)) + '</span></button>';
    }).join('');
  }

  function vistasHtml(lista, yo, ahora){
    var l = global.Avisos.vistasRecientes(lista);
    if(!l.length) return '<div class="avp-vacio">Las tarjetas que abras (editar o cotización) aparecen aquí para volver en un toque.</div>';
    var nombres = {};
    ((global.S && global.S.shipments) || []).forEach(function(s){ nombres[s.id] = s; });
    return l.map(function(x){
      var s = nombres[x.id];
      var quien = x.u ? (x.u === yo ? 'Tú' : '👤 ' + x.u) : '';
      return '<button type="button" class="avp-fila" data-ir="' + _esc(x.id) + '"><span>' + (s ? '📦' : '🗑️') + '</span><span>' + _esc((s && s.name) || x.n || 'Pedido') +
        '<small>' + _esc([s ? s.status : 'ya no está en la lista', quien].filter(Boolean).join(' · ')) + '</small></span><span class="avp-cuando">' + _esc(hace(x.ts, ahora)) + '</span></button>';
    }).join('');
  }

  function _yo(){ try{ return String(global.localStorage.getItem('tt_auth_email') || '').split('@')[0]; }catch(e){ return ''; } }

  function rapidasHtml(nImp, nLinks, origen){
    return '<div class="avp-rapidas"><button type="button" class="avp-rap" data-rap="imprimir"' + (nImp ? '' : ' disabled') + '>🖨️ Imprimir lo que falta<b>' + nImp + '</b></button>' +
      '<button type="button" class="avp-rap" data-rap="links"' + (nLinks ? '' : ' disabled') + ' title="' + (origen === 'marcados' ? 'De los pedidos marcados' : 'De la lista que estás viendo') + '">🔗 Copiar links de seguimiento<b>' + nLinks + '</b></button></div>';
  }

  function pintar(){
    var box = _el('avpCuerpo'); if(!box) return;
    var rap = _el('avpRapidas');
    if(rap){ var pl = global.Avisos.paraLinks(); rap.innerHTML = rapidasHtml(global.Avisos.porImprimir().length, pl.lista.length, pl.origen); }
    Array.prototype.forEach.call(global.document.querySelectorAll('.avp-tab'), function(b){ b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === _tab)); });
    var d = global.Avisos.datos(), yo = _yo(), ahora = Date.now();
    box.innerHTML = _tab === 'pendientes' ? pendientesHtml(global.Avisos.pendientes()) :
      _tab === 'acciones' ? accionesHtml(d.a, yo, ahora) : vistasHtml(d.v, yo, ahora);
  }

  function _hoja(){
    var h = _el('avpHoja'); if(h) return h;
    if(!_el('avpEstilos')){ var st = global.document.createElement('style'); st.id = 'avpEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st); }
    h = global.document.createElement('div');
    h.id = 'avpHoja'; h.className = 'avp-hoja';
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-labelledby', 'avpTitulo');
    h.innerHTML = '<div class="avp-cuerpo"><div class="avp-cab"><b id="avpTitulo">🔔 Avisos</b><span><button type="button" class="avp-x" onclick="if(window.Ayuda)Ayuda.abrir(\'avisos\')" aria-label="Ayuda de avisos" title="Ayuda de avisos">📖</button> <button type="button" class="avp-x" id="avpCerrar" aria-label="Cerrar" title="Cerrar">✕</button></span></div>' +
      '<div class="avp-tabs" role="tablist">' + TABS.map(function(t){ return '<button type="button" class="avp-tab" role="tab" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div id="avpRapidas"></div><div id="avpCuerpo" aria-live="polite"></div><div class="avp-pie">Acciones y vistas: las últimas 40 de todo tu equipo. En PC, Ctrl+K también las busca.</div></div>';
    global.document.body.appendChild(h);
    h.addEventListener('click', function(e){
      if(e.target === h) return cerrar();
      var t = e.target.closest ? e.target.closest('[data-tab],[data-ver],[data-ir],[data-rap]') : null;
      if(!t) return;
      if(t.hasAttribute('data-rap')){
        var q = t.getAttribute('data-rap');
        cerrar();
        if(q === 'imprimir') global.Avisos.imprimirFaltantes(); else global.Avisos.copiarLinks();
        return;
      }
      if(t.hasAttribute('data-tab')){ _tab = t.getAttribute('data-tab'); return pintar(); }
      if(t.hasAttribute('data-ver')){
        var k = t.getAttribute('data-ver');
        cerrar();
        if(global.Atencion) global.Atencion.ver(k);
        return;
      }
      var id = t.getAttribute('data-ir');
      cerrar();
      if(id) global.Avisos.ir(id);
    });
    h.addEventListener('keydown', function(e){ if(e.key === 'Escape') cerrar(); });
    _el('avpCerrar').onclick = cerrar;
    return h;
  }

  function abrir(tab){
    _tab = tab || _tab;
    _hoja().classList.add('on');
    pintar();
    var c = _el('avpCerrar'); if(c && c.focus) c.focus();
    global.Avisos.sincronizar().then(pintar);
  }

  function cerrar(){ var h = _el('avpHoja'); if(h) h.classList.remove('on'); var b = _el('avBtn'); if(b && b.focus) b.focus(); }
  function refrescar(){ var h = _el('avpHoja'); if(h && h.classList.contains('on')) pintar(); }

  global.AvisosPanel = {rapidasHtml: rapidasHtml, abrir: abrir, cerrar: cerrar, refrescar: refrescar, hace: hace, pendientesHtml: pendientesHtml, accionesHtml: accionesHtml, vistasHtml: vistasHtml};
})(window);
