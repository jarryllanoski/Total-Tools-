(function(global){
  'use strict';

  var CLAVE_MS = 600000;
  var DESHACER_MS = 6000;
  var BLOQUEO_MS = 700;
  var VERBO = {
    'EN PROCESO': 'Pasar a en proceso',
    'POR ALISTAR': 'Mandar a alistar',
    'ALISTADO': 'Marcar alistado',
    'ENVIADO': 'Marcar enviado',
    'LLEGÓ A DESTINO': 'Llegó a destino',
    'PENDIENTE DE PAGO': 'Pendiente de pago',
    'FINALIZADO': 'Finalizar'
  };
  var _claveHasta = 0;
  var _ocupado = {};
  var _deshacer = null;

  function _orden(){ return global.FIXED_LABELS || (typeof FIXED_LABELS !== 'undefined' ? FIXED_LABELS : []); }
  function _pedido(id){ return ((global.S && global.S.shipments) || []).find(function(x){ return x && x.id === id; }) || null; }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }

  function siguiente(status){
    var L = _orden();
    var i = L.indexOf(String(status == null ? '' : status).trim());
    return i >= 0 && i < L.length - 1 ? L[i + 1] : '';
  }

  function avisos(s, destino){
    var p = s || {};
    var out = [];
    var conGuia = !!(p.shalomGuia || p.trackingOrderNumber || p.docGuia);
    if(destino === 'ENVIADO' && /SHALOM/i.test(String(p.courier || '')) && !conGuia) out.push('Falta la guía de Shalom');
    if(destino === 'FINALIZADO' && global.MontoPedido){
      var e = global.MontoPedido.de(p);
      if(e && e.tipo === 'debe') out.push('Tiene saldo pendiente de ' + e.texto);
    }
    return out;
  }

  function boton(s){
    var dest = siguiente(s && s.status);
    if(!dest) return '';
    var ico = typeof global.stIcon === 'function' ? global.stIcon(dest) : '';
    return '<button type="button" class="btn-sig" onclick="event.stopPropagation();SiguientePaso.avanzar(\'' + _esc(s.id) + '\')" title="Pasar a ' + _esc(dest) + '">'
      + ico + ' ' + _esc(VERBO[dest] || dest) + ' →</button>';
  }

  function conClave(cb){
    if(Date.now() < _claveHasta){ cb(); return; }
    if(typeof global.openPin !== 'function'){ cb(); return; }
    global.openPin(function(){ _claveHasta = Date.now() + CLAVE_MS; cb(); });
  }

  function _bloquear(id){
    if(_ocupado[id]) return false;
    _ocupado[id] = true;
    setTimeout(function(){ delete _ocupado[id]; }, BLOQUEO_MS);
    return true;
  }

  function _vibrar(){ try{ if(global.navigator && global.navigator.vibrate) global.navigator.vibrate(12); }catch(e){} }

  function _barra(){
    var d = global.document;
    var el = d.getElementById('deshacerEl');
    if(!el){
      el = d.createElement('div');
      el.id = 'deshacerEl';
      el.className = 'deshacer';
      el.setAttribute('role', 'status');
      el.innerHTML = '<span class="deshacer-t"></span><button type="button" class="deshacer-b">Deshacer</button><i class="deshacer-p"></i>';
      d.body.appendChild(el);
      el.querySelector('.deshacer-b').onclick = function(){ deshacer(); };
    }
    return el;
  }

  function ofrecerDeshacer(texto, revertir){
    cerrarDeshacer();
    var el = _barra();
    el.querySelector('.deshacer-t').textContent = texto;
    var p = el.querySelector('.deshacer-p');
    p.style.animation = 'none';
    void p.offsetWidth;
    p.style.animation = '';
    el.classList.add('on');
    _deshacer = {revertir: revertir, t: setTimeout(cerrarDeshacer, DESHACER_MS)};
  }

  function cerrarDeshacer(){
    if(_deshacer){ clearTimeout(_deshacer.t); _deshacer = null; }
    var el = global.document.getElementById('deshacerEl');
    if(el) el.classList.remove('on');
  }

  function deshacer(){
    var d = _deshacer;
    cerrarDeshacer();
    if(d && typeof d.revertir === 'function'){ d.revertir(); _vibrar(); return true; }
    return false;
  }

  function aplicar(id, dest){
    var s = _pedido(id);
    if(!s || siguiente(s.status) !== dest) return false;
    var antes = s.status;
    s.status = dest;
    global.save(s.id);
    if(typeof global.render === 'function') global.render();
    if(global.Cotizacion && global.Cotizacion.onEstado) global.Cotizacion.onEstado(s.id, dest);
    _vibrar();
    var extra = typeof global._avisoSaleDeActivos === 'function' ? global._avisoSaleDeActivos(dest) : '';
    ofrecerDeshacer(String(s.name || 'Pedido') + ' → ' + dest + extra, function(){
      var x = _pedido(id);
      if(!x || x.status !== dest) return;
      x.status = antes;
      global.save(x.id);
      if(typeof global.render === 'function') global.render();
      if(typeof global.toast === 'function') global.toast('Volvió a ' + antes);
    });
    return true;
  }

  function avanzar(id){
    var s = _pedido(id);
    if(!s || !_bloquear(id)) return;
    var dest = siguiente(s.status);
    if(!dest) return;
    var hacer = function(){ conClave(function(){ aplicar(id, dest); }); };
    var av = avisos(s, dest);
    if(av.length && typeof global.confirmar === 'function'){
      global.confirmar({
        texto: av.join('. ') + '. ¿Pasar a ' + dest + ' igual?',
        textoSi: 'Avanzar igual',
        colorSi: 'var(--accion)',
        alConfirmar: async function(){ hacer(); }
      });
      return;
    }
    hacer();
  }

  async function aPapelera(id){
    var s = _pedido(id);
    if(!s || !_bloquear('del:' + id)) return false;
    var item = {shipment: s, deletedAt: Date.now()};
    try{
      if(global._fbWriteTrashItem) await global._fbWriteTrashItem(id, item);
    }catch(e){
      if(typeof global.toast === 'function') global.toast('No se pudo mover a la papelera. El pedido no se borró.');
      return false;
    }
    global.S.trash.push(item);
    global.S.shipments = global.S.shipments.filter(function(x){ return x.id !== id; });
    if(global._fbDeleteShipment) global._fbDeleteShipment(id);
    global.save('config');
    if(typeof global.render === 'function') global.render();
    _vibrar();
    ofrecerDeshacer(String(s.name || 'Pedido') + ' se movió a la papelera', function(){
      var i = global.S.trash.indexOf(item);
      if(i < 0 || _pedido(id)) return;
      global.S.trash.splice(i, 1);
      global.S.shipments.push(s);
      global.save(s.id);
      global.save('config');
      if(global._fbDeleteTrashItem) global._fbDeleteTrashItem(id).catch(function(){});
      if(typeof global.render === 'function') global.render();
      if(typeof global.toast === 'function') global.toast('Recuperado');
    });
    return true;
  }

  var _gesto = null;
  var ABRE = 60;

  function _cerrarBandejas(salvo){
    var l = global.document.querySelectorAll('.card.desliza');
    for(var i = 0; i < l.length; i++) if(l[i] !== salvo) l[i].classList.remove('desliza');
  }

  function _bandeja(card){
    var b = card.querySelector('.card-bandeja');
    if(b) return b;
    var id = card.getAttribute('data-id');
    b = global.document.createElement('div');
    b.className = 'card-bandeja';
    b.innerHTML = '<button type="button" data-a="wa">💬<span>WhatsApp</span></button>'
      + '<button type="button" data-a="imprimir">🖨️<span>Imprimir</span></button>'
      + '<button type="button" data-a="editar">✏️<span>Editar</span></button>';
    b.onclick = function(e){
      var t = e.target.closest('button');
      if(!t) return;
      e.stopPropagation();
      card.classList.remove('desliza');
      var a = t.getAttribute('data-a');
      if(a === 'wa' && global.openWA) global.openWA(id);
      if(a === 'imprimir' && global.PrintModule) global.PrintModule.openOne(id);
      if(a === 'editar' && global.openForm) global.openForm(id);
    };
    card.appendChild(b);
    return b;
  }

  function gestos(area){
    if(!area || area._gestos) return;
    area._gestos = true;
    area.addEventListener('touchstart', function(e){
      var card = e.target.closest('.card[data-id]');
      if(!card || e.target.closest('input,textarea,select,.card-docs,.chips-wrap')) { _gesto = null; return; }
      var t = e.touches[0];
      _gesto = {card: card, x: t.clientX, y: t.clientY, lado: null};
    }, {passive: true});
    area.addEventListener('touchmove', function(e){
      if(!_gesto) return;
      var t = e.touches[0];
      var dx = t.clientX - _gesto.x, dy = t.clientY - _gesto.y;
      if(_gesto.lado === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) _gesto.lado = Math.abs(dx) > Math.abs(dy) * 1.5 ? 'x' : 'y';
      if(_gesto.lado === 'x') _gesto.dx = dx;
    }, {passive: true});
    area.addEventListener('touchend', function(){
      var g = _gesto;
      _gesto = null;
      if(!g || g.lado !== 'x') return;
      if(g.dx <= -ABRE){ _bandeja(g.card); _cerrarBandejas(g.card); g.card.classList.add('desliza'); }
      else if(g.dx >= ABRE) g.card.classList.remove('desliza');
    }, {passive: true});
    global.document.addEventListener('click', function(e){ if(!e.target.closest('.card-bandeja')) _cerrarBandejas(null); });
  }

  global.SiguientePaso = {siguiente: siguiente, avisos: avisos, boton: boton, avanzar: avanzar, aplicar: aplicar, aPapelera: aPapelera,
    conClave: conClave, ofrecerDeshacer: ofrecerDeshacer, deshacer: deshacer, gestos: gestos, VERBO: VERBO, CLAVE_MS: CLAVE_MS, DESHACER_MS: DESHACER_MS};

  function init(){
    var a = global.document.getElementById('cardsArea');
    if(a) gestos(a); else setTimeout(init, 400);
  }
  if(global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', init); else init();
})(window);
