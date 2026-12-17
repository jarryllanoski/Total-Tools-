(function(global){
  'use strict';

  var MODOS = {
    docs: {seccion: 'docsSeccion', cuerpo: 'docsBody', flecha: 'docsArrow', titulo: '📎 Documentos del envío'},
    shalom: {seccion: 'shalomGuiaBlock', cuerpo: 'pkgBody', flecha: 'pkgArrow', titulo: '🚌 Shalom'}
  };
  var _modo = '';

  function _d(){ return global.document; }
  function _el(id){ return _d().getElementById(id); }
  function _hoja(){ var o = _el('formOverlay'); return o ? o.querySelector('.sheet') : null; }

  function quitar(){
    var h = _hoja();
    if(h) h.classList.remove('foco');
    Object.keys(MODOS).forEach(function(k){
      var s = _el(MODOS[k].seccion);
      if(s) s.classList.remove('foco-ok');
    });
    _modo = '';
  }

  function aplicar(modo, nombre){
    var m = MODOS[modo], h = _hoja();
    if(!m || !h) return false;
    var s = _el(m.seccion);
    if(!s) return false;
    s.classList.add('foco-ok');
    h.classList.add('foco');
    var c = _el(m.cuerpo), f = _el(m.flecha);
    if(c) c.classList.add('open');
    if(f) f.classList.add('open');
    var t = _el('formTitle');
    if(t) t.textContent = m.titulo + (nombre ? ' · ' + nombre : '');
    _modo = modo;
    try{ h.scrollTop = 0; }catch(e){}
    return true;
  }

  function abrir(id, modo){
    if(!MODOS[modo] || typeof global.openForm !== 'function') return false;
    var lista = (global.S && global.S.shipments) || [];
    var s = lista.find(function(x){ return x.id === id; });
    if(!s){ if(typeof global.toast === 'function') global.toast('⚠️ Pedido no encontrado'); return false; }
    if(modo === 'shalom' && !/SHALOM/i.test(String(s.courier || ''))) return false;
    global.openForm(id);
    var nombre = String(s.name || '').slice(0, 40);
    return aplicar(modo, nombre);
  }

  global.PedidoFoco = {abrir: abrir, quitar: quitar, aplicar: aplicar, modo: function(){ return _modo; }, MODOS: MODOS};
})(window);
