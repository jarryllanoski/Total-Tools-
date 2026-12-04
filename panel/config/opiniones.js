(function(global){
  'use strict';

  var MAX = 20;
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

  function _pintar(){
    var box = _box();
    if(!box) return;
    var ttl = '<div class="cfg-ttl">⭐ Opiniones de clientes</div>';
    if(!_d){ box.innerHTML = ttl + '<div class="tgl-s">Cargando…</div>'; return; }
    var st = _d.stats || {};
    var prom = st.total > 0 ? (Math.round((st.suma / st.total) * 10) / 10).toFixed(1) : '';
    box.innerHTML = ttl
      + '<div class="tgl-s" style="margin:-4px 0 8px">Solo se publican las que tú apruebas y que el cliente autorizó. El promedio incluye todas las calificaciones, publicadas o no.</div>'
      + (prom ? '<div class="op-prom">Promedio <b>' + escH(prom) + '</b> de 5 · ' + escH(String(st.total)) + ' calificaciones</div>' : '')
      + '<div class="cfg-ttl" style="margin-top:10px;font-size:13px">Por revisar (' + _d.pend.length + ')</div>'
      + (_d.pend.length ? _d.pend.map(function(o){
          return _fila(o, '<button type="button" class="cfg-save op-si" onclick="Opiniones.aprobar(\'' + escJs(o.id) + '\',this)">✅ Publicar</button>'
            + '<button type="button" class="cfg-save op-no" onclick="Opiniones.descartar(\'' + escJs(o.id) + '\',this)">🙈 No publicar</button>');
        }).join('') : '<div class="tgl-s">No hay opiniones por revisar.</div>')
      + '<div class="cfg-ttl" style="margin-top:12px;font-size:13px">Publicadas (' + _d.pub.length + ' de ' + MAX + ')</div>'
      + (_d.pub.length ? _d.pub.map(function(o){
          return _fila(o, '<button type="button" class="cfg-save op-no" onclick="Opiniones.quitar(\'' + escJs(o.id) + '\',this)">Quitar</button>');
        }).join('') : '<div class="tgl-s">Todavía no publicas ninguna.</div>');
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

  function aprobar(id, btn){
    return _accion(btn, async function(){
      var o = _d.pend.find(function(x){ return x.id === id; });
      if(!o) return;
      var lista = [publicable(o)].concat(_d.pub.filter(function(x){ return x.id !== id; })).slice(0, MAX);
      await _guardarPublicas(lista);
      await global._fbBorrarOpinionPend(id);
      _d.pend = _d.pend.filter(function(x){ return x.id !== id; });
    }, '✅ Publicada. Tus clientes la verán en 1 minuto');
  }

  function descartar(id, btn){
    return _accion(btn, async function(){
      await global._fbBorrarOpinionPend(id);
      _d.pend = _d.pend.filter(function(x){ return x.id !== id; });
    }, '🙈 No se publicará');
  }

  function quitar(id, btn){
    return _accion(btn, async function(){
      await _guardarPublicas(_d.pub.filter(function(x){ return x.id !== id; }));
    }, 'Quitada de las publicadas');
  }

  global.Opiniones = {abrir: abrir, aprobar: aprobar, descartar: descartar, quitar: quitar, publicable: publicable, MAX: MAX};
})(window);
