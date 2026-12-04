(function(global){
  'use strict';

  var PLAZO = 7;
  var ABIERTOS = ['RECIBIDO', 'EN REVISIÓN'];
  var FILTROS = [['abiertos', 'Abiertos'], ['APROBADO', 'Aprobados'], ['RESUELTO', 'Resueltos'], ['RECHAZADO', 'Rechazados'], ['todos', 'Todos']];
  var CLAVE_VISTOS = 'tt_garantias_vistas';
  var MAX_VISTOS = 300;
  var _filtro = 'abiertos';
  var _q = '';

  function diaLima(ms){ return new Date(ms - 5 * 3600000); }

  function diasHabiles(desdeMs, hastaMs){
    if(!isFinite(desdeMs) || !isFinite(hastaMs) || hastaMs <= desdeMs) return 0;
    var d = diaLima(desdeMs);
    d.setUTCHours(0, 0, 0, 0);
    var fin = diaLima(hastaMs);
    fin.setUTCHours(0, 0, 0, 0);
    var n = 0;
    while(d < fin){
      d.setUTCDate(d.getUTCDate() + 1);
      var w = d.getUTCDay();
      if(w !== 0 && w !== 6) n++;
    }
    return n;
  }

  function semaforo(dias){ return dias <= 4 ? 'verde' : dias < PLAZO ? 'ambar' : 'rojo'; }

  function abierto(estado){ return ABIERTOS.indexOf(estado) >= 0; }

  function casos(ships, ahora){
    var G = global.Garantia;
    return (Array.isArray(ships) ? ships : []).filter(function(s){
      return s && s.id && s.reclamo && G && Object.prototype.hasOwnProperty.call(G.ESTADOS, s.reclamo.estado);
    }).map(function(s){
      var r = s.reclamo;
      var t = Date.parse(String(r.fecha || ''));
      var nro = global.NroComprobante ? global.NroComprobante.de(s) : '';
      var c = {id: s.id, nombre: String(s.name || 'Cliente'), codigo: nro || String(s.id).slice(-4).toUpperCase(),
        tipo: r.tipo, motivo: r.motivo || '', producto: String(r.producto || ''), estado: r.estado,
        fecha: isFinite(t) ? t : 0, abierto: abierto(r.estado)};
      c.dias = c.abierto ? diasHabiles(c.fecha, ahora) : 0;
      return c;
    }).sort(function(a, b){
      if(a.abierto !== b.abierto) return a.abierto ? -1 : 1;
      return a.abierto ? a.fecha - b.fecha : b.fecha - a.fecha;
    });
  }

  function filtrar(lista, filtro, q){
    var t = String(q || '').trim().toLowerCase();
    return lista.filter(function(c){
      if(filtro === 'abiertos' && !c.abierto) return false;
      if(filtro !== 'abiertos' && filtro !== 'todos' && c.estado !== filtro) return false;
      if(!t) return true;
      return [c.nombre, c.codigo, c.producto, c.id].some(function(v){ return String(v).toLowerCase().indexOf(t) >= 0; });
    });
  }

  function _vistos(){
    try{
      var v = JSON.parse(localStorage.getItem(CLAVE_VISTOS) || '[]');
      return Array.isArray(v) ? v : [];
    }catch(e){ return []; }
  }

  function _guardarVistos(v){
    try{ localStorage.setItem(CLAVE_VISTOS, JSON.stringify(v.slice(-MAX_VISTOS))); }catch(e){}
  }

  function nuevos(lista, vistos){
    var v = Array.isArray(vistos) ? vistos : [];
    return lista.filter(function(c){ return c.abierto && v.indexOf(c.id + '|' + c.fecha) < 0; });
  }

  function _sonar(){
    try{
      var AC = global.AudioContext || global.webkitAudioContext;
      if(!AC) return;
      var ctx = _sonar.ctx || (_sonar.ctx = new AC());
      if(ctx.state === 'suspended' && ctx.resume) ctx.resume();
      [[880, 0], [1320, 0.18]].forEach(function(n){
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.frequency.value = n[0];
        g.gain.setValueAtTime(0.0001, ctx.currentTime + n[1]);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + n[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + n[1] + 0.16);
        o.connect(g); g.connect(ctx.destination);
        o.start(ctx.currentTime + n[1]); o.stop(ctx.currentTime + n[1] + 0.17);
      });
    }catch(e){}
  }

  function _esc(s){
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function _inject(){
    var slot = document.getElementById('garantiasSlot');
    if(!slot || slot.querySelector('#garBtn')) return;
    slot.innerHTML = '<button id="garBtn" onclick="GarantiasBandeja.toggle()" title="Garantías">🛡️<span id="garBadge">0</span></button>';
    var panel = document.createElement('div');
    panel.id = 'garPanel';
    panel.innerHTML = '<div class="gar-hdr"><span>🛡️ Garantías</span><small>Plazo: ' + PLAZO + ' días hábiles</small></div>'
      + '<div class="gar-filtros" id="garFiltros"></div>'
      + '<div class="gar-buscar"><input id="garBuscar" class="fi" placeholder="Buscar cliente, boleta o producto" oninput="GarantiasBandeja.buscar(this.value)"></div>'
      + '<div class="gar-lista" id="garLista"></div>';
    document.body.appendChild(panel);
    document.addEventListener('click', function(e){
      if(!e.target.closest('#garPanel') && !e.target.closest('#garBtn')) panel.classList.remove('open');
    });
  }

  function _pintar(){
    var A = global.Garantia;
    var todos = casos(global.S && global.S.shipments, Date.now());
    var abiertos = todos.filter(function(c){ return c.abierto; });
    var badge = document.getElementById('garBadge');
    if(badge){
      badge.textContent = String(abiertos.length);
      badge.style.display = abiertos.length ? 'flex' : 'none';
      badge.className = abiertos.some(function(c){ return semaforo(c.dias) === 'rojo'; }) ? 'rojo' : '';
    }
    var fil = document.getElementById('garFiltros');
    if(fil) fil.innerHTML = FILTROS.map(function(f){
      var n = filtrar(todos, f[0], '').length;
      return '<button type="button" class="gar-chip' + (_filtro === f[0] ? ' on' : '') + '" onclick="GarantiasBandeja.filtrar(\'' + f[0] + '\')">' + _esc(f[1]) + ' (' + n + ')</button>';
    }).join('');
    var lista = document.getElementById('garLista');
    if(!lista || !A) return;
    var items = filtrar(todos, _filtro, _q);
    if(!items.length){
      lista.innerHTML = '<div class="gar-vacio">' + (_filtro === 'abiertos' && !_q ? '✅ No hay garantías pendientes' : 'Nada con ese filtro') + '</div>';
      return;
    }
    lista.innerHTML = items.map(function(c){
      var sem = c.abierto ? semaforo(c.dias) : '';
      var det = [A.TIPOS[c.tipo] || '', A.MOTIVOS && A.MOTIVOS[c.motivo] ? A.MOTIVOS[c.motivo] : '', c.producto].filter(Boolean).join(' · ');
      return '<button type="button" class="gar-item" onclick="GarantiasBandeja.abrir(\'' + _esc(c.id) + '\')">'
        + '<span class="gar-top"><b>' + _esc(c.nombre) + '</b><small>#' + _esc(c.codigo) + '</small></span>'
        + '<span class="gar-det">' + _esc(det) + '</span>'
        + '<span class="gar-pie"><span class="gar-estado">' + _esc(c.estado) + '</span>'
        + (sem ? '<span class="gar-sem gar-' + sem + '">' + (c.dias >= PLAZO ? 'Vencido · día ' + c.dias : 'Día ' + c.dias + ' de ' + PLAZO) + '</span>' : '')
        + '</span></button>';
    }).join('');
  }

  function revisar(){
    var lista = casos(global.S && global.S.shipments, Date.now());
    var vistos = _vistos();
    var nv = nuevos(lista, vistos);
    if(nv.length){
      _guardarVistos(vistos.concat(nv.map(function(c){ return c.id + '|' + c.fecha; })));
      if(typeof global.toast === 'function'){
        global.toast(nv.length === 1 ? '🛡️ Nueva solicitud de garantía: ' + nv[0].nombre : '🛡️ ' + nv.length + ' solicitudes de garantía nuevas');
      }
      _sonar();
      var b = document.getElementById('garBtn');
      if(b){ b.classList.remove('gar-late'); void b.offsetWidth; b.classList.add('gar-late'); }
    }
    _pintar();
    return nv.length;
  }

  global.GarantiasBandeja = {
    toggle: function(){
      var p = document.getElementById('garPanel');
      if(!p) return;
      p.classList.toggle('open');
      if(p.classList.contains('open')) _pintar();
    },
    filtrar: function(f){
      if(!FILTROS.some(function(x){ return x[0] === f; })) return;
      _filtro = f;
      _pintar();
    },
    buscar: function(q){ _q = String(q || ''); _pintar(); },
    abrir: function(id){
      var p = document.getElementById('garPanel');
      if(p) p.classList.remove('open');
      if(global.Reclamos) global.Reclamos.abrir(id);
    },
    revisar: revisar,
    diasHabiles: diasHabiles,
    semaforo: semaforo,
    casos: casos,
    filtrar: filtrar,
    nuevos: nuevos,
    PLAZO: PLAZO
  };

  function init(){
    _inject();
    var orig = global.render;
    if(typeof orig !== 'function'){ setTimeout(init, 400); return; }
    global.render = function(){
      var r = orig.apply(this, arguments);
      try{ revisar(); }catch(e){}
      return r;
    };
    revisar();
  }

  if(document.readyState !== 'complete'){
    document.addEventListener('DOMContentLoaded', function(){ setTimeout(init, 500); });
  } else {
    setTimeout(init, 500);
  }
})(window);
