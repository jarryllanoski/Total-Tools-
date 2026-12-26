(function(global){
  'use strict';

  var ICO = {estado: '🔄', impreso: '🖨️', ticket: '🧾', whatsapp: '💬', nota: '📝', compra: '🛒', recibido: '📦', alistado: '📋', falta: '⚠️'};
  var ESTILOS = '.hst-hoja{position:fixed;inset:0;z-index:9985;display:none;align-items:flex-end;justify-content:center;background:color-mix(in srgb,var(--negro) 55%,transparent)}.hst-hoja.on{display:flex}.hst-cuerpo{width:min(520px,100vw);max-height:90vh;overflow:auto;background:var(--superficie);color:var(--texto);border-radius:16px 16px 0 0;border:1px solid var(--borde-fuerte);padding:14px 16px 20px;box-sizing:border-box}.hst-cab{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;margin-bottom:4px}.hst-x{min-width:36px;min-height:36px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.hst-sub{font-size:12px;color:var(--text2);margin-bottom:12px}.hst-lin{list-style:none;margin:0;padding:0 0 0 6px;border-left:2px solid var(--borde)}.hst-lin li{position:relative;padding:7px 0 7px 16px}.hst-lin li::before{content:"";position:absolute;left:-7px;top:12px;width:10px;height:10px;border-radius:50%;background:var(--superficie);border:2px solid var(--borde-fuerte)}.hst-lin li.sh::before{border-color:var(--accion)}.hst-lin b{font-size:13px;display:block}.hst-lin small{font-size:11px;color:var(--text2)}.hst-btn{width:100%;min-height:38px;margin:0 0 12px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;font-weight:700;cursor:pointer}';

  function _el(id){ return global.document.getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _ms(v){
    if(typeof v === 'number') return v;
    var t = Date.parse(String(v || ''));
    return isFinite(t) ? t : 0;
  }
  function _quien(u){ return !u ? '' : u === 'auto' ? 'automático' : u === 'shalom' ? 'por Shalom' : 'por ' + u; }

  function linea(s){
    var out = [];
    if(!s) return out;
    var c = _ms(s.createdAt);
    if(c) out.push({t: c, i: '🆕', txt: 'Pedido creado', sub: s.fromForm ? 'desde el formulario' : ''});
    (Array.isArray(s.hist) ? s.hist : []).forEach(function(h){
      if(!h || !h.t) return;
      var txt = h.e === 'estado' ? 'Pasó a ' + h.d : h.e === 'impreso' ? 'Etiqueta impresa' : h.e === 'ticket' ? 'Ticket de Shalom guardado' :
        h.e === 'whatsapp' ? 'WhatsApp enviado' + (h.d ? ' (' + h.d + ')' : '') : h.e === 'compra' ? 'Pedido al proveedor: ' + h.d : h.e === 'recibido' ? 'Llegó del proveedor: ' + h.d :
        h.e === 'alistado' ? 'Alistado: ' + h.d : h.e === 'falta' ? 'Al alistar: ' + h.d : (h.d || h.e);
      out.push({t: h.t, i: ICO[h.e] || '•', txt: txt, sub: _quien(h.u)});
    });
    var r = _ms(s.shalomRegistradoEn);
    if(r) out.push({t: r, i: '🚌', txt: 'Registrado en Shalom', sub: s.shalomGuia ? 'Orden ' + s.shalomGuia : ''});
    var ta = s.ticketAuto;
    if(ta && ta.estado === 'ok' && ta.ts) out.push({t: ta.ts, i: '🧾', txt: 'Ticket de Shalom jalado solo', sub: 'en la nube'});
    if(ta && ta.estado === 'vencida' && ta.ts) out.push({t: ta.ts, i: '⏰', txt: 'Registro de Shalom vencido', sub: 'no se dejó a tiempo'});
    var vistos = {};
    (Array.isArray(s.trackingHistory) ? s.trackingHistory : []).forEach(function(h){
      if(!h || h.source === 'manual') return;
      var t = _ms(h.date), est = String(h.status || '');
      if(!t || !est || vistos[est]) return;
      vistos[est] = 1;
      out.push({t: t, i: '📦', txt: 'Shalom: ' + est, sub: '', sh: true});
    });
    (Array.isArray(s.trackingHistorialShalom) ? s.trackingHistorialShalom : []).forEach(function(h){
      if(!h || !h.estado || vistos[h.estado]) return;
      vistos[h.estado] = 1;
      out.push({t: _ms(h.fecha), i: '📦', txt: 'Shalom: ' + h.estado, sub: h.lugar || '', sh: true});
    });
    return out.sort(function(a, b){ return b.t - a.t; });
  }

  function _fecha(t){
    if(!t) return '';
    try{ return new Date(t).toLocaleString('es-PE', {day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'}); }catch(e){ return ''; }
  }

  function html(s){
    var l = linea(s);
    var guia = String((s && (s.trackingOrderNumber || s.shalomGuia)) || '').trim();
    var cod = String((s && (s.trackingOrderCode || s.shalomCodigo)) || '').trim().toUpperCase();
    var det = /^(?:[0-9]{8}|1[0-9]{8})$/.test(guia) && /^[A-Z0-9]{4,8}$/.test(cod);
    return (det ? '<button type="button" class="hst-btn" data-det="1">🔎 Ver el detalle completo en Shalom</button>' : '') +
      (l.length ? '<ul class="hst-lin">' + l.map(function(x){
        return '<li' + (x.sh ? ' class="sh"' : '') + '><b>' + _esc(x.i + ' ' + x.txt) + '</b><small>' + _esc([_fecha(x.t), x.sub].filter(Boolean).join(' · ')) + '</small></li>';
      }).join('') + '</ul>' : '<div class="hst-sub">Todavía no hay movimientos guardados para este pedido.</div>');
  }

  var _id = '';
  function _hoja(){
    var h = _el('hstHoja'); if(h) return h;
    if(!_el('hstEstilos')){ var st = global.document.createElement('style'); st.id = 'hstEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st); }
    h = global.document.createElement('div');
    h.id = 'hstHoja'; h.className = 'hst-hoja';
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-labelledby', 'hstTitulo');
    h.innerHTML = '<div class="hst-cuerpo"><div class="hst-cab"><div><b id="hstTitulo">🕐 Historial</b><div class="hst-sub" id="hstSub"></div></div>' +
      '<button type="button" class="hst-x" id="hstCerrar" aria-label="Cerrar" title="Cerrar">✕</button></div><div id="hstCuerpo"></div></div>';
    global.document.body.appendChild(h);
    h.addEventListener('click', function(e){
      if(e.target === h) return cerrar();
      if(e.target.closest && e.target.closest('[data-det]')){
        var s = _pedido(_id);
        if(!s) return;
        var g = String(s.trackingOrderNumber || s.shalomGuia || ''), c = String(s.trackingOrderCode || s.shalomCodigo || '').toUpperCase();
        cerrar();
        global.Shalom.modulo('avisos-estado').then(function(){ global.AvisosEstado.detalle(g, c); });
      }
    });
    h.addEventListener('keydown', function(e){ if(e.key === 'Escape') cerrar(); });
    _el('hstCerrar').onclick = cerrar;
    return h;
  }

  function _pedido(id){ return ((global.S && global.S.shipments) || []).find(function(x){ return x.id === id; }) || null; }

  function abrir(id){
    var s = _pedido(id);
    if(!s){ if(typeof global.toast === 'function') global.toast('⚠️ Ese pedido ya no está en la lista'); return false; }
    _id = id;
    _hoja().classList.add('on');
    _el('hstSub').textContent = [s.name, s.courier, s.trackingOrderNumber || s.shalomGuia].filter(Boolean).join(' · ');
    _el('hstCuerpo').innerHTML = html(s);
    var c = _el('hstCerrar'); if(c && c.focus) c.focus();
    return true;
  }

  function cerrar(){ var h = _el('hstHoja'); if(h) h.classList.remove('on'); }

  global.Historial = {abrir: abrir, cerrar: cerrar, linea: linea, html: html};
})(window);
