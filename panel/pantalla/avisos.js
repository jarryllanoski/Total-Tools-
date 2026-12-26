(function(global){
  'use strict';
(function(){ if(typeof document==='undefined'||!document.head||document.getElementById('avEstilos')) return; var st=document.createElement('style'); st.id='avEstilos'; st.textContent="#avBanners{position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);z-index:10000;display:flex;flex-direction:column;gap:6px;width:min(420px,calc(100vw - 16px));pointer-events:none}.av-banner{pointer-events:auto;display:flex;align-items:center;gap:10px;padding:10px 8px 10px 12px;border-radius:14px;background:var(--superficie);color:var(--texto);border:1px solid var(--borde-fuerte);box-shadow:0 8px 24px color-mix(in srgb,var(--negro) 28%,transparent);cursor:pointer;touch-action:pan-y;animation:avEntra .22s var(--curva,ease);transition:transform .2s var(--curva,ease),opacity .2s var(--curva,ease)}.av-banner.sale{opacity:0;transform:translateY(-8px)}.av-banner .av-ico{font-size:20px;flex-shrink:0;width:28px;text-align:center}.av-banner .av-txt{flex:1;min-width:0;display:flex;flex-direction:column}.av-banner .av-txt b{font-size:13px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.av-banner .av-txt small{font-size:11px;color:var(--text2)}.av-banner .av-cerrar{flex-shrink:0;width:32px;height:32px;border:none;border-radius:8px;background:transparent;color:var(--text2);cursor:pointer;font-size:13px}.av-banner:focus-visible{outline:2px solid var(--accion);outline-offset:2px}.av-badge{background:var(--peligro);color:var(--sobre-accion)}@keyframes avEntra{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.av-banner{animation:none;transition:none}}"; document.head.appendChild(st); })();


  var MAX = 40, LIMITE = 70, DURA = 4500, MAX_BANNERS = 3, CADA = 120000, AUSENCIA = 600000, GESTO = 5000;
  var _d = {a: [], v: [], t: ''}, _cola = {a: [], v: []}, _timer = null, _vistoTs = 0, _primera = true;
  var _gesto = 0, _ocultoDesde = 0, _ultVista = {};

  function _yo(){
    try{ return String(global.localStorage.getItem('tt_auth_email') || '').split('@')[0].replace(/[^a-z0-9._-]/gi, '').slice(0, 20); }catch(e){ return ''; }
  }
  function _txt(v, max){ return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _r(){ return Math.random().toString(36).slice(2, 8); }

  function entrada(e, ahora){
    return {k: _txt(e.k, 20) || 'otro', i: _txt(e.i, 4) || '🔔', t: _txt(e.t, 120), id: _txt(e.id, 64), g: _txt(e.g, 40), gl: _txt(e.gl, 60),
      ts: ahora || Date.now(), u: _yo(), r: _r()};
  }

  function ultimas(lista, n){
    var vistos = {};
    return (lista || []).filter(function(x){
      if(!x || !x.ts) return false;
      var k = x.ts + ':' + x.r;
      if(vistos[k]) return false;
      vistos[k] = 1;
      return true;
    }).sort(function(a, b){ return b.ts - a.ts; }).slice(0, n || MAX);
  }

  function agrupar(lista, ventana){
    var out = [];
    ultimas(lista, MAX).forEach(function(x){
      var u = out[out.length - 1];
      if(u && x.g && u.g === x.g && u.u === x.u && u.ts0 - x.ts <= (ventana || 120000)){ u.n++; u.ids.push(x.id); u.ts0 = x.ts; return; }
      out.push(Object.assign({n: 1, ids: [x.id], ts0: x.ts}, x));
    });
    return out;
  }

  function textoDe(x){ return x.n > 1 && x.gl ? x.n + ' pedidos ' + x.gl : x.t; }

  function vistasRecientes(lista){
    var vistos = {};
    return ultimas(lista, LIMITE).filter(function(x){ if(!x.id || vistos[x.id]) return false; vistos[x.id] = 1; return true; }).slice(0, MAX);
  }

  function _programar(){
    clearTimeout(_timer);
    _timer = setTimeout(_escribir, 400);
  }

  async function _escribir(){
    var a = _cola.a.splice(0), v = _cola.v.splice(0);
    if(!global._fbBitacoraAgregar) return;
    try{
      if(a.length) await global._fbBitacoraAgregar('a', a);
      if(v.length) await global._fbBitacoraAgregar('v', v);
    }catch(e){ _cola.a = a.concat(_cola.a).slice(-MAX); _cola.v = v.concat(_cola.v).slice(-MAX); }
  }

  function anotar(e, op){
    if(!e || !e.t) return null;
    var x = entrada(e);
    _d.a.push(x);
    _cola.a.push(x);
    _programar();
    if(op && op.reemplazaToast && typeof global.cerrarToast === 'function') global.cerrarToast();
    if(!(op && op.silencio)) _bannerAgrupado(x);
    _pintarBadge();
    if(global.AvisosPanel && global.AvisosPanel.refrescar) global.AvisosPanel.refrescar();
    return x;
  }

  function vista(id, nombre){
    if(!id) return null;
    var ahora = Date.now();
    if(_ultVista[id] && ahora - _ultVista[id] < 180000) return null;
    _ultVista[id] = ahora;
    var x = {id: _txt(id, 64), n: _txt(nombre, 60), ts: ahora, u: _yo(), r: _r()};
    _d.v.push(x);
    _cola.v.push(x);
    _programar();
    return x;
  }

  function estadoCambiado(s){
    if(!s || Date.now() - _gesto > GESTO) return null;
    return anotar({k: 'estado', i: '🔄', t: (s.name || 'Pedido') + ' → ' + s.status, id: s.id, g: 'estado:' + s.status, gl: '→ ' + s.status});
  }

  var _pendBanner = [], _bTimer = null;
  function _bannerAgrupado(x){
    _pendBanner.push(x);
    clearTimeout(_bTimer);
    _bTimer = setTimeout(function(){
      var g = agrupar(_pendBanner.splice(0), 5000);
      g.slice(0, MAX_BANNERS).forEach(function(y){ banner({i: y.i, t: textoDe(y), s: 'Tú · ahora', id: y.n === 1 ? y.id : ''}); });
    }, 250);
  }

  function _caja(){
    var c = global.document.getElementById('avBanners');
    if(c) return c;
    c = global.document.createElement('div');
    c.id = 'avBanners';
    c.setAttribute('role', 'status');
    c.setAttribute('aria-live', 'polite');
    global.document.body.appendChild(c);
    return c;
  }

  function ir(id){
    if(id && typeof global.irAlPedido === 'function'){
      if(typeof global.goPage === 'function') global.goPage('envios');
      global.irAlPedido(id);
    } else abrir();
  }

  function banner(o){
    if(!o || !o.t || !global.document || !global.document.body) return null;
    var c = _caja();
    while(c.children.length >= MAX_BANNERS) c.removeChild(c.firstChild);
    var b = global.document.createElement('div');
    b.className = 'av-banner' + (o.fijo ? ' fijo' : '');
    b.tabIndex = 0;
    b.innerHTML = '<span class="av-ico">' + _esc(o.i || '🔔') + '</span><span class="av-txt"><b>' + _esc(o.t) + '</b>' + (o.s ? '<small>' + _esc(o.s) + '</small>' : '') + '</span>' +
      '<button type="button" class="av-cerrar" aria-label="Cerrar aviso" title="Cerrar aviso">✕</button>';
    var timer = null, x0 = null, dx = 0;
    function quitar(){ clearTimeout(timer); b.classList.add('sale'); setTimeout(function(){ if(b.parentNode) b.parentNode.removeChild(b); }, 200); }
    function arrancar(){ clearTimeout(timer); if(!o.fijo) timer = setTimeout(quitar, o.ms || DURA); }
    b.addEventListener('mouseenter', function(){ clearTimeout(timer); });
    b.addEventListener('mouseleave', arrancar);
    b.addEventListener('pointerdown', function(e){ x0 = e.clientX; dx = 0; clearTimeout(timer); });
    b.addEventListener('pointermove', function(e){ if(x0 == null) return; dx = e.clientX - x0; b.style.transform = 'translateX(' + dx + 'px)'; b.style.opacity = String(Math.max(0.2, 1 - Math.abs(dx) / 200)); });
    b.addEventListener('pointerup', function(){ if(x0 == null) return; x0 = null; if(Math.abs(dx) > 70){ quitar(); return; } b.style.transform = ''; b.style.opacity = ''; arrancar(); });
    b.addEventListener('pointercancel', function(){ x0 = null; b.style.transform = ''; b.style.opacity = ''; arrancar(); });
    b.addEventListener('click', function(e){
      if(Math.abs(dx) > 8) return;
      quitar();
      if(e.target.closest && e.target.closest('.av-cerrar')) return;
      if(typeof o.alTocar === 'function') o.alTocar(); else ir(o.id);
    });
    b.addEventListener('keydown', function(e){ if(e.key === 'Enter'){ b.click(); } else if(e.key === 'Escape') quitar(); });
    c.appendChild(b);
    arrancar();
    return b;
  }

  function porImprimir(){
    return ((global.S && global.S.shipments) || []).filter(function(s){
      var st = String((s && s.status) || '').toUpperCase();
      return s && s.id && (st === 'NUEVO PEDIDO' || st === 'EN PROCESO' || st === 'POR ALISTAR' || st === 'ALISTADO') && !(s.printed || s._printed);
    });
  }

  function imprimirFaltantes(){
    var l = porImprimir();
    if(!l.length){ if(typeof global.toast === 'function') global.toast('✅ No hay nada por imprimir'); return 0; }
    if(global.PrintModule && global.PrintModule.openList) global.PrintModule.openList(l.map(function(s){ return s.id; }));
    return l.length;
  }

  function paraLinks(){
    var marcados = global.Seleccion && global.Seleccion.marcados ? global.Seleccion.marcados() : [];
    if(marcados.length) return {lista: marcados, origen: 'marcados'};
    var vis = typeof global.visibleShipments === 'function' ? global.visibleShipments() : [];
    return {lista: vis || [], origen: 'vista'};
  }

  function textoLinks(lista, linkDe){
    return (lista || []).map(function(s){ var u = linkDe(s.id); return u ? (s.name || 'Pedido') + ': ' + u : ''; }).filter(Boolean).join('\n');
  }

  async function copiarLinks(){
    var p = paraLinks();
    if(!p.lista.length){ if(typeof global.toast === 'function') global.toast('Marca pedidos o filtra la lista primero'); return 0; }
    if(typeof global.linkSeguimientoDe !== 'function') return 0;
    var t = textoLinks(p.lista, global.linkSeguimientoDe);
    try{ await global.navigator.clipboard.writeText(t); }
    catch(e){ if(typeof global.toast === 'function') global.toast('⚠️ Tu navegador no dejó copiar'); return 0; }
    var n = t ? t.split('\n').length : 0;
    banner({i: '🔗', t: n + (n === 1 ? ' link de seguimiento copiado' : ' links de seguimiento copiados'), s: p.origen === 'marcados' ? 'de los pedidos marcados' : 'de la lista que estás viendo'});
    return n;
  }

  function pendientes(){
    var g = global.Atencion ? global.Atencion.calcular(global.S && global.S.shipments, Date.now()) : [];
    return g;
  }

  function _pintarBadge(){
    var b = global.document && global.document.getElementById('avBadge');
    if(!b) return;
    var n = pendientes().length;
    b.textContent = n > 9 ? '9+' : String(n);
    b.style.display = n ? '' : 'none';
    var btn = global.document.getElementById('avBtn');
    if(btn) btn.setAttribute('aria-label', 'Avisos' + (n ? ': ' + n + ' pendientes' : ''));
  }

  function _montar(){
    var slot = global.document.getElementById('avisosSlot');
    if(!slot || slot.querySelector('#avBtn')) return;
    slot.innerHTML = '<button type="button" id="avBtn" onclick="Avisos.abrir()" aria-label="Avisos" title="Avisos, mis acciones y vistas recientes">🔔<span id="avBadge" class="hdr-badge-n av-badge" style="display:none">0</span></button>';
    _pintarBadge();
  }

  async function sincronizar(){
    if(!global._fbBitacoraLeer) return _d;
    var r;
    try{ r = await global._fbBitacoraLeer(); }catch(e){ return _d; }
    var yo = _yo();
    var local = _cola.a.concat(_cola.v);
    _d = {a: ultimas((r.a || []).concat(_cola.a), LIMITE), v: ultimas((r.v || []).concat(_cola.v), LIMITE), t: r.t};
    var nuevos = _d.a.filter(function(x){ return x.ts > _vistoTs && x.u && x.u !== yo; });
    var max = _d.a.reduce(function(m, x){ return Math.max(m, x.ts || 0); }, _vistoTs);
    if(!_primera && nuevos.length){
      var g = agrupar(nuevos);
      g.slice(0, MAX_BANNERS - 1).forEach(function(y){ banner({i: y.i, t: textoDe(y), s: '👤 ' + y.u, id: y.n === 1 ? y.id : ''}); });
      if(g.length >= MAX_BANNERS) banner({i: '👥', t: 'y ' + (g.length - MAX_BANNERS + 1) + ' acciones más del equipo', alTocar: function(){ abrir('acciones'); }});
    }
    _primera = false;
    _vistoTs = max;
    if(((r.a || []).length > LIMITE || (r.v || []).length > LIMITE) && global._fbBitacoraRecortar && !local.length){
      global._fbBitacoraRecortar(ultimas(r.a, MAX), vistasRecientes(r.v), r.t).catch(function(){});
    }
    if(global.AvisosPanel && global.AvisosPanel.refrescar) global.AvisosPanel.refrescar();
    return _d;
  }

  function resumenVuelta(desde, ships, acciones, yo){
    var nuevos = 0, llegaron = 0;
    (ships || []).forEach(function(s){
      var c = Date.parse(String(s.createdAt || ''));
      if(isFinite(c) && c > desde) nuevos++;
      var f = s.fechas && s.fechas['LLEGÓ A DESTINO'];
      if(f && f > desde) llegaron++;
    });
    var otros = (acciones || []).filter(function(x){ return x.ts > desde && x.u && x.u !== yo; }).length;
    var partes = [];
    if(nuevos) partes.push(nuevos + (nuevos === 1 ? ' pedido nuevo' : ' pedidos nuevos'));
    if(llegaron) partes.push(llegaron + ' llegaron a destino');
    if(otros) partes.push(otros + (otros === 1 ? ' acción del equipo' : ' acciones del equipo'));
    return partes.length ? 'Mientras no estabas: ' + partes.join(' · ') : '';
  }

  function _visibilidad(){
    if(global.document.hidden){ _ocultoDesde = Date.now(); return; }
    var desde = _ocultoDesde;
    _ocultoDesde = 0;
    var antes = _vistoTs;
    sincronizar().then(function(){
      if(!desde || Date.now() - desde < AUSENCIA) return;
      setTimeout(function(){
        var t = resumenVuelta(desde, global.S && global.S.shipments, _d.a, _yo());
        if(t) banner({i: '👋', t: t, s: 'Toca para ver los avisos', ms: 8000, alTocar: function(){ abrir(); }});
      }, 3000);
    });
    return antes;
  }

  function abrir(tab){
    var M = global.Shalom && global.Shalom.modulo;
    if(!M){ return; }
    M('avisos-panel').then(function(){ global.AvisosPanel.abrir(tab || 'pendientes'); }, function(){ if(typeof global.toast === 'function') global.toast('⚠️ Revisa tu conexión'); });
  }

  function _envolver(nombre, fn){
    var o = global[nombre];
    if(typeof o !== 'function' || o._av) return;
    var w = function(){ try{ fn.apply(null, arguments); }catch(e){} return o.apply(this, arguments); };
    w._av = true;
    global[nombre] = w;
  }

  function _base(){
    var f = global._fechasEstado;
    if(typeof f === 'function') ((global.S && global.S.shipments) || []).forEach(function(s){ if(s && !s.fechas) f(s); });
  }

  function _nombreDe(id){ var s = ((global.S && global.S.shipments) || []).find(function(x){ return x.id === id; }); return s ? s.name : ''; }

  function _iniciar(){
    _montar();
    _envolver('openForm', function(id){ if(id) vista(id, _nombreDe(id)); });
    if(global.Cotizacion && typeof global.Cotizacion.abrir === 'function' && !global.Cotizacion.abrir._av){
      var ca = global.Cotizacion.abrir;
      global.Cotizacion.abrir = function(id){ try{ vista(id, _nombreDe(id)); }catch(e){} return ca.apply(this, arguments); };
      global.Cotizacion.abrir._av = true;
    }
    if(global.NotifyModule && typeof global.NotifyModule.add === 'function' && !global.NotifyModule.add._av){
      var na = global.NotifyModule.add, listo = Date.now() + 6000;
      global.NotifyModule.add = function(op){
        var r = na.apply(this, arguments);
        if(Date.now() > listo && op && op.shipId) banner({i: '📦', t: op.title || 'Pedido nuevo', s: op.sub || '', id: op.shipId});
        _pintarBadge();
        return r;
      };
      global.NotifyModule.add._av = true;
    }
    var rr = global.render;
    if(typeof rr === 'function' && !rr._av){
      global.render = function(){ var x = rr.apply(this, arguments); _base(); _pintarBadge(); return x; };
      global.render._av = true;
    }
    setTimeout(sincronizar, 3000);
    setInterval(function(){ if(!global.document.hidden) sincronizar(); }, CADA);
  }

  if(global.document){
    global.document.addEventListener('pointerdown', function(){ _gesto = Date.now(); }, true);
    global.document.addEventListener('keydown', function(){ _gesto = Date.now(); }, true);
    global.document.addEventListener('visibilitychange', _visibilidad);
    if(global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', function(){ setTimeout(_iniciar, 600); });
    else setTimeout(_iniciar, 600);
  }

  global.Avisos = {anotar: anotar, vista: vista, estadoCambiado: estadoCambiado, banner: banner, sincronizar: sincronizar, abrir: abrir, ir: ir,
    pendientes: pendientes, porImprimir: porImprimir, imprimirFaltantes: imprimirFaltantes, paraLinks: paraLinks, textoLinks: textoLinks, copiarLinks: copiarLinks, agrupar: agrupar, textoDe: textoDe, ultimas: ultimas, vistasRecientes: vistasRecientes, entrada: entrada, resumenVuelta: resumenVuelta,
    datos: function(){ return _d; }, _gesto: function(t){ _gesto = t; }, MAX: MAX};
})(window);
