(function(global){
  'use strict';

  var _actual = 0;
  var _espera = null;

  function _el(id){ return global.document.getElementById(id); }

  function _pintarPuntos(i){
    var p = _el('dashPuntos'); if(!p) return;
    Array.prototype.forEach.call(p.querySelectorAll('.dash-punto'), function(b){
      var on = Number(b.getAttribute('data-hoja')) === i;
      b.classList.toggle('on', on);
      b.setAttribute('aria-current', on ? 'true' : 'false');
    });
  }

  function hojaDe(scrollLeft, ancho){
    if(!(ancho > 0)) return 0;
    return Math.max(0, Math.min(1, Math.round(scrollLeft / ancho)));
  }

  function ir(i, suave){
    var pista = _el('dashPista'); if(!pista) return;
    var n = i === 1 ? 1 : 0;
    _actual = n;
    _pintarPuntos(n);
    var izq = n * pista.clientWidth;
    try{ pista.scrollTo({left: izq, behavior: suave === false ? 'auto' : 'smooth'}); }
    catch(e){ pista.scrollLeft = izq; }
  }

  function actualizar(total, urgente, activo){
    var n = _el('dashAtencionN');
    if(n) n.textContent = total > 0 ? String(total) : '';
    var p = _el('dashPuntos');
    var b = p && p.querySelector('.dash-punto[data-hoja="1"]');
    if(b) b.classList.toggle('urgente', !!urgente);
    if(activo && _actual !== 1) ir(1, false);
  }

  function _alDeslizar(){
    clearTimeout(_espera);
    _espera = setTimeout(function(){
      var pista = _el('dashPista'); if(!pista) return;
      _actual = hojaDe(pista.scrollLeft, pista.clientWidth);
      _pintarPuntos(_actual);
    }, 90);
  }

  function _teclas(e){
    if(e.key === 'ArrowRight'){ ir(1); e.preventDefault(); }
    else if(e.key === 'ArrowLeft'){ ir(0); e.preventDefault(); }
  }

  function iniciar(){
    var pista = _el('dashPista'); if(!pista) return;
    pista.addEventListener('scroll', _alDeslizar, {passive: true});
    pista.addEventListener('keydown', _teclas);
    global.addEventListener('resize', function(){ ir(_actual, false); });
    _medirBarra();
  }

  function _medirBarra(){
    var t = global.document.querySelector('#page-envios .toolbar');
    if(!t) return;
    var poner = function(){ global.document.documentElement.style.setProperty('--tb-h', t.getBoundingClientRect().height + 'px'); };
    poner();
    if(typeof global.ResizeObserver === 'function'){
      try{ new global.ResizeObserver(poner).observe(t); }catch(e){}
    }
  }

  global.Dash = {ir: ir, actualizar: actualizar, hojaDe: hojaDe, actual: function(){ return _actual; }};

  if(global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})(window);
