(function(global){
  'use strict';
(function(){ if(typeof document==='undefined'||!document.head||document.getElementById('opEstilos')) return; var st=document.createElement('style'); st.id='opEstilos'; st.textContent=".op-estado{font-size:11px;color:var(--text2);align-self:center}.op-estado.si{color:var(--green);font-weight:700}"; document.head.appendChild(st); })();


  var MAX = 20;
  var MIN_TEXTO = 3;
  var _d = null;
  var _cargando = false;
  var _ocupado = false;

  function _box(){ return document.getElementById('opinionesBox'); }

  function _estrellas(n){
    var k = Math.max(0, Math.min(5, Math.round(Number(n) || 0)));
    return '★'.repeat(k) + '<span style="opacity:.3">' + '★'.repeat(5 - k) + '</span>';
  }

  function _fecha(iso){
    var t = Date.parse(String(iso || ''));
    return isFinite(t) ? new Date(t).toLocaleDateString('es-PE', {day: 'numeric', month: 'short', year: 'numeric'}) : '';
  }

  function _fila(o, botones){
    return '<div class="op-fila">'
      + '<div class="op-cab"><b>' + escH(o.n || 'Cliente') + '</b><span class="op-est">' + _estrellas(o.estrellas) + '</span><span class="op-fecha">' + escH(_fecha(o.fecha)) + '</span></div>'
      + '<div class="op-txt">' + escH(o.texto || '') + '</div>'
      + '<div class="op-btns">' + botones + '</div></div>';
  }

  function _nombre(n){
    var p = String(n || '').trim().split(/\s+/)[0] || '';
    return p ? (p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).slice(0, 20) : 'Cliente';
  }

  function todas(pedidos, pub){
    var enPub = {};
    (pub || []).forEach(function(o){ if(o && o.id) enPub[o.id] = 1; });
    return (pedidos || []).filter(function(s){
      var r = s && s.resena;
      return r && typeof r === 'object' && Number(r.estrellas) >= 1;
    }).map(function(s){
      var r = s.resena, texto = String(r.texto || '').trim();
      var razon = r.publicar !== true ? 'El cliente no autorizó publicarla' : (texto.length < MIN_TEXTO ? 'Sin comentario' : '');
      return {id: s.id, n: _nombre(s.name), estrellas: Number(r.estrellas) || 0, texto: texto, fecha: r.fecha || '',
        visible: !!enPub[s.id], razon: razon};
    }).sort(function(a, b){ return String(b.fecha).localeCompare(String(a.fecha)); });
  }

  function _pintar(){
    var box = _box();
    if(!box) return;
    var ttl = '<div class="cfg-ttl">⭐ Opiniones de clientes</div>';
    if(!_d){ box.innerHTML = ttl + '<div class="tgl-s">Cargando…</div>'; return; }
    var st = _d.stats || {};
    var prom = st.total > 0 ? (Math.round((st.suma / st.total) * 10) / 10).toFixed(1) : '';
    var lista = todas((global.S && global.S.shipments) || [], _d.pub);
    var visibles = lista.filter(function(o){ return o.visible; }).length;
    box.innerHTML = ttl
      + '<div class="tgl-s" style="margin:-4px 0 8px">Tú eliges cuáles se muestran a tus clientes. Solo se pueden mostrar las que el cliente autorizó y tienen comentario. El promedio incluye todas.</div>'
      + (prom ? '<div class="op-prom">Promedio <b>' + escH(prom) + '</b> de 5 · ' + escH(String(st.total)) + ' calificaciones</div>' : '')
      + '<div class="cfg-ttl" style="margin-top:10px;font-size:13px">Todas (' + lista.length + ') · mostradas ' + visibles + ' de ' + MAX + '</div>'
      + (lista.length ? lista.map(function(o){
          var b = o.visible ? '<button type="button" class="cfg-save op-no" onclick="Opiniones.visible(\'' + escJs(o.id) + '\',false,this)">🙈 Ocultar</button><span class="op-estado si">Se muestra</span>'
            : (o.razon ? '<span class="op-estado">' + escH(o.razon) + '</span>'
              : '<button type="button" class="cfg-save op-si" onclick="Opiniones.visible(\'' + escJs(o.id) + '\',true,this)">👁️ Mostrar</button><span class="op-estado">Oculta</span>');
          return _fila({n: o.n, estrellas: o.estrellas, fecha: o.fecha, texto: o.texto || '(sin comentario)'}, b);
        }).join('') : '<div class="tgl-s">Todavía no hay calificaciones.</div>');
  }

  async function abrir(){
    if(_cargando || !global._fbListarOpinionesPend) return;
    _cargando = true;
    _pintar();
    try{
      var r = await Promise.all([global._fbListarOpinionesPend(), global._fbLeerOpinionesPublicas(), global._fbLeerOpiniones()]);
      var pend = (r[0] || []).filter(function(o){ return o && o.id && o.texto; })
        .sort(function(a, b){ return String(b.fecha).localeCompare(String(a.fecha)); });
      var pub = (r[1] && Array.isArray(r[1].lista)) ? r[1].lista.slice(0, MAX) : [];
      _d = {pend: pend, pub: pub, stats: r[2] || {}};
    }catch(e){
      _d = {pend: [], pub: [], stats: {}};
      toast('⚠️ No se pudieron leer las opiniones: ' + e.message);
    }finally{
      _cargando = false;
      _pintar();
    }
  }

  async function _guardarPublicas(lista){
    await global._fbGuardarOpinionesPublicas({lista: lista, actualizado: new Date().toISOString()});
    _d.pub = lista;
  }

  async function _accion(btn, fn, ok){
    if(_ocupado || !_d) return;
    _ocupado = true;
    if(btn) btn.disabled = true;
    try{
      await fn();
      toast(ok);
    }catch(e){
      toast('⚠️ No se pudo: ' + e.message);
    }finally{
      _ocupado = false;
      _pintar();
    }
  }

  function publicable(o){
    return {id: String(o.id), n: String(o.n || 'Cliente').slice(0, 20), estrellas: Number(o.estrellas) || 0,
      texto: String(o.texto || '').slice(0, 300), fecha: String(o.fecha || '')};
  }

  var MOTIVOS = {SIN_PERMISO_CLIENTE: 'el cliente no autorizó publicarla', SIN_COMENTARIO: 'no tiene comentario', LLENO: 'ya muestras ' + MAX + ': oculta una primero', NO_ENCONTRADO: 'el pedido ya no existe'};

  function visible(id, mostrar, btn){
    return _accion(btn, async function(){
      if(!global.Shalom || typeof global.Shalom.opinionVisible !== 'function') throw new Error('recarga la página');
      var r = await global.Shalom.opinionVisible(id, mostrar);
      if(!r || !r.ok) throw new Error(MOTIVOS[r && r.motivo] || 'intenta de nuevo');
      var doc = await global._fbLeerOpinionesPublicas();
      _d.pub = (doc && Array.isArray(doc.lista)) ? doc.lista.slice(0, MAX) : [];
    }, mostrar ? '👁️ Se mostrará a tus clientes en 1 minuto' : '🙈 Ya no se muestra');
  }

  global.Opiniones = {abrir: abrir, visible: visible, todas: todas, publicable: publicable, MAX: MAX};
})(window);
