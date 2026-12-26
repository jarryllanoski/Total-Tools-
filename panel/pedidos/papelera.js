(function(global){
  'use strict';
(function(){ if(typeof document==='undefined'||!document.head||document.getElementById('papEstilos')) return; var st=document.createElement('style'); st.id='papEstilos'; st.textContent=".pap-resumen{text-align:left}.pap-lista{list-style:none;margin:8px 0;padding:0;max-height:40vh;overflow:auto}.pap-lista li{display:grid;gap:2px;padding:7px 0;border-bottom:1px solid var(--borde)}.pap-lista li span{font-weight:700;color:var(--texto)}.pap-lista li small{color:var(--amber);font-size:11px}"; document.head.appendChild(st); })();


  var DIAS = 30;
  var MS = DIAS * 24 * 3600 * 1000;
  var _cache = [];
  var _ocupado = false;

  function _S(){ return global.S || {shipments: [], trash: []}; }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _el(id){ return global.document.getElementById(id); }

  function idDe(item){ return String((item && item.shipment && item.shipment.id) || (item && item._id) || ''); }

  function vigentes(lista, ahora){
    var mejor = {};
    (Array.isArray(lista) ? lista : []).forEach(function(x){
      if(!x || !x.shipment || typeof x.deletedAt !== 'number' || ahora - x.deletedAt >= MS) return;
      var id = idDe(x);
      if(!id) return;
      if(!mejor[id] || x.deletedAt > mejor[id].deletedAt) mejor[id] = x;
    });
    return Object.keys(mejor).map(function(k){ return mejor[k]; }).sort(function(a, b){ return b.deletedAt - a.deletedAt; });
  }

  function vencidos(lista, ahora){
    return (Array.isArray(lista) ? lista : []).filter(function(x){ return x && typeof x.deletedAt === 'number' && ahora - x.deletedAt >= MS; }).map(idDe).filter(Boolean);
  }

  function avisosDe(s){
    var out = [];
    if(s.shalomGuia || s.trackingOrderNumber) out.push('tiene guía de Shalom ' + (s.trackingOrderNumber || s.shalomGuia));
    var deuda = parseFloat(s.cost) || 0;
    if(deuda > 0 && s.status !== 'FINALIZADO') out.push('debe S/ ' + deuda.toFixed(2));
    if(s.status && s.status !== 'FINALIZADO' && s.status !== 'NUEVO PEDIDO') out.push('está en ' + s.status);
    return out;
  }

  function resumenHtml(lista){
    return '<div class="pap-resumen"><b>¿Mover ' + lista.length + (lista.length === 1 ? ' pedido' : ' pedidos') + ' a la papelera?</b>' +
      '<ul class="pap-lista">' + lista.map(function(s){
        var av = avisosDe(s);
        return '<li><span>' + _esc(s.name || 'Pedido') + '</span>' + (av.length ? '<small>⚠️ ' + _esc(av.join(' · ')) + '</small>' : '') + '</li>';
      }).join('') + '</ul><small>Puedes recuperarlos durante ' + DIAS + ' días.</small></div>';
  }

  async function mover(ids){
    var S = _S();
    var lista = ids.map(function(id){ return S.shipments.find(function(x){ return x.id === id; }); }).filter(Boolean);
    var hechos = [];
    for(var i = 0; i < lista.length; i++){
      var s = lista[i];
      var item = {shipment: s, deletedAt: Date.now()};
      try{
        if(global._fbWriteTrashItem) await global._fbWriteTrashItem(s.id, item);
      }catch(e){
        _toast('⚠️ No se pudo mover «' + (s.name || 'Pedido') + '»: el pedido no se borró');
        break;
      }
      S.shipments = S.shipments.filter(function(x){ return x.id !== s.id; });
      if(global._fbDeleteShipment) global._fbDeleteShipment(s.id);
      _cache = vigentes([item].concat(_cache), Date.now());
      hechos.push(item);
    }
    if(!hechos.length) return hechos;
    if(global.Seleccion && global.Seleccion.quitar) global.Seleccion.quitar(hechos.map(idDe));
    if(typeof global.render === 'function') global.render();
    var texto = hechos.length === 1 ? String(hechos[0].shipment.name || 'Pedido') + ' se movió a la papelera' : hechos.length + ' pedidos se movieron a la papelera';
    if(global.Avisos) global.Avisos.anotar({k: 'borrar', i: '🗑️', t: texto}, {silencio: true});
    if(global.SiguientePaso && global.SiguientePaso.ofrecerDeshacer){
      global.SiguientePaso.ofrecerDeshacer(texto, function(){ deshacer(hechos); });
    } else {
      _toast('🗑️ ' + texto);
    }
    return hechos;
  }

  function deshacer(hechos){
    var S = _S(), n = 0;
    hechos.forEach(function(item){
      var s = item.shipment;
      if(S.shipments.some(function(x){ return x.id === s.id; })) return;
      S.shipments.push(s);
      if(typeof global.save === 'function') global.save(s.id);
      if(global._fbDeleteTrashItem) global._fbDeleteTrashItem(s.id).catch(function(){});
      _cache = _cache.filter(function(x){ return idDe(x) !== s.id; });
      n++;
    });
    if(typeof global.render === 'function') global.render();
    if(n) _toast(n === 1 ? 'Recuperado' : n + ' pedidos recuperados');
  }

  function preguntar(ids){
    var S = _S();
    var lista = (ids || []).map(function(id){ return S.shipments.find(function(x){ return x.id === id; }); }).filter(Boolean);
    if(!lista.length){ _toast('Selecciona los pedidos que quieres borrar'); return false; }
    if(typeof global.confirmar !== 'function') return false;
    global.confirmar({html: resumenHtml(lista), textoSi: 'Mover ' + lista.length + ' a la papelera', trabajando: 'Moviendo…',
      alConfirmar: function(){ return mover(lista.map(function(s){ return s.id; })); }});
    return true;
  }

  async function cargar(){
    var S = _S(), ahora = Date.now();
    var nube = [];
    if(global._fbLeerPapelera){
      try{ nube = await global._fbLeerPapelera(); }catch(e){ nube = null; }
    }
    if(nube === null){ _cache = vigentes((S.trash || []).concat(_cache), ahora); return {ok: false, lista: _cache}; }
    var viejos = Array.isArray(S.trash) ? S.trash : [];
    var todos = nube.concat(viejos);
    var lista = vigentes(todos, ahora);
    var enNube = {};
    nube.forEach(function(x){ enNube[idDe(x)] = x.deletedAt; });
    var aSubir = lista.filter(function(x){ return enNube[idDe(x)] !== x.deletedAt; });
    for(var i = 0; i < aSubir.length; i++){
      try{ await global._fbWriteTrashItem(idDe(aSubir[i]), {shipment: aSubir[i].shipment, deletedAt: aSubir[i].deletedAt}); }catch(e){}
    }
    if(viejos.length){ S.trash = []; if(typeof global.save === 'function') global.save('config'); }
    vencidos(nube, ahora).forEach(function(id){ if(global._fbDeleteTrashItem) global._fbDeleteTrashItem(id).catch(function(){}); });
    var activos = {};
    (S.shipments || []).forEach(function(x){ activos[x.id] = 1; });
    lista.filter(function(x){ return activos[idDe(x)]; }).forEach(function(x){ if(global._fbDeleteTrashItem) global._fbDeleteTrashItem(idDe(x)).catch(function(){}); });
    _cache = lista.filter(function(x){ return !activos[idDe(x)]; });
    return {ok: true, lista: _cache};
  }

  function filaHtml(item, ahora){
    var s = item.shipment, dias = Math.floor((ahora - item.deletedAt) / 864e5), quedan = DIAS - dias;
    return '<div class="trash-item"><div class="trash-item-info"><div class="trash-item-name">' + _esc(s.name) + '</div>' +
      '<div class="trash-item-meta">📞 ' + _esc(s.phone) + ' · 🚚 ' + _esc(s.courier) + (s.status ? ' · ' + _esc(s.status) : '') + '</div>' +
      '<div class="trash-item-meta">📅 Eliminado ' + (dias === 0 ? 'hoy' : 'hace ' + dias + ' día' + (dias > 1 ? 's' : '')) + '</div></div>' +
      '<span class="trash-item-days ' + (quedan <= 5 ? 'trash-days-warn' : 'trash-days-ok') + '">' + quedan + 'd</span>' +
      '<button type="button" class="trash-restore" data-id="' + _esc(idDe(item)) + '">↩ Recuperar</button></div>';
  }

  function _pintar(lista){
    var box = _el('trashList'); if(!box) return;
    var ahora = Date.now();
    box.innerHTML = lista.length ? lista.map(function(x){ return filaHtml(x, ahora); }).join('') :
      '<div style="text-align:center;padding:24px;color:var(--text2)">🗑️<br><br>La papelera está vacía</div>';
    Array.prototype.forEach.call(box.querySelectorAll('.trash-restore'), function(b){
      b.onclick = function(){ recuperar(b.getAttribute('data-id')); };
    });
  }

  async function abrir(){
    var box = _el('trashList');
    if(box) box.innerHTML = '<div style="text-align:center;padding:24px;color:var(--text2)">⏳ Cargando papelera…</div>';
    if(typeof global.openOverlay === 'function') global.openOverlay('trashOverlay');
    var r = await cargar();
    _pintar(r.lista);
    if(!r.ok) _toast('⚠️ No se pudo leer la papelera de la nube; se muestra la de este equipo');
  }

  async function recuperar(id){
    if(_ocupado) return false;
    var S = _S();
    var item = _cache.find(function(x){ return idDe(x) === id; });
    if(!item) return false;
    if(S.shipments.some(function(x){ return x.id === id; })){
      _toast('Ese pedido ya está en tu lista');
      _cache = _cache.filter(function(x){ return idDe(x) !== id; });
      _pintar(_cache);
      return false;
    }
    _ocupado = true;
    var pedido = item.shipment;
    delete pedido.sel;
    S.shipments.push(pedido);
    if(typeof global.save === 'function') global.save(pedido.id);
    try{ if(global._fbDeleteTrashItem) await global._fbDeleteTrashItem(id); }catch(e){}
    _ocupado = false;
    _cache = _cache.filter(function(x){ return idDe(x) !== id; });
    if(typeof global.render === 'function') global.render();
    _pintar(_cache);
    _toast('✅ ' + (pedido.name || 'Pedido') + ' recuperado');
    if(global.Avisos) global.Avisos.anotar({k: 'recuperar', i: '♻️', t: (pedido.name || 'Pedido') + ' recuperado de la papelera', id: pedido.id}, {reemplazaToast: true});
    return true;
  }

  global.Papelera = {preguntar: preguntar, mover: mover, deshacer: deshacer, abrir: abrir, cargar: cargar, recuperar: recuperar,
    vigentes: vigentes, vencidos: vencidos, avisosDe: avisosDe, resumenHtml: resumenHtml, DIAS: DIAS,
    _cache: function(){ return _cache; }};
})(window);
