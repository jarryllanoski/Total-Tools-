(function(global){
  'use strict';

  var ZXING = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
  var FORMATOS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39'];

  function _txt(v, max){ return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200); }
  function clave(c){ return String(c == null ? '' : c).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0'); }
  function _yo(){ try{ return String(global.localStorage.getItem('tt_auth_email') || '').split('@')[0].slice(0, 20); }catch(e){ return ''; } }
  function _cant(r){ return Math.max(1, parseInt(r && r.cant, 10) || 1); }
  function _hecho(r){ return r && r.alistado && !r.alistado.falta ? Math.min(_cant(r), Number(r.alistado.n) || 0) : 0; }

  function items(s){ return (s && Array.isArray(s.cotizItems) ? s.cotizItems : []).filter(function(r){ return r && !r.quitado && (r.codigo || r.desc); }); }

  function pedidosPorAlistar(S){
    return ((S && S.shipments) || []).filter(function(s){ return s && s.status === 'POR ALISTAR'; });
  }

  function progreso(s){
    var l = items(s), total = 0, hechos = 0, faltas = 0;
    l.forEach(function(r){ total += _cant(r); hechos += _hecho(r); if(r.alistado && r.alistado.falta) faltas++; });
    return {total: total, hechos: hechos, faltas: faltas, completo: total > 0 && hechos >= total && !faltas};
  }

  function marcar(s, idx, n, via, ahora){
    var r = s && s.cotizItems && s.cotizItems[idx];
    if(!r) return null;
    var c = _cant(r), v = Math.max(0, Math.min(c, parseInt(n, 10) || 0));
    var prev = r.alistado && !r.alistado.falta ? Number(r.alistado.n) || 0 : 0;
    var vias = (r.alistado && r.alistado.vias) || {};
    if(v > prev){ vias = Object.assign({}, vias); vias[via || 'toque'] = (vias[via || 'toque'] || 0) + (v - prev); }
    r.alistado = {n: v, t: ahora || Date.now(), u: _yo(), vias: vias};
    return {n: v, cant: c, completo: v >= c, extra: (parseInt(n, 10) || 0) > c};
  }

  function falta(s, idx, tipo, ahora){
    var r = s && s.cotizItems && s.cotizItems[idx];
    if(!r) return null;
    r.alistado = {falta: tipo === 'danado' ? 'danado' : 'falta', n: 0, t: ahora || Date.now(), u: _yo()};
    delete r.compra;
    return r.alistado;
  }

  function porProducto(S){
    var m = {}, orden = [];
    pedidosPorAlistar(S).forEach(function(s){
      (s.cotizItems || []).forEach(function(r, idx){
        if(!r || !(r.codigo || r.desc)) return;
        var k = clave(r.codigo) || ('d:' + _txt(r.desc, 40).toLowerCase());
        if(!m[k]){ m[k] = {clave: k, codigo: _txt(r.codigo, 40), desc: _txt(r.desc, 120), total: 0, hechos: 0, pedidos: []}; orden.push(k); }
        var c = _cant(r), h = _hecho(r);
        m[k].total += c; m[k].hechos += h;
        m[k].pedidos.push({id: s.id, nombre: _txt(s.name, 40), idx: idx, cant: c, n: h, falta: !!(r.alistado && r.alistado.falta)});
      });
    });
    return orden.map(function(k){ return m[k]; }).sort(function(a, b){ return (a.hechos >= a.total) - (b.hechos >= b.total) || b.total - a.total; });
  }

  function sumarProducto(S, k, via, ahora){
    var g = porProducto(S).find(function(x){ return x.clave === k; });
    if(!g) return null;
    var p = g.pedidos.find(function(x){ return !x.falta && x.n < x.cant; });
    if(!p) return {lleno: true};
    var s = ((S && S.shipments) || []).find(function(x){ return x.id === p.id; });
    var r = marcar(s, p.idx, p.n + 1, via, ahora);
    return {pedido: s, idx: p.idx, r: r};
  }

  function resolverEscaneo(ean, mapa, lista){
    var codigo = mapa && mapa['e' + ean];
    if(!codigo) return {tipo: 'desconocido'};
    var idx = -1;
    (lista || []).forEach(function(r, i){ if(idx < 0 && r && clave(r.codigo) === clave(codigo) && !(r.alistado && r.alistado.falta) && _hecho(r) < _cant(r)) idx = i; });
    if(idx >= 0) return {tipo: 'ok', idx: idx, codigo: codigo};
    var esta = (lista || []).some(function(r){ return r && clave(r.codigo) === clave(codigo); });
    return {tipo: esta ? 'completo' : 'otro', codigo: codigo};
  }

  function resumen(s){
    var vias = {};
    items(s).forEach(function(r){ var v = (r.alistado && r.alistado.vias) || {}; Object.keys(v).forEach(function(k){ vias[k] = (vias[k] || 0) + v[k]; }); });
    var nombres = {barras: 'escaneadas', etiqueta: 'por etiqueta', toque: 'a mano'};
    var p = progreso(s);
    return p.hechos + ' unidades (' + Object.keys(vias).map(function(k){ return vias[k] + ' ' + (nombres[k] || k); }).join(', ') + ')';
  }

  var _mapa = null;
  async function mapa(){
    if(_mapa) return _mapa;
    try{ _mapa = global._fbEanLeer ? await global._fbEanLeer() : {}; }catch(e){ _mapa = {}; }
    return _mapa;
  }
  async function aprender(ean, codigo){
    var m = await mapa();
    m['e' + ean] = String(codigo).toUpperCase();
    if(global._fbEanGuardar) await global._fbEanGuardar(ean, String(codigo).toUpperCase());
    return m;
  }

  var ESTILOS = '.als-hoja{position:fixed;inset:0;z-index:9988;display:none;background:var(--fondo);color:var(--texto);overflow:auto}.als-hoja.on{display:block}.als-cuerpo{max-width:640px;margin:0 auto;padding:12px 14px 90px}.als-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;position:sticky;top:0;background:var(--fondo);padding:6px 0 10px;z-index:2}.als-x{min-width:40px;min-height:40px;border-radius:10px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit;font-size:15px}.als-tabs{display:flex;gap:6px;margin-bottom:10px}.als-tab{flex:1;min-height:40px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:13px;font-weight:700;cursor:pointer}.als-tab[aria-selected="true"]{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.als-ped{width:100%;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;text-align:left;border:1px solid var(--borde-fuerte);border-radius:12px;padding:12px;margin-bottom:8px;background:var(--superficie);color:var(--texto);font:inherit;cursor:pointer}.als-barra{grid-column:1/-1;height:6px;border-radius:3px;background:var(--borde);overflow:hidden}.als-barra i{display:block;height:100%;background:var(--green)}.als-acc{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 12px}.als-big{min-height:52px;border-radius:12px;border:none;background:var(--accion);color:var(--sobre-accion);font:inherit;font-size:14px;font-weight:700;cursor:pointer}.als-big.sec{background:transparent;border:1px solid var(--borde-fuerte);color:var(--texto)}.als-it{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center;border:1px solid var(--borde);border-radius:12px;padding:10px 12px;margin-bottom:8px;background:var(--superficie)}.als-it.ok{border-color:var(--green);background:color-mix(in srgb,var(--green) 10%,var(--superficie))}.als-it.mal{border-color:var(--red);background:color-mix(in srgb,var(--red) 8%,var(--superficie))}.als-it b{font-size:14px}.als-it small{display:block;font-size:12px;color:var(--text2)}.als-n{display:flex;align-items:center;gap:6px}.als-n button{min-width:44px;min-height:44px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:16px;cursor:pointer}.als-n .si{background:var(--green);border-color:transparent;color:var(--sobre-accion)}.als-cnt{font-size:15px;font-weight:800;font-variant-numeric:tabular-nums;min-width:44px;text-align:center}.als-fin{position:fixed;left:0;right:0;bottom:0;padding:12px 14px calc(12px + env(safe-area-inset-bottom));background:var(--superficie);border-top:1px solid var(--borde-fuerte)}.als-fin .als-big{width:100%;max-width:640px;display:block;margin:0 auto}.als-cam{position:fixed;inset:0;z-index:9995;background:var(--negro);display:none;flex-direction:column}.als-cam.on{display:flex}.als-cam video{flex:1;width:100%;object-fit:cover}.als-cam-bar{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;padding:12px;background:var(--superficie)}.als-cam-msg{padding:10px 12px;background:var(--superficie);color:var(--texto);font-size:13px;min-height:20px}.als-elegir{display:grid;gap:6px;padding:12px;background:var(--superficie);max-height:45vh;overflow:auto}.als-elegir button{text-align:left;min-height:44px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:13px;padding:6px 10px;cursor:pointer}.als-menu{display:flex;gap:6px;margin-top:6px}.als-menu button{min-height:36px;padding:0 10px;border-radius:8px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;cursor:pointer}.als-vacio{color:var(--text2);font-size:13px;padding:14px 0}';

  var _v = {menu: -1, tab: 'pedido', id: '', cam: null, buscando: false, ultimo: '', pendienteEan: ''};
  function _el(id){ return global.document.getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _vibrar(p){ try{ if(global.navigator.vibrate) global.navigator.vibrate(p); }catch(e){} }
  function _pedido(id){ return ((global.S && global.S.shipments) || []).find(function(x){ return x.id === id; }) || null; }
  function _guardar(s){ if(typeof global.save === 'function') global.save(s.id); }

  function listaHtml(S){
    var l = pedidosPorAlistar(S);
    if(!l.length) return '<div class="als-vacio">No hay pedidos en POR ALISTAR.</div>';
    return l.map(function(s){
      var p = progreso(s), pc = p.total ? Math.round(p.hechos / p.total * 100) : 0;
      return '<button type="button" class="als-ped" data-ped="' + _esc(s.id) + '"><b>' + _esc(s.name) + '</b><span>' + (p.total ? p.hechos + '/' + p.total : 'sin productos') + (p.faltas ? ' · ⚠️ ' + p.faltas : '') + (p.completo ? ' ✅' : '') + '</span>' +
        '<small>' + _esc([s.courier, items(s).length + ' productos'].filter(Boolean).join(' · ')) + '</small><span></span><span class="als-barra"><i style="width:' + pc + '%"></i></span></button>';
    }).join('');
  }

  function detalleHtml(s){
    var l = s.cotizItems || [];
    if(!items(s).length) return '<div class="als-vacio">Este pedido no tiene productos. Ábrelo con 🧾 Cotización para jalarlos del comprobante.</div>';
    var h = '<div class="als-acc"><button type="button" class="als-big" data-cam="barras">📷 Escanear</button><button type="button" class="als-big sec" data-cam="etiqueta">🔤 Leer etiqueta</button></div>';
    h += l.map(function(r, i){
      if(!r || !(r.codigo || r.desc)) return '';
      var c = _cant(r), n = _hecho(r), mal = r.alistado && r.alistado.falta;
      return '<div class="als-it' + (mal ? ' mal' : n >= c ? ' ok' : '') + '"><div><b>' + _esc(r.codigo || '—') + '</b>' + (r.rama ? ' <small style="display:inline">va con ' + _esc(r.de) + '</small>' : '') +
        '<small>' + _esc(_txt(r.desc, 90)) + '</small>' + (mal ? '<small>⚠️ ' + (mal === 'danado' ? 'Dañado' : 'Falta') + ': vuelve al pedido a proveedores</small>' : '') +
        (_v.menu === i ? '<span class="als-menu"><button type="button" data-tipo="falta:' + i + '">Falta</button><button type="button" data-tipo="danado:' + i + '">Dañado</button><button type="button" data-tipo="no:' + i + '">Cancelar</button></span>' : '') + '</div>' +
        '<div class="als-n">' + (mal ? '<button type="button" data-des="' + i + '" aria-label="Quitar la marca de falta" title="Quitar la marca de falta">↺</button>' :
          '<button type="button" data-falta="' + i + '" aria-label="Falta o dañado" title="Falta o dañado">⚠️</button><span class="als-cnt">' + n + '/' + c + '</span>' +
          '<button type="button" class="' + (n >= c ? '' : 'si') + '" data-mas="' + i + '" aria-label="Marcar una unidad" title="Marcar una unidad"' + (n >= c ? ' disabled' : '') + '>✓</button>') + '</div></div>';
    }).join('');
    var p = progreso(s);
    h += '<div class="als-fin">' + (p.completo ? '<button type="button" class="als-big" data-listo="1">✅ Pasar a ALISTADO</button>' :
      '<button type="button" class="als-big sec" disabled>' + p.hechos + ' de ' + p.total + ' alistados' + (p.faltas ? ' · ' + p.faltas + ' con falta' : '') + '</button>') + '</div>';
    return h;
  }

  function productosHtml(S){
    var g = porProducto(S);
    if(!g.length) return '<div class="als-vacio">No hay productos por alistar.</div>';
    return '<div class="als-acc"><button type="button" class="als-big" data-cam="barras">📷 Escanear</button><button type="button" class="als-big sec" data-cam="etiqueta">🔤 Leer etiqueta</button></div>' + g.map(function(x){
      var ok = x.hechos >= x.total;
      return '<div class="als-it' + (ok ? ' ok' : '') + '"><div><b>' + _esc(x.codigo || '—') + '</b><small>' + _esc(_txt(x.desc, 80)) + '</small><small>' +
        _esc(x.pedidos.map(function(p){ return p.cant + ' para ' + p.nombre + (p.falta ? ' (falta)' : ''); }).join(' · ')) + '</small></div>' +
        '<div class="als-n"><span class="als-cnt">' + x.hechos + '/' + x.total + '</span><button type="button" class="' + (ok ? '' : 'si') + '" data-prod="' + _esc(x.clave) + '" aria-label="Marcar una unidad" title="Marcar una unidad"' + (ok ? ' disabled' : '') + '>✓</button></div></div>';
    }).join('');
  }

  function pintar(){
    var box = _el('alsCuerpo'); if(!box) return;
    Array.prototype.forEach.call(global.document.querySelectorAll('.als-tab'), function(b){ b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === _v.tab)); });
    var t = _el('alsTitulo');
    if(_v.id){
      var s = _pedido(_v.id);
      if(!s){ _v.id = ''; return pintar(); }
      if(t) t.textContent = '📋 ' + s.name;
      box.innerHTML = detalleHtml(s);
    } else {
      if(t) t.textContent = '📋 Alistar';
      box.innerHTML = _v.tab === 'pedido' ? listaHtml(global.S) : productosHtml(global.S);
    }
  }

  function _sumar(s, idx, via){
    var r = s.cotizItems[idx];
    var res = marcar(s, idx, _hecho(r) + 1, via);
    if(!res) return null;
    _guardar(s);
    _vibrar(30);
    if(progreso(s).completo){ _toast('✅ ' + (s.name || 'Pedido') + ' completo'); _vibrar([40, 60, 40]); }
    return res;
  }

  function pasarAListado(s){
    var antes = s.status;
    s.status = 'ALISTADO';
    if(global._histAgregar) global._histAgregar(s, 'alistado', resumen(s));
    _guardar(s);
    if(typeof global.render === 'function') global.render();
    var txt = (s.name || 'Pedido') + ' pasó a ALISTADO';
    if(global.SiguientePaso && global.SiguientePaso.ofrecerDeshacer){
      global.SiguientePaso.ofrecerDeshacer(txt, function(){ s.status = antes; _guardar(s); if(typeof global.render === 'function') global.render(); pintar(); });
    } else _toast('✅ ' + txt);
    _v.id = '';
    pintar();
  }

  function _actuales(){
    if(_v.id){ var s = _pedido(_v.id); return s ? [{s: s, l: s.cotizItems || []}] : []; }
    return pedidosPorAlistar(global.S).map(function(s){ return {s: s, l: s.cotizItems || []}; });
  }

  async function alEscanear(ean, via){
    var m = await mapa();
    var lista = _actuales();
    for(var i = 0; i < lista.length; i++){
      var r = resolverEscaneo(ean, m, lista[i].l);
      if(r.tipo === 'ok'){ _sumar(lista[i].s, r.idx, via || 'barras'); _camMsg('✅ ' + r.codigo + ' · ' + lista[i].s.name); pintar(); return r; }
    }
    var cod = m['e' + ean];
    if(cod){
      var esta = lista.some(function(x){ return x.l.some(function(it){ return it && clave(it.codigo) === clave(cod); }); });
      _vibrar([120, 60, 120]);
      _camMsg(esta ? '✔️ ' + cod + ' ya está completo' : '⛔ ' + cod + ' no va en ' + (_v.id ? 'este pedido' : 'ningún pedido por alistar'));
      return {tipo: esta ? 'completo' : 'otro', codigo: cod};
    }
    _v.pendienteEan = ean;
    _mostrarElegir(ean);
    return {tipo: 'desconocido'};
  }

  function _opciones(){
    var out = [];
    _actuales().forEach(function(x){ x.l.forEach(function(r, i){ if(r && r.codigo && !(r.alistado && r.alistado.falta) && _hecho(r) < _cant(r)) out.push({s: x.s, idx: i, r: r}); }); });
    return out;
  }

  function _mostrarElegir(ean){
    var box = _el('alsElegir'); if(!box) return;
    var ops = _opciones();
    _vibrar(60);
    box.style.display = '';
    box.innerHTML = '<div><b>Código de barras nuevo ' + _esc(ean) + '</b>: ¿qué producto es? (se recordará para siempre)</div>' +
      ops.map(function(o, k){ return '<button type="button" data-elegir="' + k + '"><b>' + _esc(o.r.codigo) + '</b> ' + _esc(_txt(o.r.desc, 50)) + (_v.id ? '' : ' · ' + _esc(o.s.name)) + '</button>'; }).join('') +
      '<button type="button" data-elegir="-1">Ninguno / cancelar</button>';
    box._ops = ops;
  }

  async function _elegido(k){
    var box = _el('alsElegir');
    var ops = (box && box._ops) || [];
    if(box){ box.style.display = 'none'; box.innerHTML = ''; }
    var ean = _v.pendienteEan; _v.pendienteEan = '';
    if(k < 0 || !ops[k] || !ean) return;
    try{ await aprender(ean, ops[k].r.codigo); }catch(e){ _toast('⚠️ No se pudo guardar el código de barras'); }
    _sumar(ops[k].s, ops[k].idx, 'barras');
    _camMsg('✅ Aprendido: ' + ean + ' = ' + ops[k].r.codigo);
    pintar();
  }

  function _camMsg(t){ var m = _el('alsCamMsg'); if(m) m.textContent = t; }

  function _cargarZXing(){
    if(global.ZXing) return Promise.resolve(global.ZXing);
    return new Promise(function(ok, mal){ var sc = global.document.createElement('script'); sc.src = ZXING; sc.onload = function(){ global.ZXing ? ok(global.ZXing) : mal(new Error('zxing')); }; sc.onerror = function(){ mal(new Error('zxing')); }; global.document.head.appendChild(sc); });
  }

  async function abrirCamara(modo){
    var c = _el('alsCam'); if(!c) return;
    c.classList.add('on');
    _camMsg(modo === 'etiqueta' ? 'Apunta al código escrito (ej. TPBXS101) y toca «Leer etiqueta».' : 'Apunta al código de barras de la caja.');
    var video = _el('alsVideo');
    try{
      var st = await global.navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment', width: {ideal: 1280}}, audio: false});
      _v.cam = st; video.srcObject = st; await video.play();
    }catch(e){ _camMsg('⚠️ No se pudo abrir la cámara: revisa el permiso del navegador.'); return; }
    if(modo !== 'barras') return;
    _v.buscando = true;
    if('BarcodeDetector' in global){
      var det = new global.BarcodeDetector({formats: FORMATOS});
      var paso = async function(){
        if(!_v.buscando) return;
        try{
          var r = await det.detect(video);
          if(r && r[0] && r[0].rawValue && r[0].rawValue !== _v.ultimo){ _v.ultimo = r[0].rawValue; setTimeout(function(){ _v.ultimo = ''; }, 2500); await alEscanear(r[0].rawValue, 'barras'); }
        }catch(e){}
        setTimeout(paso, 250);
      };
      paso();
    } else {
      try{
        var Z = await _cargarZXing();
        _v.lector = new Z.BrowserMultiFormatReader();
        _v.lector.decodeFromVideoElementContinuously(video, function(res){
          if(res && res.text && res.text !== _v.ultimo){ _v.ultimo = res.text; setTimeout(function(){ _v.ultimo = ''; }, 2500); alEscanear(res.text, 'barras'); }
        });
      }catch(e){ _camMsg('⚠️ Este navegador no lee códigos de barras. Usa «Leer etiqueta» o márcalos a mano.'); }
    }
  }

  function cerrarCamara(){
    _v.buscando = false;
    try{ if(_v.lector) _v.lector.reset(); }catch(e){}
    _v.lector = null;
    if(_v.cam){ _v.cam.getTracks().forEach(function(t){ t.stop(); }); _v.cam = null; }
    var c = _el('alsCam'); if(c) c.classList.remove('on');
    var b = _el('alsElegir'); if(b){ b.style.display = 'none'; b.innerHTML = ''; }
  }

  function foto(video){
    var w = video.videoWidth || 1280, h = video.videoHeight || 720, k = Math.min(1, 1280 / Math.max(w, h));
    var cv = global.document.createElement('canvas');
    cv.width = Math.round(w * k); cv.height = Math.round(h * k);
    cv.getContext('2d').drawImage(video, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.75).split(',')[1];
  }

  var MOTIVOS = {VISION_APAGADA: 'Google Cloud Vision no está activado en tu proyecto', TOPE_DIA: 'se llegó al tope de lecturas de hoy (súbelo en Configuración → 🛡 Seguridad)', IMAGEN_GRANDE: 'la foto es muy pesada', SIN_PERMISO_NUBE: 'el servidor no tiene permiso para Vision'};

  async function leerEtiqueta(){
    var video = _el('alsVideo');
    if(!video || !video.videoWidth){ _camMsg('⚠️ La cámara todavía no está lista'); return null; }
    var codigos = _opciones().map(function(o){ return o.r.codigo; });
    if(!codigos.length){ _camMsg('No queda nada por alistar aquí'); return null; }
    _camMsg('⏳ Leyendo la etiqueta…');
    var r;
    try{ r = await global.Shalom.leerEtiqueta(foto(video), codigos); }catch(e){ r = {ok: false, motivo: 'SIN_RED'}; }
    if(!r || !r.ok){ _camMsg('⚠️ No se pudo leer: ' + (MOTIVOS[r && r.motivo] || 'intenta de nuevo')); _vibrar([120, 60, 120]); return r; }
    if(!r.codigo){ _camMsg('🔍 No encontré un código de este pedido en la foto' + (r.leido ? '' : '. Acércate al texto del código.')); _vibrar(80); return r; }
    var op = _opciones().find(function(o){ return clave(o.r.codigo) === clave(r.codigo); });
    if(op){
      _sumar(op.s, op.idx, 'etiqueta');
      var ean = (r.eans || [])[0];
      if(ean){ try{ await aprender(ean, op.r.codigo); }catch(e){} }
      _camMsg('✅ ' + op.r.codigo + (r.leido && clave(r.leido) !== clave(op.r.codigo) ? ' (leí ' + r.leido + ')' : '') + (ean ? ' · código de barras aprendido' : ''));
      pintar();
    }
    return r;
  }

  function _hoja(){
    var h = _el('alsHoja'); if(h) return h;
    if(!_el('alsEstilos')){ var st = global.document.createElement('style'); st.id = 'alsEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st); }
    h = global.document.createElement('div');
    h.id = 'alsHoja'; h.className = 'als-hoja';
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-labelledby', 'alsTitulo');
    h.innerHTML = '<div class="als-cuerpo"><div class="als-cab"><button type="button" class="als-x" id="alsVolver" aria-label="Volver" title="Volver">‹</button><b id="alsTitulo">📋 Alistar</b>' +
      '<button type="button" class="als-x" id="alsCerrar" aria-label="Cerrar" title="Cerrar">✕</button></div>' +
      '<div class="als-tabs" id="alsTabs" role="tablist"><button type="button" class="als-tab" role="tab" data-tab="pedido">Por pedido</button><button type="button" class="als-tab" role="tab" data-tab="producto">Por producto</button></div>' +
      '<div id="alsCuerpo" aria-live="polite"></div></div>' +
      '<div class="als-cam" id="alsCam"><video id="alsVideo" playsinline muted></video><div class="als-elegir" id="alsElegir" style="display:none"></div><div class="als-cam-msg" id="alsCamMsg" aria-live="polite"></div>' +
      '<div class="als-cam-bar"><button type="button" class="als-big sec" id="alsCamCerrar">Listo</button><button type="button" class="als-big" id="alsCamLeer">🔤 Leer etiqueta</button><button type="button" class="als-big sec" id="alsCamBarras">📷 Barras</button></div></div>';
    global.document.body.appendChild(h);
    h.addEventListener('click', function(e){
      var t = e.target.closest ? e.target.closest('[data-tab],[data-ped],[data-mas],[data-falta],[data-des],[data-listo],[data-prod],[data-cam],[data-elegir],[data-tipo]') : null;
      if(!t) return;
      if(t.hasAttribute('data-tab')){ _v.tab = t.getAttribute('data-tab'); _v.id = ''; return pintar(); }
      if(t.hasAttribute('data-ped')){ _v.id = t.getAttribute('data-ped'); return pintar(); }
      if(t.hasAttribute('data-elegir')) return _elegido(Number(t.getAttribute('data-elegir')));
      if(t.hasAttribute('data-cam')) return abrirCamara(t.getAttribute('data-cam'));
      if(t.hasAttribute('data-prod')){ var r = sumarProducto(global.S, t.getAttribute('data-prod'), 'toque'); if(r && r.pedido){ _guardar(r.pedido); _vibrar(30); } return pintar(); }
      var s = _pedido(_v.id); if(!s) return;
      if(t.hasAttribute('data-mas')){ _sumar(s, Number(t.getAttribute('data-mas')), 'toque'); return pintar(); }
      if(t.hasAttribute('data-falta')){ _v.menu = Number(t.getAttribute('data-falta')); return pintar(); }
      if(t.hasAttribute('data-tipo')){ var pt = t.getAttribute('data-tipo').split(':'); _v.menu = -1; if(pt[0] !== 'no') marcarFalta(s, Number(pt[1]), pt[0]); return pintar(); }
      if(t.hasAttribute('data-des')){ var it = s.cotizItems[Number(t.getAttribute('data-des'))]; if(it){ delete it.alistado; _guardar(s); } return pintar(); }
      if(t.hasAttribute('data-listo')) return pasarAListado(s);
    });
    h.addEventListener('keydown', function(e){ if(e.key === 'Escape'){ if(_el('alsCam').classList.contains('on')) cerrarCamara(); else cerrar(); } });
    _el('alsCerrar').onclick = cerrar;
    _el('alsVolver').onclick = function(){ if(_v.id){ _v.id = ''; pintar(); } else cerrar(); };
    _el('alsCamCerrar').onclick = cerrarCamara;
    _el('alsCamLeer').onclick = leerEtiqueta;
    _el('alsCamBarras').onclick = function(){ cerrarCamara(); abrirCamara('barras'); };
    return h;
  }

  function marcarFalta(s, idx, tipo){
    var r = s.cotizItems[idx]; if(!r) return null;
    falta(s, idx, tipo);
    if(global._histAgregar) global._histAgregar(s, 'falta', (r.codigo || '') + (tipo === 'danado' ? ' dañado' : ' falta'));
    _guardar(s);
    if(global.Avisos) global.Avisos.anotar({k: 'falta', i: '⚠️', t: (tipo === 'danado' ? 'Dañado: ' : 'Falta: ') + (r.codigo || '') + ' · ' + (s.name || ''), id: s.id}, {silencio: true});
    return r.alistado;
  }

  function cerrar(){ cerrarCamara(); var h = _el('alsHoja'); if(h) h.classList.remove('on'); }

  function abrir(id){
    _hoja().classList.add('on');
    _v.id = id && _pedido(id) ? id : '';
    pintar();
    mapa();
  }

  global.Alistar = {items: items, pedidosPorAlistar: pedidosPorAlistar, progreso: progreso, marcar: marcar, falta: falta, porProducto: porProducto, sumarProducto: sumarProducto,
    resolverEscaneo: resolverEscaneo, resumen: resumen, marcarFalta: marcarFalta, alEscanear: alEscanear, leerEtiqueta: leerEtiqueta, aprender: aprender, pasarAListado: pasarAListado,
    listaHtml: listaHtml, detalleHtml: detalleHtml, productosHtml: productosHtml, abrir: abrir, cerrar: cerrar, _reiniciar: function(){ _mapa = null; _v.id = ''; }};
})(window);
