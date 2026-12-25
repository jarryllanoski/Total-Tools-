(function(global){
  'use strict';

  var MAX = 20;
  var CAJAS = [['', 'El de cada pedido'], ['SOBRE', 'Sobre'], ['XXS', 'XXS (15×10)'], ['XS', 'XS (20×15)'], ['S', 'S (30×20)'], ['M', 'M (30×24)'], ['L', 'L (42×30)']];
  var _ids = [];
  var _ocupado = false;
  var _vista = null;

  function _d(){ return global.document; }
  function _el(id){ return _d().getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _motivo(r){
    var m = r && r.motivo;
    if(m === 'CAMBIO') return 'Algo cambió desde la revisión. Revisa de nuevo la lista.';
    if(m === 'SIMULACRO') return 'Está en modo simulación: no se registró nada.';
    if(global.Shalom && typeof global.Shalom.textoMotivo === 'function') return global.Shalom.textoMotivo(m);
    return 'No se pudo completar.';
  }

  var ESTILOS = '.rm-caja{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0 4px;font-size:12px;font-weight:700}.rm-caja select{min-height:36px;border-radius:9px;border:1px solid var(--borde-fuerte);background:var(--superficie);color:var(--texto);font:inherit;font-size:12px;padding:4px 8px}.rm-hoja{position:fixed;left:50%;top:50%;transform:translate(-50%,-46%);opacity:0;pointer-events:none;z-index:9999;width:min(460px,calc(100vw - 24px));max-height:calc(100vh - 48px);overflow:auto;padding:14px 16px;border-radius:14px;background:var(--superficie);color:var(--texto);border:1px solid var(--borde-fuerte);box-shadow:var(--sombra);transition:transform var(--t-medio) var(--curva-entra),opacity var(--t-medio) var(--curva)}.rm-hoja.on{opacity:1;pointer-events:auto;transform:translate(-50%,-50%)}@media (prefers-reduced-motion:reduce){.rm-hoja{transition:none}}.rm-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;font-size:15px}.rm-x{min-width:36px;min-height:36px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.rm-sub{font-size:12px;font-weight:700;margin:10px 0 4px}.rm-lista{list-style:none;margin:0;padding:0;font-size:12px}.rm-lista li{padding:6px 0;border-bottom:1px solid var(--borde);display:grid;gap:2px}.rm-lista li:last-child{border-bottom:none}.rm-lista small{color:var(--text2)}.rm-fuera b{color:var(--text2)}.rm-ir{width:100%;margin-top:12px;min-height:42px;border-radius:10px;border:none;cursor:pointer;font:inherit;font-weight:700;background:var(--accion);color:var(--sobre-accion)}.rm-ir:disabled{opacity:.7;cursor:wait}';

  function _estilos(){
    if(_el('rmEstilos')) return;
    var st = _d().createElement('style');
    st.id = 'rmEstilos';
    st.textContent = ESTILOS;
    _d().head.appendChild(st);
  }

  function _hoja(){
    _estilos();
    var h = _el('regMasivoHoja');
    if(h) return h;
    h = _d().createElement('div');
    h.id = 'regMasivoHoja';
    h.className = 'rm-hoja';
    h.setAttribute('role', 'dialog');
    h.setAttribute('aria-modal', 'true');
    h.setAttribute('aria-labelledby', 'rmTitulo');
    h.addEventListener('keydown', function(e){ if(e.key === 'Escape' && !_ocupado) cerrar(); });
    _d().body.appendChild(h);
    return h;
  }

  function cerrar(){
    var h = _el('regMasivoHoja');
    if(h) h.classList.remove('on');
    _vista = null;
  }

  function _sinGuardar(ids){
    try{ return typeof _dirtyShips !== 'undefined' && ids.some(function(id){ return _dirtyShips.has(id); }); }
    catch(e){ return false; }
  }

  function revisionHtml(v){
    var listos = v.listos || [], fuera = v.fuera || [];
    var h = '<div class="rm-cab"><b id="rmTitulo">Registrar en Shalom</b>' +
      '<button type="button" class="rm-x" onclick="RegistroMasivo.cerrar()" aria-label="Cerrar" title="Cerrar">✕</button></div>';
    if(v.simulacro) h += '<div class="rm-nota rm-sim">Modo simulación (Configuración): solo se revisa, no se registra nada.</div>';
    h += '<label class="rm-caja">Tipo de paquete para todos <select onchange="RegistroMasivo.caja(this.value)">' + CAJAS.map(function(c){
      return '<option value="' + c[0] + '"' + ((v.caja || '') === c[0] ? ' selected' : '') + '>' + c[1] + '</option>';
    }).join('') + '</select></label>';
    h += listos.length ? '<div class="rm-sub">Se registrarán ' + listos.length + ' envío' + (listos.length === 1 ? '' : 's') + ':</div><ul class="rm-lista">' +
      listos.map(function(x){
        return '<li><b>' + _esc(x.nombre) + '</b><small>' + [x.agencia, x.contenido, x.clave ? 'clave ' + x.clave : ''].filter(Boolean).map(_esc).join(' · ') + '</small></li>';
      }).join('') + '</ul>' : '<div class="rm-sub">Ninguno de los marcados está listo para registrar.</div>';
    if(fuera.length){
      h += '<div class="rm-sub">No van (' + fuera.length + '):</div><ul class="rm-lista rm-fuera">' + fuera.map(function(x){
        return '<li><b>' + _esc(x.nombre) + '</b><small>' + _esc(x.motivo) + '</small></li>';
      }).join('') + '</ul>';
    }
    if(listos.length && !v.simulacro){
      h += '<div class="rm-nota rm-peligro">Shalom registra todo o nada, cobra cada envío y <b>no permite anularlos</b>.</div>' +
        '<button type="button" class="rm-ir" id="rmConfirmar" onclick="RegistroMasivo.confirmar()">Registrar ' + listos.length + ' en Shalom</button>';
    }
    return h;
  }

  function resultadoHtml(r){
    var h = '<div class="rm-cab"><b id="rmTitulo">Registro masivo</b>' +
      '<button type="button" class="rm-x" onclick="RegistroMasivo.cerrar()" aria-label="Cerrar" title="Cerrar">✕</button></div>';
    if(r && r.ok){
      h += '<div class="rm-nota rm-bien">✅ Shalom recibió ' + r.registrados + ' envío' + (r.registrados === 1 ? '' : 's') + '. ' +
        r.conGuia + ' ya tiene' + (r.conGuia === 1 ? '' : 'n') + ' guía.</div>';
      if(r.porRecuperar && r.porRecuperar.length){
        h += '<div class="rm-sub">Falta traer la guía de:</div><ul class="rm-lista">' + r.porRecuperar.map(function(x){
          return '<li><b>' + _esc(x.nombre) + '</b><small>Ábrelo y pulsa «Recuperar» en un momento.</small></li>';
        }).join('') + '</ul>';
      }
      return h;
    }
    if(r && r.estado === 'fallo'){
      h += '<div class="rm-nota rm-peligro">Shalom no aceptó el lote: <b>no se registró ninguno</b>.' + (r.detalle ? ' ' + _esc(r.detalle) : '') + '</div>';
      if(r.errores && r.errores.length){
        h += '<ul class="rm-lista rm-fuera">' + r.errores.map(function(e){
          return '<li>' + (e.nombre ? '<b>' + _esc(e.nombre) + '</b>' : '') + '<small>' + _esc(e.detalle) + '</small></li>';
        }).join('') + '</ul>';
      }
      return h;
    }
    if(r && r.estado === 'duda'){
      return h + '<div class="rm-nota rm-peligro">⚠️ No sabemos si Shalom creó los envíos. <b>No los registres otra vez.</b> ' +
        'Revisa pro.shalom.pe: en cada pedido usa «Recuperar» para traer la guía, o «Liberar» si confirmaste que no se creó.</div>';
    }
    return h + '<div class="rm-nota rm-peligro">' + _esc(_motivo(r)) + '</div>';
  }

  function _pintar(html){
    var h = _hoja();
    h.innerHTML = html;
    h.classList.add('on');
    var b = h.querySelector('.rm-ir') || h.querySelector('.rm-x');
    if(b && b.focus) b.focus();
  }

  async function iniciar(courier){
    if(_ocupado) return null;
    var ids = global.LoteDocs && typeof global.LoteDocs.marcadosDe === 'function' ? global.LoteDocs.marcadosDe(courier) : [];
    if(!ids.length){ _toast('Marca los pedidos de ' + courier + ' primero'); return null; }
    if(ids.length > MAX){ _toast('Máximo ' + MAX + ' pedidos por registro'); return null; }
    if(_sinGuardar(ids)){ _toast('Espera a que se guarden los cambios y vuelve a intentar'); return null; }
    if(!global.Shalom || typeof global.Shalom.registrarLote !== 'function'){ _toast('Recarga la página'); return null; }
    _ids = ids.slice();
    return revisar('');
  }

  async function revisar(caja){
    if(_ocupado || !_ids.length) return null;
    _ocupado = true;
    var r = null;
    try{ r = await global.Shalom.registrarLote(_ids, caja ? {caja: caja} : {}); }catch(e){ r = {ok: false, motivo: 'SIN_RED'}; }
    _ocupado = false;
    if(!r || !r.ok){ _toast('⚠️ ' + _motivo(r)); return r; }
    _vista = r;
    _pintar(revisionHtml(r));
    return r;
  }

  function caja(valor){
    var v = CAJAS.some(function(c){ return c[0] === valor; }) ? valor : '';
    return revisar(v);
  }

  function confirmar(){
    var v = _vista;
    if(!v || _ocupado || !v.listos || !v.listos.length || v.simulacro) return;
    var n = v.listos.length;
    if(typeof global.confirm === 'function' && !global.confirm('¿Registrar ' + n + ' envío' + (n === 1 ? '' : 's') + ' en Shalom?\n\nSe cobra cada uno y no se pueden anular.')) return;
    if(typeof global.openPin !== 'function'){ _toast('Recarga la página'); return; }
    global.openPin(function(){
      var pin = typeof _pinEntry === 'string' ? _pinEntry : '';
      enviar(v, pin);
    }, 'Ingresa tu PIN para registrar en Shalom');
  }

  async function enviar(v, pin){
    _ocupado = true;
    var b = _el('rmConfirmar');
    if(b){ b.disabled = true; b.textContent = '⏳ Registrando… no cierres el panel'; }
    var r = null;
    try{
      r = await global.Shalom.registrarLote(v.listos.map(function(x){ return x.id; }), {confirmar: true, huella: v.huella, pin: pin, caja: v.caja || ''});
    }catch(e){ r = {ok: false, estado: 'duda', motivo: 'SIN_RED'}; }
    _ocupado = false;
    if(r && (r.motivo === 'PIN_MAL' || r.motivo === 'PIN_FRENADO')){
      if(b){ b.disabled = false; b.textContent = 'Registrar ' + v.listos.length + ' en Shalom'; }
      _toast('⚠️ ' + _motivo(r));
      return r;
    }
    var lista = (global.S && global.S.shipments) || [];
    if(r && r.ok && r.campos){
      Object.keys(r.campos).forEach(function(id){
        var p = lista.find(function(x){ return x.id === id; });
        if(p) Object.assign(p, r.campos[id]);
      });
    }
    _vista = null;
    _pintar(resultadoHtml(r));
    if(typeof global.render === 'function') global.render();
    return r;
  }

  async function liberar(id){
    if(!id || _ocupado) return null;
    if(typeof global.confirm === 'function' && !global.confirm('¿Confirmaste en pro.shalom.pe que este envío NO se creó?\n\nSi se creó y lo liberas, podrías registrarlo dos veces y pagar doble.')) return null;
    if(typeof global.openPin !== 'function'){ _toast('Recarga la página'); return null; }
    return new Promise(function(fin){
      global.openPin(async function(){
        var pin = typeof _pinEntry === 'string' ? _pinEntry : '';
        var r = null;
        try{ r = await global.Shalom.liberarLote(id, pin); }catch(e){ r = {ok: false, motivo: 'SIN_RED'}; }
        if(r && r.ok){
          var p = ((global.S && global.S.shipments) || []).find(function(x){ return x.id === id; });
          if(p) p.shalomLote = null;
          _toast('Pedido liberado: ya se puede registrar');
          if(typeof global._pintarRegistroShalom === 'function') global._pintarRegistroShalom();
        } else {
          _toast('⚠️ ' + _motivo(r));
        }
        fin(r);
      }, 'Ingresa tu PIN para liberar el pedido');
    });
  }

  global.RegistroMasivo = {iniciar: iniciar, caja: caja, CAJAS: CAJAS, confirmar: confirmar, enviar: enviar, cerrar: cerrar, liberar: liberar,
    revisionHtml: revisionHtml, resultadoHtml: resultadoHtml, MAX: MAX};
})(window);
