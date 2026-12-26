(function(global){
  'use strict';

  var DIA = 86400000;
  var CERRADOS = ['FINALIZADO', 'ENTREGADO', 'CANCELADO'];
  var EN_CAMINO = ['ENVIADO', 'LLEGÓ A DESTINO', 'PENDIENTE DE PAGO'];
  var _activo = null;

  function _st(s){ return String((s && s.status) || '').trim().toUpperCase(); }
  function _edad(s, ahora){
    var t = Date.parse(String((s && (s.createdAt || s.date)) || ''));
    return isFinite(t) ? ahora - t : 0;
  }

  var REGLAS = [
    {k: 'garantia', ico: '🛡️', texto: 'Garantías abiertas', urgente: true,
      ok: function(s){ return !!(s.reclamo && (s.reclamo.estado === 'RECIBIDO' || s.reclamo.estado === 'EN REVISIÓN')); }},
    {k: 'bot', ico: '⚠️', texto: 'Posibles pedidos de bot',
      ok: function(s){ return Array.isArray(s.alertas) && s.alertas.length > 0 && CERRADOS.indexOf(_st(s)) < 0; }},
    {k: 'nuevos', ico: '🆕', texto: 'Nuevos sin atender (más de 1 día)',
      ok: function(s, ahora){ return _st(s) === 'NUEVO PEDIDO' && _edad(s, ahora) > DIA; }},
    {k: 'pago', ico: '💰', texto: 'Pendientes de pago (más de 3 días)',
      ok: function(s, ahora){ return _st(s) === 'PENDIENTE DE PAGO' && _edad(s, ahora) > 3 * DIA; }},
    {k: 'registrar', ico: '🚌', texto: 'Por registrar en Shalom',
      ok: function(s){ return (_st(s) === 'POR ALISTAR' || _st(s) === 'ALISTADO') && /SHALOM/i.test(String(s.courier || '')) && !(s.shalomGuia || s.trackingOrderNumber); }},
    {k: 'imprimir', ico: '🖨️', texto: 'Por imprimir la etiqueta',
      ok: function(s){ return (_st(s) === 'POR ALISTAR' || _st(s) === 'ALISTADO') && !(s.printed || s._printed); }},
    {k: 'recoger', ico: '⏳', texto: 'Llevan 5+ días sin recoger en la agencia',
      ok: function(s, ahora){ var f = s.fechas && s.fechas['LLEGÓ A DESTINO']; return _st(s) === 'LLEGÓ A DESTINO' && typeof f === 'number' && ahora - f > 5 * DIA; }},
    {k: 'vencida', ico: '⏰', texto: 'Registro de Shalom vencido (no se dejó a tiempo)',
      ok: function(s){ return !!(s.ticketAuto && s.ticketAuto.estado === 'vencida') && CERRADOS.indexOf(_st(s)) < 0; }},
    {k: 'guia', ico: '🚚', texto: 'Enviados por Shalom sin guía',
      ok: function(s){ return EN_CAMINO.indexOf(_st(s)) >= 0 && /SHALOM/i.test(String(s.courier || '')) && !(s.shalomGuia || s.trackingOrderNumber || s.docGuia); }}
  ];

  function calcular(ships, ahora){
    var l = Array.isArray(ships) ? ships : [];
    return REGLAS.map(function(r){
      var ids = l.filter(function(s){ return s && s.id && r.ok(s, ahora); }).map(function(s){ return s.id; });
      return {k: r.k, ico: r.ico, texto: r.texto, urgente: !!r.urgente, ids: ids};
    }).filter(function(g){ return g.ids.length > 0; });
  }

  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

  function _grupos(){ return calcular(global.S && global.S.shipments, Date.now()); }

  function activo(){ return _activo; }

  function filtrar(ships){
    if(!_activo) return ships;
    var g = _grupos().filter(function(x){ return x.k === _activo; })[0];
    var ids = g ? g.ids : [];
    return (ships || []).filter(function(s){ return ids.indexOf(s.id) >= 0; });
  }

  function pintar(){
    var box = global.document.getElementById('atencionBox');
    if(!box) return;
    var grupos = _grupos();
    var dash = function(){
      if(!global.Dash) return;
      var t = grupos.reduce(function(a, g){ return a + g.ids.length; }, 0);
      global.Dash.actualizar(t, grupos.some(function(g){ return g.urgente; }), !!_activo);
    };
    dash();
    if(_activo){
      var g = grupos.filter(function(x){ return x.k === _activo; })[0];
      var r = REGLAS.filter(function(x){ return x.k === _activo; })[0];
      box.innerHTML = '<div class="aten aten-on"><span class="aten-ico">' + r.ico + '</span><span class="aten-t">' + _esc(r.texto) + ' · ' + (g ? g.ids.length : 0) + '</span>'
        + '<button type="button" class="aten-quitar" onclick="Atencion.quitar()">Ver todo ✕</button></div>';
      return;
    }
    if(!grupos.length){
      box.innerHTML = '<div class="aten aten-ok">✅ <span class="aten-t">Todo al día</span></div>';
      return;
    }
    var total = grupos.reduce(function(a, g){ return a + g.ids.length; }, 0);
    box.innerHTML = '<div class="aten"><div class="aten-cab">Requiere atención <span>' + total + '</span></div>'
      + grupos.map(function(g){
        return '<button type="button" class="aten-fila' + (g.urgente ? ' urgente' : '') + '" onclick="Atencion.ver(\'' + g.k + '\')">'
          + '<span class="aten-ico">' + g.ico + '</span><span class="aten-t">' + _esc(g.texto) + '</span><b>' + g.ids.length + '</b><span class="aten-ir" aria-hidden="true">›</span></button>';
      }).join('') + '</div>';
  }

  function ver(k){
    if(!REGLAS.some(function(r){ return r.k === k; })) return;
    _activo = k;
    if(typeof global.goPage === 'function') global.goPage('envios');
    var s = global.document.getElementById('fSearch');
    if(s) s.value = '';
    if(typeof global.renderYa === 'function') global.renderYa(); else if(typeof global.render === 'function') global.render();
    try{ global.scrollTo({top: 0, behavior: 'smooth'}); }catch(e){}
  }

  function quitar(){
    _activo = null;
    if(typeof global.renderYa === 'function') global.renderYa(); else if(typeof global.render === 'function') global.render();
  }

  global.Atencion = {calcular: calcular, pintar: pintar, ver: ver, quitar: quitar, activo: activo, filtrar: filtrar, REGLAS: REGLAS};
})(window);
