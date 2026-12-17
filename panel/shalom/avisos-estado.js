(function(global){
  'use strict';

  var _hist = {page: 0, ultima: 1, filas: [], ocupado: false};

  function _el(id){ return global.document.getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _motivo(m){
    if(global.Shalom && typeof global.Shalom.textoMotivo === 'function') return global.Shalom.textoMotivo(m);
    return 'No se pudo consultar.';
  }
  function _fecha(iso){
    var t = Date.parse(iso || '');
    if(!isFinite(t)) return '';
    return new Date(t).toLocaleString('es-PE', {day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit'});
  }

  function revisionHtml(r){
    if(!r || !r.ok) return '<div class="info-mal">' + _esc(_motivo(r && r.motivo)) + '</div>';
    var w = r.webhook || {}, e = r.entregas || {};
    var partes = [];
    if(!w.ok) partes.push('<div class="info-mal">Webhook: ' + _esc(_motivo(w.motivo)) + '</div>');
    else if(!w.configurado) partes.push('<div class="info-mal">Shalom no tiene ningún webhook configurado. Pulsa «Activar avisos al instante».</div>');
    else if(!w.esEste) partes.push('<div class="info-mal">Shalom avisa a otra dirección (' + _esc(w.host || 'desconocida') + '), no a este panel. Vuelve a activar los avisos.</div>');
    else partes.push('<div class="info-bien">✅ Shalom avisa a este panel.</div>');
    if(w.ok && w.configurado && !r.activo) partes.push('<div class="info-mal">En el panel los avisos figuran apagados.</div>');
    if(!e.ok){
      partes.push('<div class="info-mal">Entregas: ' + _esc(_motivo(e.motivo)) + '</div>');
    } else if(!e.revisadas){
      partes.push('<div>Todavía no hay entregas registradas.</div>');
    } else {
      partes.push('<div>Últimas ' + e.revisadas + ' entregas: <b>' + e.exitosas + '</b> bien' +
        (e.fallidas ? ' · <b class="info-alerta">' + e.fallidas + ' fallidas</b>' : '') +
        (e.pendientes ? ' · ' + e.pendientes + ' en espera' : '') +
        (e.canceladas ? ' · ' + e.canceladas + ' canceladas' : '') + '</div>');
      if(e.ultima && e.ultima.fecha) partes.push('<div>Última: ' + _esc(_fecha(e.ultima.fecha)) + ' (' + _esc(e.ultima.estado === 'SUCCESS' ? 'bien' : e.ultima.estado.toLowerCase()) + ')</div>');
      if(e.fallos && e.fallos.length){
        partes.push('<ul class="info-lista">' + e.fallos.map(function(f){
          return '<li>' + _esc(_fecha(f.fecha) || 'sin fecha') + (f.guia ? ' · guía ' + _esc(f.guia) : '') + (f.http ? ' · respondió ' + _esc(f.http) : ' · sin respuesta') + '</li>';
        }).join('') + '</ul>');
      }
    }
    return partes.join('');
  }

  async function revisar(){
    var out = _el('avisosRevision'), b = _el('btnRevisarAvisos');
    if(!global.Shalom || typeof global.Shalom.revisarAvisos !== 'function'){ _toast('Recarga la página'); return null; }
    var txt = b ? b.innerHTML : '';
    if(b){ b.disabled = true; b.textContent = '⏳ Revisando…'; }
    var r = null;
    try{ r = await global.Shalom.revisarAvisos(); }catch(e){ r = {ok: false, motivo: 'SIN_RED'}; }
    if(b){ b.disabled = false; b.innerHTML = txt; }
    if(out) out.innerHTML = revisionHtml(r);
    return r;
  }

  function _enPanel(guia){
    return ((global.S && global.S.shipments) || []).some(function(s){
      return String(s.trackingOrderNumber || s.shalomGuia || '') === guia;
    });
  }

  function historialHtml(filas, page, ultima){
    if(!filas.length) return '<div>Shalom no tiene envíos entregados para mostrar.</div>';
    return '<div class="info-cab">Entregados en Shalom</div><ul class="info-lista hist-shalom">' + filas.map(function(f){
      return '<li><b>' + _esc(f.guia) + '</b>' + (_enPanel(f.guia) ? ' <span class="info-bien">· en tu panel</span>' : '') +
        '<br><small>' + [f.fecha, f.destino, f.cliente].filter(Boolean).map(_esc).join(' · ') + '</small></li>';
    }).join('') + '</ul>' +
      (page < ultima ? '<button type="button" class="btn-sec hist-mas" onclick="AvisosEstado.historial(' + (page + 1) + ')">Ver más</button>' : '');
  }

  async function historial(page){
    var p = parseInt(page, 10) > 0 ? parseInt(page, 10) : 1;
    var out = _el('historialShalom');
    if(_hist.ocupado) return null;
    if(!global.Shalom || typeof global.Shalom.historial !== 'function'){ _toast('Recarga la página'); return null; }
    _hist.ocupado = true;
    var b = _el('btnHistorialShalom');
    var txt = b ? b.innerHTML : '';
    if(b){ b.disabled = true; b.textContent = '⏳ Leyendo…'; }
    var r = null;
    try{ r = await global.Shalom.historial(p); }catch(e){ r = {ok: false, motivo: 'SIN_RED'}; }
    _hist.ocupado = false;
    if(b){ b.disabled = false; b.innerHTML = txt; }
    if(!r || !r.ok){
      if(out) out.innerHTML = '<div class="info-mal">' + _esc(_motivo(r && r.motivo)) + '</div>';
      return r;
    }
    _hist.filas = p === 1 ? r.filas.slice() : _hist.filas.concat(r.filas);
    _hist.page = p; _hist.ultima = r.ultimaPagina || 1;
    if(out) out.innerHTML = historialHtml(_hist.filas, _hist.page, _hist.ultima);
    return r;
  }

  function detalleHtml(r){
    if(!r || !r.ok) return '<div class="info-mal">' + _esc(r && r.motivo === 'NO_ENCONTRADO' ? 'Shalom no encontró el detalle de esta guía.' : _motivo(r && r.motivo)) + '</div>';
    return '<dl class="detalle-shalom">' + (r.campos || []).map(function(c){
      return '<dt>' + _esc(c.k) + '</dt><dd>' + _esc(c.v) + '</dd>';
    }).join('') + '</dl>';
  }

  async function detalle(guia, codigo, destinoId){
    var out = _el(destinoId || 'trkDetalleShalom');
    if(!global.Shalom || typeof global.Shalom.detalle !== 'function'){ _toast('Recarga la página'); return null; }
    if(out) out.innerHTML = '<div>⏳ Consultando…</div>';
    var r = null;
    try{ r = await global.Shalom.detalle(guia, codigo); }catch(e){ r = {ok: false, motivo: 'SIN_RED'}; }
    if(out) out.innerHTML = detalleHtml(r);
    return r;
  }

  global.AvisosEstado = {revisar: revisar, revisionHtml: revisionHtml, historial: historial, historialHtml: historialHtml,
    detalle: detalle, detalleHtml: detalleHtml};
})(window);
