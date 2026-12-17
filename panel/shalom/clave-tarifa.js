(function(global){
  'use strict';

  var _editando = false;
  var _ocupado = false;

  function _el(id){ return global.document.getElementById(id); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _motivo(r){
    if(r && r.detalle && (r.motivo === 'SIN_DATO' || r.motivo === 'ERROR_SHALOM' || r.motivo === 'NO_ENCONTRADO')) return String(r.detalle).slice(0, 160);
    if(global.Shalom && typeof global.Shalom.textoMotivo === 'function') return global.Shalom.textoMotivo(r && r.motivo);
    return 'No se pudo completar.';
  }
  function _idActual(){ return (typeof _editId !== 'undefined' && _editId) ? _editId : null; }
  function _pedido(id){ return ((global.S && global.S.shipments) || []).find(function(x){ return x.id === id; }) || null; }

  function guiaDe(p){ return String((p && (p.trackingOrderNumber || p.shalomGuia)) || '').trim(); }

  function puedeCambiar(p){
    if(!p || !/SHALOM/i.test(String(p.courier || ''))) return false;
    if(!/^(?:[0-9]{8}|1[0-9]{8})$/.test(guiaDe(p))) return false;
    if(String(p.status || '').toUpperCase() === 'FINALIZADO') return false;
    return !/ENTREGADO/i.test(String(p.trackingStatus || ''));
  }

  function _boton(){
    var b = _el('btnCambiarClave');
    if(b) return b;
    var regen = _el('btnRegenClave');
    if(!regen) return null;
    b = global.document.createElement('button');
    b.type = 'button';
    b.id = 'btnCambiarClave';
    b.className = 'btn-clave';
    b.onclick = function(){ alPulsar(); };
    regen.parentNode.appendChild(b);
    var x = global.document.createElement('button');
    x.type = 'button';
    x.id = 'btnCancelarClave';
    x.className = 'btn-clave btn-clave-x';
    x.textContent = '✕';
    x.setAttribute('aria-label', 'Cancelar cambio de clave');
    x.title = 'Cancelar cambio de clave';
    x.onclick = function(){ cancelar(); };
    regen.parentNode.appendChild(x);
    return b;
  }

  function _pintarBoton(){
    var b = _boton(); if(!b) return;
    var x = _el('btnCancelarClave');
    var p = _pedido(_idActual());
    var ver = puedeCambiar(p);
    b.style.display = ver ? '' : 'none';
    if(x) x.style.display = ver && _editando ? '' : 'none';
    b.textContent = _editando ? '✓ Confirmar' : '🔄 Cambiar';
    b.title = _editando ? 'Cambia la clave en Shalom (pide tu PIN)' : 'Cambiar la clave de recojo en Shalom';
    b.setAttribute('aria-label', b.title);
  }

  function pintar(){
    if(!_el('fShalomClave')) return;
    var p = _pedido(_idActual());
    if(!puedeCambiar(p)) _editando = false;
    _pintarBoton();
  }

  function cancelar(){
    var cl = _el('fShalomClave');
    var p = _pedido(_idActual());
    _editando = false;
    if(cl){
      cl.value = (p && p.shalomClave) || '';
      cl.readOnly = true; cl.style.opacity = '.65';
    }
    _pintarBoton();
  }

  function alPulsar(){
    if(_ocupado) return;
    var cl = _el('fShalomClave');
    var id = _idActual();
    var p = _pedido(id);
    if(!cl || !puedeCambiar(p)) return;
    if(!_editando){
      _editando = true;
      cl.readOnly = false; cl.style.opacity = '';
      cl.value = '';
      cl.placeholder = 'Nueva clave';
      cl.focus();
      _pintarBoton();
      return;
    }
    var nueva = String(cl.value || '').replace(/\D/g, '');
    if(nueva.length !== 4){ _toast('⚠️ La clave nueva son 4 dígitos'); cl.focus(); return; }
    if(nueva === String(p.shalomClave || '')){ _toast('Esa ya es la clave de este envío'); return; }
    var msg = '¿Cambiar en Shalom la clave de recojo de la guía ' + guiaDe(p) + '?\n\n' +
      'Ahora: ' + (p.shalomClave || '—') + '\nNueva: ' + nueva + '\n\n' +
      'Con la clave anterior ya no se podrá recoger. Avísale al cliente la nueva.';
    if(typeof global.confirm === 'function' && !global.confirm(msg)) return;
    if(typeof global.openPin !== 'function'){ _toast('Recarga la página'); return; }
    global.openPin(function(){
      var pin = typeof _pinEntry === 'string' ? _pinEntry : '';
      enviar(id, nueva, pin);
    }, 'Ingresa tu PIN para cambiar la clave en Shalom');
  }

  async function enviar(id, nueva, pin){
    if(!global.Shalom || typeof global.Shalom.cambiarClave !== 'function'){ _toast('Recarga la página'); return null; }
    _ocupado = true;
    var b = _el('btnCambiarClave');
    if(b){ b.disabled = true; b.textContent = '⏳ Cambiando…'; }
    var r = null;
    try{ r = await global.Shalom.cambiarClave(id, nueva, pin); }
    catch(e){ r = {ok: false, motivo: 'SIN_RED'}; }
    _ocupado = false;
    if(b) b.disabled = false;
    if(r && r.ok && r.campos){
      var p = _pedido(id);
      if(p){
        p.shalomClave = r.campos.shalomClave;
        p.privateNote = r.campos.privateNote;
        p.shalomClaveCambios = r.campos.shalomClaveCambios;
      }
      _editando = false;
      var cl = _el('fShalomClave');
      if(cl){ cl.value = r.campos.shalomClave; cl.readOnly = true; cl.style.opacity = '.65'; }
      _pintarBoton();
      if(typeof global.render === 'function') global.render();
      _toast('🔑 Clave cambiada en Shalom: ' + r.campos.shalomClave + '. Avísale al cliente.');
    } else {
      _pintarBoton();
      _toast('⚠️ ' + _motivo(r));
    }
    return r;
  }

  function _caja(t){
    var c = String(t || '').toUpperCase();
    return c === 'XXS' ? 'XS' : c;
  }

  function tarifasHtml(tarifas, caja){
    var elegida = _caja(caja);
    var re = elegida ? new RegExp('(^|[^A-Z])' + elegida + '([^A-Z]|$)') : null;
    var filas = (Array.isArray(tarifas) ? tarifas : []).map(function(t){
      var precio = Number(t && t.precio);
      if(!(precio > 0)) return '';
      var tipo = String((t && t.tipo) || '');
      var marca = re && re.test(tipo.toUpperCase());
      return '<li' + (marca ? ' class="tarifa-tuya"' : '') + '><span>' + _esc(tipo) + '</span><b>S/ ' + precio.toFixed(2) + '</b></li>';
    }).join('');
    return filas ? '<ul class="tarifas">' + filas + '</ul>' : '';
  }

  async function cotizar(){
    var out = _el('cotizaShalom');
    var ag = typeof _agElegida !== 'undefined' ? _agElegida : null;
    var destino = ag && parseInt(ag.agenciaId, 10);
    if(!(destino > 0)){ _toast('⚠️ Elige primero la agencia de destino'); return null; }
    if(!global.Shalom || typeof global.Shalom.cotizar !== 'function'){ _toast('Recarga la página'); return null; }
    var b = _el('btnCotizarShalom');
    var txt = b ? b.innerHTML : '';
    if(b){ b.disabled = true; b.textContent = '⏳ Cotizando…'; }
    var r = null;
    try{ r = await global.Shalom.cotizar(destino); }
    catch(e){ r = {ok: false, motivo: 'SIN_RED'}; }
    if(b){ b.disabled = false; b.innerHTML = txt; }
    if(!out) return r;
    var caja = (_el('fPkgCaja') || {}).value || '';
    var html = r && r.ok ? tarifasHtml(r.tarifas, caja) : '';
    if(html){
      out.innerHTML = '<div class="tarifas-cab">Tarifas a ' + _esc((ag && ag.agenciaNombre) || 'esta agencia') + '</div>' + html +
        '<div class="tarifas-nota">Referencial, según Shalom. No registra nada.</div>';
    } else {
      out.innerHTML = '<div class="tarifas-nota">' + _esc(r && r.ok ? 'Shalom no devolvió tarifas para esta ruta.' : _motivo(r)) + '</div>';
    }
    return r;
  }

  function _botonCotizar(){
    if(_el('btnCotizarShalom')) return;
    var cajas = _el('pkgCajas');
    if(!cajas) return;
    var b = global.document.createElement('button');
    b.type = 'button';
    b.id = 'btnCotizarShalom';
    b.className = 'btn-rotulo';
    b.textContent = '💰 Cotizar tarifa a esta agencia';
    b.title = 'Consulta en Shalom cuánto cuesta enviar a la agencia de destino';
    b.onclick = function(){ cotizar(); };
    var out = global.document.createElement('div');
    out.id = 'cotizaShalom';
    out.setAttribute('aria-live', 'polite');
    cajas.parentNode.insertBefore(out, cajas.nextSibling);
    cajas.parentNode.insertBefore(b, out);
  }

  function alAbrir(){
    _editando = false;
    _botonCotizar();
    var out = _el('cotizaShalom');
    if(out) out.innerHTML = '';
    pintar();
  }

  function _engancharForm(){
    if(typeof global.openForm !== 'function' || global.openForm._claveTarifa) return typeof global.openForm === 'function';
    var orig = global.openForm;
    global.openForm = function(){
      var r = orig.apply(this, arguments);
      setTimeout(alAbrir, 40);
      return r;
    };
    global.openForm._claveTarifa = true;
    return true;
  }

  function iniciar(){
    var n = 0;
    (function intentar(){
      if(!_engancharForm() && n++ < 30) setTimeout(intentar, 200);
    })();
  }

  global.ClaveTarifa = {pintar: pintar, puedeCambiar: puedeCambiar, alPulsar: alPulsar, cancelar: cancelar, enviar: enviar,
    cotizar: cotizar, tarifasHtml: tarifasHtml, alAbrir: alAbrir, estado: function(){ return {editando: _editando, ocupado: _ocupado}; }};

  if(global.document && global.document.readyState !== 'complete' && global.document.addEventListener){
    global.document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})(window);
