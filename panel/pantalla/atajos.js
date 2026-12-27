(function(global){
  'use strict';

  var MAX_PEDIDOS = 6;
  var _lista = [];
  var _sel = 0;

  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _fn(n){ return typeof global[n] === 'function' ? global[n] : null; }

  function comandos(){
    var c = [
      {t: 'Nuevo envío', d: 'N', ico: '➕', run: function(){ var f = _fn('openForm'); if(f) f(); }},
      {t: 'Buscar pedido', d: '/', ico: '🔍', run: enfocarBusqueda},
      {t: 'Ir a Envíos', ico: '🚚', run: function(){ var f = _fn('goPage'); if(f) f('envios'); }},
      {t: 'Ir a Compartir', ico: '🔗', run: function(){ var f = _fn('goPage'); if(f) f('compartir'); }},
      {t: 'Ir a Configuración', ico: '⚙️', run: function(){ var f = _fn('goPage'); if(f) f('configurar'); }},
      {t: 'Garantías', ico: '🛡️', run: function(){ if(global.GarantiasBandeja) global.GarantiasBandeja.toggle(); }},
      {t: 'Actividad de clientes', ico: '👥', run: function(){ if(global.ActividadCampana) global.ActividadCampana.toggle(); }},
      {t: 'Avisos', ico: '🔔', run: function(){ if(global.Avisos) global.Avisos.abrir(); }},
      {t: 'Mis acciones recientes', ico: '🕐', run: function(){ if(global.Avisos) global.Avisos.abrir('acciones'); }},
      {t: 'Nuevos pedidos', ico: '📦', run: function(){ if(global.NotifyModule) setTimeout(global.NotifyModule.toggle, 0); }},
      {t: 'Pedido del día a proveedores', ico: '🛒', run: function(){ _modulo('compras', function(){ global.Compras.abrir('hoy'); }); }},
      {t: 'Calendario de compras y envíos', ico: '📅', run: function(){ _modulo('compras', function(){ global.Compras.abrir('cal'); }); }},
      {t: 'Stock de proveedores', ico: '📦', run: function(){ _modulo('stock', function(){ global.StockUI.abrir(); }); }},
      {t: 'Preguntar a Toby (asistente)', ico: '❓', run: function(){ if(global.TobyPuerta) global.TobyPuerta.abrir(); }},
      {t: 'Guías, casos y plantillas', ico: '📕', run: function(){ _modulo('guias', function(){ global.Guias.abrir(); }); }},
      {t: 'Inventario: contar y resumen', ico: '📋', run: function(){ _modulo('inventario', function(){ global.Inventario.abrir(); }); }},
      {t: 'Seguridad: apagar todo o modo bajo ataque', ico: '🛡', run: function(){ var f = _fn('goPage'); if(f) f('configurar'); _modulo('seguridad', function(){ global.Seguridad.abrir(); }); }},
      {t: 'Cotizaciones de proveedores', ico: '🏷', run: function(){ _modulo('comparar', function(){ global.Comparar.abrir('comp'); }); }},
      {t: 'Alistar pedidos', ico: '📋', run: function(){ _modulo('alistar', function(){ global.Alistar.abrir(); }); }},
      {t: 'Dashboard', ico: '📊', run: function(){ var f = _fn('abrirDashboard'); if(f) f(); }},
      {t: 'Papelera', ico: '🗑️', run: function(){ var f = _fn('openTrash'); if(f) f(); }},
      {t: 'Tema oscuro', ico: '⚙️', run: function(){ if(global.Tema) global.Tema.elegir('oscuro'); }},
      {t: 'Tema claro', ico: '⚙️', run: function(){ if(global.Tema) global.Tema.elegir('claro'); }},
      {t: 'Tema automático', ico: '⚙️', run: function(){ if(global.Tema) global.Tema.elegir('auto'); }}
    ];
    var A = global.Avisos;
    if(A){
      var d = A.datos();
      A.vistasRecientes(d.v).slice(0, 8).forEach(function(x){
        c.push({t: 'Abrir ' + (x.n || 'pedido') + ' (visto)', ico: '👁️', run: function(){ A.ir(x.id); }});
      });
      A.agrupar(d.a).filter(function(x){ return x.n === 1 && x.id; }).slice(0, 8).forEach(function(x){
        c.push({t: A.textoDe(x), ico: x.i, run: function(){ A.ir(x.id); }});
      });
    }
    if(global.Atencion){
      global.Atencion.REGLAS.forEach(function(r){
        c.push({t: r.texto, ico: r.ico, run: function(){ global.Atencion.ver(r.k); }});
      });
    }
    return c;
  }

  function _modulo(n, fn){
    if(global.Shalom && global.Shalom.modulo) global.Shalom.modulo(n).then(fn, function(){});
  }

  function _norm(t){ return String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  function buscar(q){
    var n = _norm(q).trim();
    var cmds = comandos().filter(function(c){ return !n || _norm(c.t).indexOf(n) >= 0; });
    var peds = [];
    if(n.length >= 2){
      var coincide = _fn('coincideBusqueda');
      peds = ((global.S && global.S.shipments) || []).filter(function(s){
        return s && s.id && (coincide ? coincide(s, n) : _norm(s.name).indexOf(n) >= 0);
      }).slice(0, MAX_PEDIDOS).map(function(s){
        return {t: String(s.name || 'Pedido'), d: String(s.status || ''), ico: '📦', run: function(){ var f = _fn('irAlPedido'); if(f) f(s.id); }};
      });
    }
    return cmds.concat(peds);
  }

  function _caja(){
    var d = global.document;
    var ov = d.getElementById('paletaOv');
    if(ov) return ov;
    ov = d.createElement('div');
    ov.id = 'paletaOv';
    ov.className = 'paleta-ov';
    ov.innerHTML = '<div class="paleta" role="dialog" aria-modal="true" aria-label="Comandos">'
      + '<input id="paletaIn" class="paleta-in" placeholder="Escribe una acción o un pedido…" autocomplete="off" spellcheck="false">'
      + '<div id="paletaLista" class="paleta-lista" role="listbox"></div>'
      + '<div class="paleta-pie">↑↓ elegir · Enter abrir · Esc cerrar</div></div>';
    ov.addEventListener('mousedown', function(e){ if(e.target === ov) cerrar(); });
    d.body.appendChild(ov);
    var inp = d.getElementById('paletaIn');
    inp.addEventListener('input', function(){ _sel = 0; _pintar(inp.value); });
    inp.addEventListener('keydown', function(e){
      if(e.key === 'ArrowDown'){ e.preventDefault(); _mover(1); }
      else if(e.key === 'ArrowUp'){ e.preventDefault(); _mover(-1); }
      else if(e.key === 'Enter'){ e.preventDefault(); ejecutar(_sel); }
      else if(e.key === 'Escape'){ e.preventDefault(); cerrar(); }
    });
    return ov;
  }

  function _pintar(q){
    _lista = buscar(q);
    var box = global.document.getElementById('paletaLista');
    if(!box) return;
    if(!_lista.length){ box.innerHTML = '<div class="paleta-vacio">Nada con ese nombre</div>'; return; }
    box.innerHTML = _lista.map(function(c, i){
      return '<button type="button" role="option" class="paleta-item' + (i === _sel ? ' on' : '') + '" aria-selected="' + (i === _sel) + '" data-i="' + i + '">'
        + '<span class="paleta-ico">' + c.ico + '</span><span class="paleta-t">' + _esc(c.t) + '</span>' + (c.d ? '<kbd>' + _esc(c.d) + '</kbd>' : '') + '</button>';
    }).join('');
    var bs = box.querySelectorAll('.paleta-item');
    for(var j = 0; j < bs.length; j++) bs[j].onclick = function(){ ejecutar(Number(this.getAttribute('data-i'))); };
  }

  function _mover(d){
    if(!_lista.length) return;
    _sel = (_sel + d + _lista.length) % _lista.length;
    _pintar(global.document.getElementById('paletaIn').value);
    var on = global.document.querySelector('.paleta-item.on');
    if(on && on.scrollIntoView) on.scrollIntoView({block: 'nearest'});
  }

  function abrir(){
    var ov = _caja();
    ov.classList.add('on');
    var inp = global.document.getElementById('paletaIn');
    inp.value = '';
    _sel = 0;
    _pintar('');
    inp.focus();
  }

  function cerrar(){
    var ov = global.document.getElementById('paletaOv');
    if(ov) ov.classList.remove('on');
  }

  function ejecutar(i){
    var c = _lista[i];
    if(!c) return false;
    cerrar();
    c.run();
    return true;
  }

  function enfocarBusqueda(){
    var f = _fn('goPage');
    if(f) f('envios');
    var s = global.document.getElementById('fSearch');
    if(s){ s.focus(); if(s.select) s.select(); }
  }

  function _escribiendo(e){
    var t = e.target;
    if(!t || !t.tagName) return false;
    return /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
  }

  function _hayVentana(){ return !!global.document.querySelector('.overlay.open, #paletaOv.on'); }

  function tecla(e){
    if((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key).toLowerCase() === 'k'){
      e.preventDefault();
      var ov = global.document.getElementById('paletaOv');
      if(ov && ov.classList.contains('on')) cerrar(); else abrir();
      return 'paleta';
    }
    if(e.ctrlKey || e.metaKey || e.altKey || _escribiendo(e) || _hayVentana()) return '';
    if(e.key === '/'){ e.preventDefault(); enfocarBusqueda(); return 'buscar'; }
    if(e.key === 'n' || e.key === 'N'){ e.preventDefault(); var f = _fn('openForm'); if(f) f(); return 'nuevo'; }
    return '';
  }

  global.Atajos = {abrir: abrir, cerrar: cerrar, buscar: buscar, comandos: comandos, ejecutar: ejecutar, tecla: tecla};
  global.document.addEventListener('keydown', tecla);
})(window);
