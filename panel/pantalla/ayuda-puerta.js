(function(){
  'use strict';
  if(window.Ayuda) return;
  var VERSION = 38;
  var cola = [];
  var cargando = null;
  window._ayudaCola = cola;
  function cargar(){
    if(cargando) return cargando;
    cargando = new Promise(function(ok, mal){
      var s = document.createElement('script');
      s.src = 'panel/pantalla/ayuda.js?v=' + VERSION;
      s.onload = function(){ ok(window.Ayuda); };
      s.onerror = function(){ cargando = null; mal(new Error('ayuda')); };
      document.head.appendChild(s);
    });
    return cargando;
  }
  var puerta = {
    register: function(clave, seccion){ cola.push([clave, seccion]); },
    abrir: function(clave){
      return cargar().then(function(A){ if(A && A !== puerta) A.abrir(clave); },
        function(){ if(typeof window.toast === 'function') window.toast('⚠️ No se pudo abrir la ayuda: revisa tu conexión'); });
    },
    cargar: cargar
  };
  window.Ayuda = puerta;

  function tobyFlota(){
    var sc = document.createElement('script');
    sc.src = 'panel/pantalla/toby-flota.js?v=1';
    document.head.appendChild(sc);
  }
  if(typeof setTimeout === 'function' && typeof document !== 'undefined' && document.addEventListener){
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function(){ setTimeout(tobyFlota, 1500); }); else setTimeout(tobyFlota, 1500);
  }
})();
