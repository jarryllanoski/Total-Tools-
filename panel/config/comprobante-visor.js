(function(global){
  'use strict';

  var FUNC = 'https://us-central1-total-tools-24ce8.cloudfunctions.net/extraerComprobante';
  var PDFJS_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var MAX_PAGINAS = 4;
  var CLAVE_OCULTO = 'tt_visor_oculto';
  var _cache = {};
  var _turno = 0;
  var _pdf = null;

  function _d(){ return global.document; }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _https(u){ return /^https:\/\/apisale\.institucional\.pe\/[^\s"'<>]+$/.test(String(u || '')) ? String(u) : ''; }
  function _link(s){
    var arr = (s && s.links) || [];
    for(var i = 0; i < arr.length; i++){ var u = (arr[i] && arr[i].u) || ''; if(/apisale\.institucional\.pe/i.test(u)) return u; }
    return '';
  }
  function oculto(){ try{ return global.localStorage.getItem(CLAVE_OCULTO) === '1'; }catch(e){ return false; } }
  function _recordar(v){ try{ global.localStorage.setItem(CLAVE_OCULTO, v ? '1' : '0'); }catch(e){} }

  function _pdfjs(){
    if(global.pdfjsLib) return Promise.resolve(global.pdfjsLib);
    if(_pdf) return _pdf;
    _pdf = new Promise(function(ok, mal){
      var s = _d().createElement('script');
      s.src = PDFJS_SRC;
      s.onload = function(){
        if(!global.pdfjsLib){ _pdf = null; mal(new Error('pdf.js')); return; }
        try{ global.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; }catch(e){}
        ok(global.pdfjsLib);
      };
      s.onerror = function(){ _pdf = null; mal(new Error('pdf.js')); };
      _d().head.appendChild(s);
    });
    return _pdf;
  }

  function bajar(pedidoId){
    if(_cache[pedidoId]) return Promise.resolve(_cache[pedidoId]);
    if(typeof global._authToken !== 'function') return Promise.reject(new Error('Recarga la página'));
    return global._authToken().then(function(tok){
      return global.fetch(FUNC + '?modo=pdf&pedidoId=' + encodeURIComponent(pedidoId), {headers: tok ? {'Authorization': 'Bearer ' + tok} : {}});
    }).then(function(r){
      var tipo = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
      if(!r.ok || tipo.indexOf('pdf') < 0){
        return r.json().then(function(j){ throw new Error((j && j.motivo) || 'No se pudo traer'); }, function(){ throw new Error('No se pudo traer'); });
      }
      return r.arrayBuffer();
    }).then(function(buf){
      var keys = Object.keys(_cache);
      if(keys.length >= 10) delete _cache[keys[0]];
      _cache[pedidoId] = buf;
      return buf;
    });
  }

  var ESTILOS = '.visor-doc{flex-shrink:0;margin-bottom:10px;border:1px solid var(--borde);border-radius:12px;overflow:hidden;background:var(--superficie)}.visor-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;font-size:12px}.visor-acc{display:flex;align-items:center;gap:6px}.visor-acc a,.visor-tg{min-height:28px;min-width:28px;display:inline-flex;align-items:center;justify-content:center;padding:2px 10px;border-radius:8px;border:1px solid var(--borde);background:transparent;color:var(--texto);font:inherit;font-size:12px;cursor:pointer;text-decoration:none}.visor-cuerpo{max-height:42vh;overflow:auto;background:var(--blanco);border-top:1px solid var(--borde)}.visor-cuerpo canvas{display:block;width:100%;height:auto}.visor-doc.cerrado .visor-cuerpo{display:none}.visor-msg{padding:12px;font-size:12px;color:var(--text2);background:var(--superficie)}.visor-msg.mal{color:var(--amber)}';

  function _estilos(){
    if(_d().getElementById('visorEstilos')) return;
    var st = _d().createElement('style');
    st.id = 'visorEstilos';
    st.textContent = ESTILOS;
    _d().head.appendChild(st);
  }

  function _pintar(caja, s, estado, texto){
    _estilos();
    var url = _https(_link(s));
    var esconde = oculto();
    caja.className = 'visor-doc' + (esconde ? ' cerrado' : '');
    caja.innerHTML = '<div class="visor-cab"><b>📄 Comprobante</b><span class="visor-acc">' +
      (url ? '<a href="' + _esc(url) + '" target="_blank" rel="noopener" aria-label="Abrir el comprobante aparte" title="Abrir aparte">🔗</a>' : '') +
      '<button type="button" class="visor-tg" aria-expanded="' + (!esconde) + '">' + (esconde ? 'Mostrar' : 'Ocultar') + '</button></span></div>' +
      '<div class="visor-cuerpo" role="region" aria-label="Comprobante del pedido">' +
      (estado === 'listo' ? '' : '<div class="visor-msg' + (estado === 'mal' ? ' mal' : '') + '">' + _esc(texto) + '</div>') + '</div>';
    caja.querySelector('.visor-tg').onclick = function(){
      var nuevo = !caja.classList.contains('cerrado');
      _recordar(nuevo);
      caja.classList.toggle('cerrado', nuevo);
      this.textContent = nuevo ? 'Mostrar' : 'Ocultar';
      this.setAttribute('aria-expanded', String(!nuevo));
    };
    return caja.querySelector('.visor-cuerpo');
  }

  function _vista(pg, escala){
    var v = pg.getViewport({scale: escala});
    return v && v.width > 0 ? v : pg.getViewport(escala);
  }

  function _paginas(pdfjs, buf, cuerpo, turno){
    return pdfjs.getDocument({data: buf.slice(0)}).promise.then(function(doc){
      var n = Math.min(doc.numPages, MAX_PAGINAS);
      var cadena = Promise.resolve();
      for(var i = 1; i <= n; i++){
        (function(k){
          cadena = cadena.then(function(){
            if(turno !== _turno) return null;
            return doc.getPage(k).then(function(pg){
              var base = _vista(pg, 1);
              var ancho = Math.max(240, cuerpo.clientWidth || 360);
              var dpr = Math.min(2, global.devicePixelRatio || 1);
              var vp = _vista(pg, (ancho / base.width) * dpr);
              var c = _d().createElement('canvas');
              c.width = Math.round(vp.width); c.height = Math.round(vp.height);
              c.setAttribute('aria-label', 'Página ' + k + ' del comprobante');
              cuerpo.appendChild(c);
              return pg.render({canvasContext: c.getContext('2d'), viewport: vp}).promise;
            });
          });
        })(i);
      }
      return cadena.then(function(){ return n; });
    });
  }

  function mostrar(s, idCaja){
    var caja = _d().getElementById(idCaja || 'cotizDoc');
    if(!caja || !s) return Promise.resolve(null);
    var turno = ++_turno;
    if(!_link(s)){ caja.innerHTML = ''; caja.className = ''; return Promise.resolve(null); }
    _pintar(caja, s, 'cargando', '⏳ Cargando el comprobante…');
    return Promise.all([bajar(s.id), _pdfjs()]).then(function(r){
      if(turno !== _turno) return null;
      var cuerpo = _pintar(caja, s, 'listo', '');
      return _paginas(r[1], r[0], cuerpo, turno);
    }).catch(function(e){
      if(turno !== _turno) return null;
      _pintar(caja, s, 'mal', '⚠️ ' + ((e && e.message) || 'No se pudo mostrar') + '. Usa 🔗 para abrirlo aparte.');
      return null;
    });
  }

  global.ComprobanteVisor = {mostrar: mostrar, bajar: bajar, oculto: oculto, MAX_PAGINAS: MAX_PAGINAS};
})(window);
