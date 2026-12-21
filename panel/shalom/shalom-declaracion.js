(function(global){
  'use strict';

  function _el(id){ return global.document.getElementById(id); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _R(){ return global.RegistroShalom; }
  function _S(){ return global.S || {}; }

  function opciones(){
    var R = _R(); if(!R) return [];
    var extra = R.limpiarDeclaraciones(_S().shalomDeclaraciones);
    var out = R.DECLARACIONES.slice();
    extra.forEach(function(x){ if(out.indexOf(x) < 0) out.push(x); });
    return out;
  }

  function actual(){ var R = _R(); return R ? R.declaracionDe(_S()) : ''; }

  function _bonito(t){
    return String(t).toLowerCase().replace(/(^|[\s/(])([a-záéíóúñü])/g, function(m, a, b){ return a + b.toUpperCase(); });
  }

  function pintar(){
    var sel = _el('cfgDeclaracion'); if(!sel) return;
    var ya = actual();
    sel.innerHTML = '';
    opciones().forEach(function(t){
      var o = global.document.createElement('option');
      o.value = t; o.textContent = _bonito(t);
      if(t === ya) o.selected = true;
      sel.appendChild(o);
    });
    sel.value = ya;
  }

  function cambiar(){
    var sel = _el('cfgDeclaracion'); if(!sel) return;
    var nueva = sel.value, antes = actual();
    if(nueva === antes) return;
    sel.value = antes;
    if(opciones().indexOf(nueva) < 0) return;
    var hecho = function(){
      _S().shalomDeclaracion = nueva;
      if(typeof global.save === 'function') global.save('config');
      pintar();
      _toast('📝 Declaración jurada: ' + _bonito(nueva));
      if(typeof global._pintarRegistroShalom === 'function') global._pintarRegistroShalom();
    };
    if(typeof global.openPin === 'function') global.openPin(hecho, 'Clave para cambiar la configuración de Shalom');
    else hecho();
  }

  async function actualizar(){
    if(!global.Shalom || typeof global.Shalom.declaraciones !== 'function'){ _toast('Recarga la página'); return null; }
    var b = _el('btnDeclaraciones');
    if(b) b.disabled = true;
    var r = null;
    try{ r = await global.Shalom.declaraciones(); }catch(e){ r = {ok: false, motivo: 'SIN_RED'}; }
    if(b) b.disabled = false;
    if(!r || !r.ok || !Array.isArray(r.declaraciones)){
      _toast('⚠️ ' + (global.Shalom.textoMotivo ? global.Shalom.textoMotivo(r && r.motivo) : 'No se pudo actualizar'));
      return r;
    }
    var limpias = _R() ? _R().limpiarDeclaraciones(r.declaraciones) : [];
    _S().shalomDeclaraciones = limpias;
    if(typeof global.save === 'function') global.save('config');
    pintar();
    _toast('✅ Lista actualizada desde Shalom: ' + limpias.length + ' opciones');
    return r;
  }

  global.ShalomDeclaracion = {pintar: pintar, cambiar: cambiar, actualizar: actualizar, opciones: opciones, actual: actual};
})(window);
