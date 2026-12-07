(function(global){
  'use strict';

  var CLAVE = 'tt_tema';
  var OPCIONES = ['auto', 'oscuro', 'claro'];
  var FONDO = {oscuro: '#0a0c0d', claro: '#f6f7f8', clasico: '#0d1117'};
  var CLAVE_E = 'tt_estilo';
  var ESTILOS = ['clasico', 'total'];

  function leerEstilo(){
    try{
      var e = global.localStorage.getItem(CLAVE_E);
      return ESTILOS.indexOf(e) >= 0 ? e : 'clasico';
    }catch(x){ return 'clasico'; }
  }

  function leer(){
    try{
      var t = global.localStorage.getItem(CLAVE);
      return OPCIONES.indexOf(t) >= 0 ? t : 'auto';
    }catch(e){ return 'auto'; }
  }

  function efectivo(t){
    if(t === 'oscuro' || t === 'claro') return t;
    try{ return global.matchMedia && global.matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'oscuro'; }catch(e){ return 'oscuro'; }
  }

  function aplicar(t){
    var d = global.document.documentElement;
    if(t === 'oscuro' || t === 'claro') d.setAttribute('data-tema', t); else d.removeAttribute('data-tema');
    var modo = efectivo(t), estilo = leerEstilo();
    d.setAttribute('data-modo', modo);
    d.setAttribute('data-estilo', estilo);
    var m = global.document.querySelector('meta[name="theme-color"]');
    if(m) m.setAttribute('content', FONDO[estilo === 'clasico' && modo === 'oscuro' ? 'clasico' : modo]);
  }

  function marcar(){
    var t = leer();
    var bs = global.document.querySelectorAll('[data-tema-op]');
    for(var i = 0; i < bs.length; i++) bs[i].setAttribute('aria-pressed', String(bs[i].getAttribute('data-tema-op') === t));
    var e = leerEstilo(), es = global.document.querySelectorAll('[data-estilo-op]');
    for(var k = 0; k < es.length; k++) es[k].setAttribute('aria-pressed', String(es[k].getAttribute('data-estilo-op') === e));
  }

  function elegirEstilo(e){
    if(ESTILOS.indexOf(e) < 0) return leerEstilo();
    try{ global.localStorage.setItem(CLAVE_E, e); }catch(x){}
    aplicar(leer());
    marcar();
    try{ global.dispatchEvent(new global.Event('tt:estilo')); }catch(x){}
    return e;
  }

  function elegir(t){
    if(OPCIONES.indexOf(t) < 0) return leer();
    try{ global.localStorage.setItem(CLAVE, t); }catch(e){}
    aplicar(t);
    marcar();
    return t;
  }

  aplicar(leer());
  try{
    var mq = global.matchMedia && global.matchMedia('(prefers-color-scheme: light)');
    if(mq && mq.addEventListener) mq.addEventListener('change', function(){ if(leer() === 'auto') aplicar('auto'); });
  }catch(e){}

  if(global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', marcar); else marcar();

  global.Tema = {leer: leer, elegir: elegir, efectivo: efectivo, marcar: marcar, OPCIONES: OPCIONES,
    leerEstilo: leerEstilo, elegirEstilo: elegirEstilo, ESTILOS: ESTILOS};
})(window);
