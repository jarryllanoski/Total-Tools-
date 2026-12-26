(function(){

  var _notifs = [];

  var style = document.createElement('style');
  style.textContent = `#notifyBadge{display:none;position:absolute;top:-3px;right:-3px;background:var(--accion);color:var(--sobre-accion);font-size:9px;font-weight:900;min-width:16px;height:16px;border-radius:8px;align-items:center;justify-content:center;padding:0 3px;line-height:1;font-family:inherit;}#notifyPanel{position:fixed;top:60px;right:8px;width:310px;background:var(--bg2);border:1px solid var(--bd);border-radius:14px;box-shadow:0 8px 32px rgba(0,0,0,.5);z-index:9998;display:none;overflow:hidden;max-height:80vh;}#notifyPanel.open{display:flex;flex-direction:column;}.notify-hdr{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;background:var(--bg3);border-bottom:1px solid var(--bd);flex-shrink:0;}.notify-hdr-title{font-size:13px;font-weight:700;color:var(--text);}.notify-clear{background:none;border:none;font-size:11px;color:var(--text2);cursor:pointer;font-family:inherit;padding:0;}.notify-clear:hover{color:var(--text);}.notify-imp{font-size:16px;min-width:32px;min-height:32px;display:flex;align-items:center;justify-content:center;border-radius:8px}.notify-seg{cursor:pointer;font-family:inherit}.notify-list{overflow-y:auto;flex:1;}.notify-item{display:flex;align-items:flex-start;gap:10px;padding:11px 14px;border-bottom:1px solid rgba(48,54,61,.5);}.notify-item:last-child{border-bottom:none;}.notify-icon{font-size:17px;flex-shrink:0;margin-top:2px;}.notify-content{flex:1;min-width:0;}.notify-title{font-size:12px;font-weight:700;color:var(--text);margin-bottom:2px;}.notify-sub{font-size:11px;color:var(--text2);line-height:1.4;margin-bottom:7px;}.notify-actions{display:flex;flex-wrap:wrap;gap:6px;}.notify-actions .link-chip{max-width:none;white-space:nowrap}.notify-btn{padding:5px 10px;border-radius:7px;border:none;font-size:11px;font-weight:700;cursor:pointer;font-family:inherit;}.notify-btn-ver{background:color-mix(in srgb,var(--blue) 15%,transparent);border:1px solid color-mix(in srgb,var(--blue) 30%,transparent);color:var(--blue);}.notify-btn-print{background:color-mix(in srgb,var(--purple) 15%,transparent);border:1px solid color-mix(in srgb,var(--purple) 30%,transparent);color:var(--purple);}.notify-btn-printed{background:color-mix(in srgb,var(--green) 10%,transparent);border:1px solid color-mix(in srgb,var(--green) 25%,transparent);color:var(--green);cursor:default;}.notify-time{font-size:10px;color:var(--text2);flex-shrink:0;margin-top:2px;}.notify-empty{text-align:center;padding:24px;color:var(--text2);font-size:12px;}.notify-dot{width:6px;height:6px;border-radius:50%;background:var(--borde-fuerte);flex-shrink:0;margin-top:6px;}/* Resaltado de card al navegar desde notificación */@keyframes notifyHighlight{0%{box-shadow:0 0 0 3px color-mix(in srgb,var(--purple) 80%,transparent);}50%{box-shadow:0 0 0 6px color-mix(in srgb,var(--purple) 40%,transparent);}100%{box-shadow:0 0 0 3px color-mix(in srgb,var(--purple) 80%,transparent);}}.notify-card-highlight{animation:notifyHighlight .6s ease infinite;border-color:color-mix(in srgb,var(--purple) 60%,transparent) !important;}`;
  document.head.appendChild(style);

  function _inject(){
    var slot = document.getElementById('notifyBellSlot');
    if(!slot || slot.querySelector('#notifyBtn')) return;

    slot.innerHTML =
      '<button id="notifyBtn" onclick="NotifyModule.toggle()" aria-label="Pedidos nuevos" title="Pedidos nuevos">'+
        '📥'+
        '<span id="notifyBadge">0</span>'+
      '</button>';

    var panel = document.createElement('div');
    panel.id = 'notifyPanel';
    panel.innerHTML =
      '<div class="notify-hdr">'+
        '<span class="notify-hdr-title">📥 Pedidos nuevos</span>'+
        '<span style="display:flex;align-items:center;gap:10px"><button type="button" class="notify-clear notify-imp" onclick="NotifyModule.imprimirTodos()" aria-label="Imprimir todos los sin imprimir" title="Imprimir todos los sin imprimir">🖨️</button>'+
        '<button class="notify-clear" onclick="NotifyModule.clearAll()">Limpiar todo</button></span>'+
      '</div>'+
      '<div class="notify-list" id="notifyList">'+
        '<div class="notify-empty">Sin notificaciones</div>'+
      '</div>';
    document.body.appendChild(panel);

    document.addEventListener('click', function(e){
      if(!e.target.isConnected) return;
      if(!e.target.closest('#notifyPanel') && !e.target.closest('#notifyBtn')){
        panel.classList.remove('open');
      }
    });
  }

  function _impreso(s){
    if(window.PrintModule && typeof window.PrintModule.impreso === 'function') return window.PrintModule.impreso(s);
    return !!(s && (s.printed || s._printed));
  }

  function _nroDe(shipId){
    if(!window.NroComprobante || !shipId || !window.S || !S.shipments) return '';
    var s = S.shipments.find(function(x){ return x && x.id === shipId; });
    return s ? NroComprobante.de(s) : '';
  }

  function _render(){
    var list  = document.getElementById('notifyList');
    var badge = document.getElementById('notifyBadge');
    if(!list) return;

    var sinImprimir = _notifs.filter(function(n){ return !n.printed; }).length;
    if(badge){
      badge.textContent = sinImprimir;
      badge.style.display = sinImprimir > 0 ? 'flex' : 'none';
    }

    if(!_notifs.length){
      list.innerHTML = '<div class="notify-empty">Sin notificaciones</div>';
      return;
    }

    list.innerHTML = _notifs.map(function(n, i){
      var printedHtml = n.printed
        ? '<button class="notify-btn notify-btn-printed" disabled>✅ Impreso</button>'
        : '<button class="notify-btn notify-btn-print" onclick="NotifyModule.imprimir('+i+')">🖨️ Imprimir</button>';

      var linkHtml = n.link
        ? '<a href="' + escU(n.link) + '" target="_blank" rel="noopener" class="link-chip" onclick="event.stopPropagation()">🔗 Link</a>'
        : '';

      return '<div class="notify-item">' +
        '<div class="notify-icon">' + n.icon + '</div>' +
        '<div class="notify-content">' +
          '<div class="notify-title">' + _esc(n.title) + '</div>' +
          '<div class="notify-sub">'   + _esc(n.sub)   + '</div>' +
          (_nroDe(n.shipId) ? '<div class="notify-sub" style="opacity:.75;margin-top:-4px">🧾 ' + _esc(_nroDe(n.shipId)) + '</div>' : '') +
          '<div class="notify-actions">' +
            '<button class="notify-btn notify-btn-ver" onclick="NotifyModule.ver('+i+')">👁 Ver</button>' +
            printedHtml +
            linkHtml +
            '<button type="button" class="link-chip notify-seg" onclick="event.stopPropagation();NotifyModule.copiarSeg('+i+')" aria-label="Copiar link de seguimiento" title="Copiar link de seguimiento">📋 Seguimiento</button>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;align-items:flex-end;gap:4px">' +
          '<div class="notify-time">' + n.time + '</div>' +
          (!n.read ? '<div class="notify-dot"></div>' : '') +
        '</div>' +
      '</div>';
    }).join('');
  }

  function _timeAgo(ts){
    var d = Date.now() - ts;
    var m = Math.floor(d/60000);
    if(m < 1)    return 'ahora';
    if(m < 60)   return m + 'min';
    if(m < 1440) return Math.floor(m/60) + 'h';
    return Math.floor(m/1440) + 'd';
  }

  function _esc(s){
    return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
  }

  function _closePanel(){
    var panel = document.getElementById('notifyPanel');
    if(panel) panel.classList.remove('open');
  }

  function _verShipment(id){
    _closePanel();

    if(typeof window.irAlPedido === 'function') window.irAlPedido(id);
    else if(typeof window.render === 'function') window.render();
  }

  function _imprimirShipment(id, notifIdx){
    _closePanel();

    var ship = window.S && window.S.shipments && window.S.shipments.find(function(s){ return s.id===id; });
    if(!ship) return;

    if(window.PrintModule && window.PrintModule.openOne){
      window.PrintModule.openOne(id);
    }

    var _onAfterPrint = function(){
      window.removeEventListener('afterprint', _onAfterPrint);
      ship._printed = true;
      if(typeof window.save === 'function') window.save(ship.id);
      if(_notifs[notifIdx]) _notifs[notifIdx].printed = true;
      _render();
      if(typeof window.toast === 'function') window.toast('✅ Impreso — ' + ship.name);
    };
    window.addEventListener('afterprint', _onAfterPrint);
    setTimeout(function(){ window.removeEventListener('afterprint', _onAfterPrint); }, 30000);
  }

  var _seenIds = {};

  function _checkNewShipments(){
    var S = window.S;
    if(!S || !S.shipments) return;

    S.shipments.forEach(function(s){
      if(_seenIds[s.id]) {
        var existing = _notifs.find(function(n){ return n.shipId === s.id; });
        if(existing && _impreso(s) && !existing.printed){
          existing.printed = true;
          _render();
        }
        return;
      }
      _seenIds[s.id] = true;

      var ts = s.createdAt ? new Date(s.createdAt).getTime() : 0;
      if(!ts || Date.now() - ts > 2*60*60*1000) return;
      if(s.fromForm || s.status==='NUEVO PEDIDO'){
        window.NotifyModule.add({
          icon:    '📦',
          title:   'Nuevo pedido — ' + s.name,
          sub:     s.courier + ' · ' + (s.address||s.ciudadDestino||'—').substring(0,45),
          shipId:  s.id,
          printed: _impreso(s),
          ts:      ts,
          link:    (s.links && s.links[0] && s.links[0].u) || ''
        });
      }
    });
  }

  window.NotifyModule = {

    add: function(opts){
      if(_notifs.find(function(n){ return n.shipId === opts.shipId; })) return;
      _notifs.unshift({
        icon:    opts.icon    || '🔔',
        title:   opts.title   || '',
        sub:     opts.sub     || '',
        shipId:  opts.shipId  || '',
        printed: opts.printed || false,
        link:    opts.link    || '',
        time:    _timeAgo(opts.ts || Date.now()),
        ts:      opts.ts || Date.now(),
        read:    false
      });
      if(_notifs.length > 20) _notifs.pop();
      _render();
    },

    ver: function(idx){
      var n = _notifs[idx]; if(!n) return;
      n.read = true;
      _verShipment(n.shipId);
      _render();
    },

    imprimir: function(idx){
      var n = _notifs[idx]; if(!n) return;
      n.read = true;
      _render();
      _imprimirShipment(n.shipId, idx);
    },

    imprimirTodos: function(){
      if(window.Avisos && window.Avisos.imprimirFaltantes) window.Avisos.imprimirFaltantes();
    },

    copiarSeg: function(idx){
      var n = _notifs[idx]; if(!n) return false;
      var u = typeof window.linkSeguimientoDe === 'function' ? window.linkSeguimientoDe(n.shipId) : '';
      if(!u){ window.toast && toast('⚠️ Ese pedido ya no está en la lista'); return false; }
      navigator.clipboard.writeText(u).then(function(){ window.toast && toast('📋 Link de seguimiento copiado'); }, function(){ window.toast && toast('⚠️ Tu navegador no dejó copiar'); });
      return true;
    },

    clearAll: function(){
      _notifs = [];
      _seenIds = {};
      _render();
    },

    toggle: function(){
      var panel = document.getElementById('notifyPanel');
      if(!panel) return;
      panel.classList.toggle('open');
      if(panel.classList.contains('open')){
        _notifs.forEach(function(n){ n.time = _timeAgo(n.ts); });
        _render();
      }
    },

    check: _checkNewShipments
  };

  function init(){
    _inject();
    var _origRender = window.render;
    if(typeof _origRender === 'function'){
      window.render = function(){
        _origRender.apply(this, arguments);
        _checkNewShipments();
      };
    } else {
      setTimeout(init, 400);
      return;
    }
  }

  if(document.readyState !== 'complete'){
    document.addEventListener('DOMContentLoaded', function(){ setTimeout(init, 400); });
  } else {
    setTimeout(init, 400);
  }

})();
