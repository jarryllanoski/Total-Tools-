(function(global){
  var NATIVOS = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL|SUMMARY)$/;
  var pendientes = [];
  var programado = false;

  function _texto(el){ return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }

  function _nombreInterruptor(el){
    var fila = el.closest('.tgl-row, .cfl-item, .supp-item');
    if(!fila) return '';
    var n = fila.querySelector('.tgl-n, .cfl-name');
    return _texto(n).replace(/[🔒]/g, '').trim();
  }

  function _rol(el){
    if(el.classList.contains('tgl') || el.classList.contains('courier-toggle')) return 'switch';
    if(el.classList.contains('chk')) return 'checkbox';
    return 'button';
  }

  function preparar(el){
    if(!el || el.nodeType !== 1 || NATIVOS.test(el.tagName) || !el.hasAttribute('onclick')) return false;
    var rol = el.getAttribute('role') || _rol(el);
    if(!el.hasAttribute('role')) el.setAttribute('role', rol);
    if(!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
    if(rol === 'switch' || rol === 'checkbox'){
      el.setAttribute('aria-checked', el.classList.contains('on') ? 'true' : 'false');
      if(!el.hasAttribute('aria-label')){
        var n = rol === 'checkbox' ? 'Seleccionar pedido' : _nombreInterruptor(el);
        if(n) el.setAttribute('aria-label', n);
      }
    } else if(!el.hasAttribute('aria-label') && !_texto(el) && el.title){
      el.setAttribute('aria-label', el.title);
    }
    if(el.tagName === 'SPAN') el.classList.add('tt-toque');
    return true;
  }

  function barrer(raiz){
    var r = raiz || global.document.body;
    if(!r || r.nodeType !== 1) return 0;
    var n = preparar(r) ? 1 : 0;
    var l = r.querySelectorAll('[onclick]');
    for(var i = 0; i < l.length; i++) if(preparar(l[i])) n++;
    return n;
  }

  function _vaciar(){
    programado = false;
    var l = pendientes; pendientes = [];
    for(var i = 0; i < l.length; i++) barrer(l[i]);
  }

  function _anotar(nodo){
    if(!nodo || nodo.nodeType !== 1) return;
    pendientes.push(nodo);
    if(!programado){ programado = true; (global.requestAnimationFrame || setTimeout)(_vaciar); }
  }

  function tecla(e){
    if(e.key !== 'Enter' && e.key !== ' ') return false;
    var el = e.target;
    if(!el || NATIVOS.test(el.tagName) || !/^(button|switch|checkbox)$/.test(el.getAttribute && el.getAttribute('role') || '')) return false;
    if(e.preventDefault) e.preventDefault();
    el.click();
    return true;
  }

  function iniciar(){
    var d = global.document;
    barrer(d.body);
    if(global.MutationObserver){
      new global.MutationObserver(function(cambios){
        for(var i = 0; i < cambios.length; i++){
          var c = cambios[i];
          if(c.type === 'attributes'){
            var r = c.target.getAttribute('role');
            if(r === 'switch' || r === 'checkbox') c.target.setAttribute('aria-checked', c.target.classList.contains('on') ? 'true' : 'false');
          } else {
            for(var j = 0; j < c.addedNodes.length; j++) _anotar(c.addedNodes[j]);
          }
        }
      }).observe(d.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['class']});
    }
    d.addEventListener('keydown', tecla);
  }

  global.Accesible = {preparar: preparar, barrer: barrer, tecla: tecla};
  if(global.document && global.document.body) iniciar();
  else if(global.document) global.document.addEventListener('DOMContentLoaded', iniciar);
})(window);
