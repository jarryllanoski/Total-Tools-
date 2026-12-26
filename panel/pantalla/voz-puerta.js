(function(){
  'use strict';
  var cargando = null;
  function cargar(){
    if(window.Voz && window.Voz.tap) return Promise.resolve(window.Voz);
    if(!cargando) cargando = window.Shalom.modulo('voz').then(function(){ return window.Voz; }, function(e){ cargando = null; throw e; });
    return cargando;
  }
  function tocar(){
    cargar().then(function(V){ V.tap(); }, function(){ if(typeof window.toast === 'function') window.toast('⚠️ Revisa tu conexión'); });
  }
  function montar(){
    if(document.getElementById('voiceBtn')) return;
    var dot = document.getElementById('fbDot');
    var ref = dot && dot.closest ? (dot.closest('.hdr-nube') || dot) : dot;
    if(!ref || !ref.parentNode) return;
    var b = document.createElement('button');
    b.id = 'voiceBtn';
    b.type = 'button';
    b.title = 'Jarvy — asistente de voz';
    b.setAttribute('aria-label', 'Jarvy — asistente de voz');
    b.textContent = '🎤';
    b.addEventListener('click', tocar);
    ref.parentNode.insertBefore(b, ref);
  }
  if(document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', montar);
  else montar();
  window.VozPuerta = {tocar: tocar, cargar: cargar};
})();
