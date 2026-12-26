(function(global){
  'use strict';

  var MODOS = {
    normal: {t: 'Normal', i: '🟢', d: 'Todo funciona con los límites de siempre.'},
    ataque: {t: 'Bajo ataque', i: '🟡', d: 'Límites 4 veces más bajos y solo se aceptan pedidos que vienen de tu página (App Check).'},
    apagado: {t: 'Apagado', i: '🔴', d: 'Formulario, seguimiento, reseñas, reclamos, DNI y agencias responden «en mantenimiento». El panel sigue funcionando para que puedas volver a encender.'}
  };

  function _el(id){ return global.document.getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _quien(){ try{ return String(global.localStorage.getItem('tt_email') || '').split('@')[0].slice(0, 40); }catch(e){ return ''; } }
  function _fecha(t){ return t ? new Date(t).toLocaleString('es-PE', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) : '—'; }

  function normalizar(d){
    d = d && typeof d === 'object' ? d : {};
    return {modo: MODOS[d.modo] ? d.modo : 'normal', motivo: String(d.motivo || '').slice(0, 200), t: Number(d.t) || 0, u: String(d.u || '').slice(0, 40),
      alerta: d.alerta && d.alerta.t ? {t: Number(d.alerta.t), que: String(d.alerta.que || '').slice(0, 120)} : null,
      cuentasBorradas: Number(d.cuentasBorradas) || 0, ultimaLimpieza: Number(d.ultimaLimpieza) || 0};
  }

  function cambio(modo, motivo, quien, ahora){
    if(!MODOS[modo]) return null;
    return {modo: modo, motivo: String(motivo || '').slice(0, 200), t: ahora || Date.now(), u: String(quien || '').slice(0, 40)};
  }

  function html(e){
    var h = '<div class="seg-estado seg-' + e.modo + '">' + MODOS[e.modo].i + ' <b>' + MODOS[e.modo].t + '</b><br><small>' + _esc(MODOS[e.modo].d) + '</small>' +
      (e.t ? '<br><small>Desde ' + _fecha(e.t) + (e.u ? ' · ' + _esc(e.u) : '') + (e.motivo ? ' · ' + _esc(e.motivo) : '') + '</small>' : '') + '</div>';
    if(e.alerta) h += '<div class="seg-alerta">⚠️ ' + _esc(e.alerta.que) + ' · ' + _fecha(e.alerta.t) + '</div>';
    h += '<div class="seg-modos" role="group" aria-label="Modo de seguridad">' + Object.keys(MODOS).map(function(k){
      return '<button type="button" data-seg="' + k + '" aria-pressed="' + (e.modo === k) + '">' + MODOS[k].i + ' ' + MODOS[k].t + '</button>';
    }).join('') + '</div>';
    h += '<div class="seg-info">🔐 Cuentas de Firebase: solo tus 2 correos. Cuentas extrañas borradas: <b>' + e.cuentasBorradas + '</b> · última revisión ' + _fecha(e.ultimaLimpieza) + '</div>';
    return h;
  }

  var ESTILOS = '.seg-estado{border:1px solid var(--borde-fuerte);border-radius:12px;padding:10px 12px;margin-bottom:8px;font-size:13px}.seg-estado small{color:var(--text2);font-size:11px}.seg-estado.seg-ataque{border-color:var(--amber)}.seg-estado.seg-apagado{border-color:var(--peligro)}.seg-alerta{border:1px solid var(--amber);border-radius:10px;padding:8px 10px;font-size:12px;margin-bottom:8px}.seg-modos{display:flex;gap:6px;flex-wrap:wrap}.seg-modos button{flex:1;min-width:110px;min-height:40px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:13px;font-weight:700;cursor:pointer}.seg-modos button[aria-pressed="true"]{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.seg-info{font-size:11px;color:var(--text2);margin-top:8px}';

  var _estado = normalizar(null);

  async function leer(){
    var d = global._fbSeguridadLeer ? await global._fbSeguridadLeer() : null;
    _estado = normalizar(d);
    return _estado;
  }

  function pintar(){
    var box = _el('segCaja'); if(!box) return;
    if(!_el('segEstilos')){ var st = global.document.createElement('style'); st.id = 'segEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st); }
    box.innerHTML = html(_estado);
    Array.prototype.forEach.call(box.querySelectorAll('[data-seg]'), function(b){ b.onclick = function(){ elegir(b.getAttribute('data-seg')); }; });
  }

  async function guardar(modo, motivo){
    var c = cambio(modo, motivo, _quien());
    if(!c || !global._fbSeguridadGuardar) return false;
    await global._fbSeguridadGuardar(c);
    Object.assign(_estado, c);
    if(global.Avisos && global.Avisos.anotar) global.Avisos.anotar({k: 'seguridad', i: MODOS[modo].i, t: 'Seguridad: ' + MODOS[modo].t + (motivo ? ' (' + motivo + ')' : '')}, {silencio: true});
    pintar();
    _toast(MODOS[modo].i + ' Seguridad en modo ' + MODOS[modo].t + ' (tarda hasta 20 segundos en aplicarse)');
    return true;
  }

  function elegir(modo){
    if(!MODOS[modo] || modo === _estado.modo) return;
    var motivo = modo === 'normal' ? '' : (modo === 'apagado' ? 'apagado a mano' : 'modo bajo ataque');
    if(modo === 'apagado' && typeof global.confirmar === 'function'){
      global.confirmar({texto: '¿Apagar todo lo público? Los clientes verán «en mantenimiento» en el formulario y el seguimiento hasta que vuelvas a Normal.', textoSi: '🔴 Sí, apagar',
        siFalla: '⚠️ No se pudo guardar. Revisa tu conexión', alConfirmar: function(){ return guardar(modo, motivo); }});
      return;
    }
    guardar(modo, motivo).catch(function(){ _toast('⚠️ No se pudo guardar. Revisa tu conexión'); });
  }

  async function abrir(){
    var box = _el('segCaja'); if(!box) return;
    box.innerHTML = '<div class="seg-info">⏳ Leyendo…</div>';
    try{ await leer(); }catch(e){ box.innerHTML = '<div class="seg-info">⚠️ No se pudo leer el estado. Revisa tu conexión.</div>'; return; }
    pintar();
  }

  global.Seguridad = {MODOS: MODOS, normalizar: normalizar, cambio: cambio, html: html, abrir: abrir, elegir: elegir, guardar: guardar, leer: leer};
})(window);
