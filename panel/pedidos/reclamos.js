(function(global){
  'use strict';

  var _actual = null;
  var MAX_NOTAS = 50;

  function _ov(){
    var ov = document.getElementById('recOv');
    if(!ov){
      ov = document.createElement('div');
      ov.id = 'recOv';
      ov.className = 'rec-ov';
      ov.addEventListener('click', function(e){ if(e.target === ov) cerrar(); });
      document.body.appendChild(ov);
    }
    return ov;
  }

  function _pedido(id){
    return ((global.S && global.S.shipments) || []).find(function(x){ return x && x.id === id; }) || null;
  }

  function _estados(){ return Object.keys((global.Garantia && global.Garantia.ESTADOS) || {}); }
  function _tipo(t){ return (global.Garantia && global.Garantia.TIPOS[t]) || 'Solicitud'; }
  function _motivo(m){ return (global.Garantia && Object.prototype.hasOwnProperty.call(global.Garantia.MOTIVOS, m || '')) ? global.Garantia.MOTIVOS[m] : ''; }

  function comprobanteHtml(c){
    var x = c && typeof c === 'object' ? c : null;
    if(!x) return '<span style="opacity:.6">Sin comprobante</span>';
    if(x.tipo === 'boleta') return '🧾 Boleta ' + escH(x.nro || '');
    if(x.tipo === 'archivo') return '🧾 Está en los documentos del pedido';
    var u = /^https:\/\//.test(String(x.url || '')) ? x.url : '';
    if(!u) return '<span style="opacity:.6">Sin comprobante</span>';
    if(x.tipo === 'foto') return '<a href="' + escU(u) + '" target="_blank" rel="noopener noreferrer"><img class="rec-comp" src="' + escU(u) + '" alt="Comprobante" loading="lazy"></a>';
    return '<a href="' + escU(u) + '" target="_blank" rel="noopener noreferrer">🔗 Abrir comprobante</a>';
  }

  function _fechaLarga(d){
    var x = global.Garantia ? global.Garantia.dia(d) : '';
    return x ? new Date(x + 'T12:00:00').toLocaleDateString('es-PE', {day: 'numeric', month: 'long'}) : '';
  }

  function _solucionTxt(sol){
    var G = global.Garantia;
    return sol && G && Object.prototype.hasOwnProperty.call(G.SOLUCIONES, sol.tipo) ? G.SOLUCIONES[sol.tipo] : '';
  }

  function validar(form){
    var G = global.Garantia;
    if(!G || !Object.prototype.hasOwnProperty.call(G.ESTADOS, form.estado)) return 'Estado no válido';
    if(form.estado === 'RECHAZADO' && !form.respuesta) return 'Explica al cliente por qué no procede';
    if(form.estado === 'RESUELTO' && !G.solucion(form.solucion)) return 'Elige el tipo de solución para cerrar el caso';
    if(form.recibido && !G.dia(form.recibido)) return 'Fecha de recepción no válida';
    if(form.entregado && !G.dia(form.entregado)) return 'Fecha de entrega no válida';
    if(form.recibido && form.entregado && form.entregado < form.recibido) return 'La entrega no puede ser antes de la recepción';
    return '';
  }

  function armar(prev, form, ahoraIso){
    var G = global.Garantia;
    var p = prev || {};
    var hist = G.historial(p.historial);
    if(!hist.length && p.estado) hist = [{estado: p.estado, fecha: p.fecha || ahoraIso}];
    var cambioEstado = form.estado !== p.estado;
    var cambioResp = (form.respuesta || '') !== (p.respuesta || '');
    if(cambioEstado || cambioResp){
      var e = {estado: form.estado, fecha: ahoraIso};
      if(cambioResp && form.respuesta) e.texto = form.respuesta;
      hist = hist.concat([e]).slice(-G.MAX_HISTORIAL);
    }
    var r = Object.assign({}, p, {estado: form.estado, historial: hist});
    var sol = G.solucion(form.solucion);
    if(form.respuesta) r.respuesta = form.respuesta; else delete r.respuesta;
    if(sol) r.solucion = sol; else delete r.solucion;
    if(G.dia(form.recibido)) r.recibido = form.recibido; else delete r.recibido;
    if(G.dia(form.entregado)) r.entregado = form.entregado; else delete r.entregado;
    return r;
  }

  function _historialHtml(h){
    var G = global.Garantia;
    var l = G ? G.historial(h) : [];
    if(!l.length) return '<div class="tgl-s">Sin movimientos todavía.</div>';
    return '<ol class="rec-hist">' + l.slice().reverse().map(function(x){
      var t = Date.parse(x.fecha);
      return '<li><b>' + escH(x.estado) + '</b><small>' + escH(isFinite(t) ? new Date(t).toLocaleString('es-PE') : '') + '</small>'
        + (x.texto ? '<span>' + escH(x.texto) + '</span>' : '') + '</li>';
    }).join('') + '</ol>';
  }

  function _notasHtml(n){
    var l = Array.isArray(n) ? n : [];
    if(!l.length) return '<div class="tgl-s">Sin notas.</div>';
    return l.slice().reverse().map(function(x){
      var t = Date.parse(x && x.fecha);
      return '<div class="rec-nota"><small>' + escH(isFinite(t) ? new Date(t).toLocaleString('es-PE') : '') + '</small>' + escH((x && x.texto) || '') + '</div>';
    }).join('');
  }

  function _pintar(){
    var r = _actual;
    var ov = _ov();
    if(!r){ ov.innerHTML = '<div class="rec-box"><div class="tgl-s">Cargando…</div></div>'; return; }
    var G = global.Garantia;
    var res = r.resumen || {};
    var sol = res.solucion || {};
    var fotos = (r.doc.fotos || []).filter(function(u){ return /^https:\/\/firebasestorage\.googleapis\.com\//.test(String(u || '')); });
    ov.innerHTML = '<div class="rec-box" role="dialog" aria-modal="true" aria-label="Solicitud de garantía">'
      + '<div class="rec-cab"><b>🛡️ ' + escH(_tipo(r.doc.tipo)) + '</b><button type="button" class="rec-x" onclick="Reclamos.cerrar()" aria-label="Cerrar">✕</button></div>'
      + '<div class="rec-dato"><span>Cliente</span>' + escH(r.doc.cliente || '—') + ' · #' + escH(r.doc.codigo || '') + '</div>'
      + (_motivo(r.doc.motivo) ? '<div class="rec-dato"><span>Motivo</span>' + escH(_motivo(r.doc.motivo)) + '</div>' : '')
      + '<div class="rec-dato"><span>Producto</span>' + escH(r.doc.producto || '—') + '</div>'
      + '<div class="rec-dato"><span>Qué pasó</span>' + escH(r.doc.texto || '—') + '</div>'
      + '<div class="rec-dato"><span>Comprobante</span>' + comprobanteHtml(r.doc.comprobante) + '</div>'
      + '<div class="rec-dato"><span>Enviado</span>' + escH(r.doc.creado ? new Date(r.doc.creado).toLocaleString('es-PE') : '—') + '</div>'
      + '<div class="rec-fotos">' + fotos.map(function(u, i){
          return '<a href="' + escU(u) + '" target="_blank" rel="noopener noreferrer"><img src="' + escU(u) + '" alt="Foto ' + (i + 1) + '" loading="lazy"></a>';
        }).join('') + '</div>'
      + '<div class="rec-sec">Gestión</div>'
      + '<label class="rec-lbl">Estado</label>'
      + '<select class="fi" id="recEstado">' + _estados().map(function(e){
          return '<option value="' + escH(e) + '"' + (e === res.estado ? ' selected' : '') + '>' + escH(e) + '</option>';
        }).join('') + '</select>'
      + '<div class="rec-dos"><div><label class="rec-lbl">Solución</label><select class="fi" id="recSol"><option value="">— Sin definir —</option>'
      + Object.keys(G.SOLUCIONES).map(function(k){ return '<option value="' + escH(k) + '"' + (sol.tipo === k ? ' selected' : '') + '>' + escH(G.SOLUCIONES[k]) + '</option>'; }).join('')
      + '</select></div><div><label class="rec-lbl">Costo S/ (opcional)</label><input class="fi" id="recCosto" inputmode="decimal" value="' + escH(sol.costo || '') + '" placeholder="0.00"></div></div>'
      + '<div class="rec-dos"><div><label class="rec-lbl">Recibimos el producto</label><input class="fi" type="date" id="recRecibido" value="' + escH(res.recibido || '') + '"></div>'
      + '<div><label class="rec-lbl">Lo entregamos</label><input class="fi" type="date" id="recEntregado" value="' + escH(res.entregado || '') + '"></div></div>'
      + '<label class="rec-lbl">Respuesta para el cliente (la ve en su seguimiento)</label>'
      + '<textarea class="fi" id="recResp" rows="3" maxlength="300" placeholder="Ej. Trae el producto a tienda con tu boleta y lo cambiamos">' + escH(res.respuesta || '') + '</textarea>'
      + '<div class="rec-btns">'
      + '<button type="button" class="cfg-save" onclick="Reclamos.guardar(this)">💾 Guardar</button>'
      + (r.doc.telefono ? '<button type="button" class="cfg-save rec-wa" onclick="Reclamos.whatsapp()">💬 WhatsApp</button>' : '')
      + '</div>'
      + '<div class="rec-sec">Historial (el cliente lo ve)</div><div id="recHist">' + _historialHtml(res.historial) + '</div>'
      + '<div class="rec-sec">🔒 Notas internas (solo el panel)</div>'
      + '<div id="recNotas">' + _notasHtml(r.doc.notas) + '</div>'
      + '<textarea class="fi" id="recNota" rows="2" maxlength="300" placeholder="Ej. Se envió al servicio técnico de la marca"></textarea>'
      + '<button type="button" class="cfg-save rec-nota-btn" onclick="Reclamos.agregarNota(this)">➕ Agregar nota</button>'
      + '</div>';
  }

  async function abrir(id){
    var s = _pedido(id);
    if(!s || !s.reclamo) return;
    _actual = null;
    var ov = _ov();
    ov.style.display = 'flex';
    _pintar();
    try{
      var doc = global._fbLeerReclamo ? await global._fbLeerReclamo(id) : null;
      if(!doc) throw new Error('no se encontró la solicitud');
      _actual = {id: id, doc: doc, resumen: Object.assign({}, s.reclamo)};
      _pintar();
    }catch(e){
      cerrar();
      toast('⚠️ No se pudo abrir la solicitud: ' + e.message);
    }
  }

  function cerrar(){
    var ov = document.getElementById('recOv');
    if(ov){ ov.style.display = 'none'; ov.innerHTML = ''; }
    _actual = null;
  }

  function _val(id){ var e = document.getElementById(id); return e ? String(e.value || '').trim() : ''; }

  function _leerForm(){
    return {estado: _val('recEstado'), respuesta: _val('recResp').slice(0, 300),
      solucion: {tipo: _val('recSol'), costo: _val('recCosto').replace(',', '.')},
      recibido: _val('recRecibido'), entregado: _val('recEntregado')};
  }

  async function guardar(btn){
    if(!_actual) return;
    var f = _leerForm();
    var err = validar(f);
    if(err){ toast('⚠️ ' + err); return; }
    var s = _pedido(_actual.id);
    if(!s || !s.reclamo) return;
    if(btn) btn.disabled = true;
    try{
      var ahora = new Date().toISOString();
      var nuevo = armar(s.reclamo, f, ahora);
      await global._fbGuardarReclamo(_actual.id, {estado: nuevo.estado, respuesta: nuevo.respuesta || '', solucion: nuevo.solucion || null,
        recibido: nuevo.recibido || '', entregado: nuevo.entregado || '', historial: nuevo.historial, actualizado: ahora});
      await global._fbPatchShipment(_actual.id, {reclamo: nuevo});
      s.reclamo = nuevo;
      _actual.resumen = Object.assign({}, nuevo);
      var h = document.getElementById('recHist');
      if(h) h.innerHTML = _historialHtml(nuevo.historial);
      if(typeof global.render === 'function') global.render();
      toast('✅ Guardado. El cliente lo ve en su seguimiento');
    }catch(e){
      toast('⚠️ No se guardó: ' + e.message);
    }finally{
      if(btn) btn.disabled = false;
    }
  }

  async function agregarNota(btn){
    if(!_actual) return;
    var t = _val('recNota').slice(0, 300);
    if(!t){ toast('Escribe la nota'); return; }
    if(btn) btn.disabled = true;
    try{
      var notas = (Array.isArray(_actual.doc.notas) ? _actual.doc.notas : []).concat([{fecha: new Date().toISOString(), texto: t}]).slice(-MAX_NOTAS);
      await global._fbGuardarReclamo(_actual.id, {notas: notas});
      _actual.doc.notas = notas;
      var n = document.getElementById('recNotas');
      if(n) n.innerHTML = _notasHtml(notas);
      var ta = document.getElementById('recNota');
      if(ta) ta.value = '';
      toast('🔒 Nota guardada');
    }catch(e){
      toast('⚠️ No se guardó la nota: ' + e.message);
    }finally{
      if(btn) btn.disabled = false;
    }
  }

  function mensaje(r, form){
    var G = global.Garantia;
    var nombre = String(r.doc.cliente || '').trim().split(/\s+/)[0] || '';
    var sol = _solucionTxt(G.solucion(form.solucion));
    var c = G.costo(form.solucion && form.solucion.costo);
    var plata = c ? 'S/ ' + (Number.isInteger(c) ? c : c.toFixed(2)) : '';
    var cuerpo = {
      'RECIBIDO': 'Recibimos tu solicitud y la estamos revisando.',
      'EN REVISIÓN': 'Tu producto está en revisión en nuestra área de garantías.' + (_fechaLarga(form.recibido) ? ' Lo recibimos el ' + _fechaLarga(form.recibido) + '.' : ''),
      'APROBADO': '¡Tu solicitud fue aprobada!' + (sol ? ' Solución: ' + sol + '.' : ''),
      'RECHAZADO': 'Tu solicitud no procede.' + (plata ? ' El costo de la reparación es ' + plata + '. ¿Deseas que lo reparemos?' : ''),
      'RESUELTO': 'Tu caso está resuelto.' + (sol ? ' Solución: ' + sol + '.' : '') + (_fechaLarga(form.entregado) ? ' Te entregamos tu producto el ' + _fechaLarga(form.entregado) + '.' : '')
    }[form.estado] || '';
    return 'Hola' + (nombre ? ' ' + nombre : '') + ', te escribimos de Total Tools por tu solicitud de '
      + _tipo(r.doc.tipo).toLowerCase() + ' (' + (r.doc.producto || 'tu producto') + ', pedido #' + (r.doc.codigo || '') + '). '
      + cuerpo + (form.respuesta ? ' ' + form.respuesta : '');
  }

  function whatsapp(){
    if(!_actual) return;
    var tel = String(_actual.doc.telefono || '').replace(/\D/g, '');
    if(!tel) return;
    var url = 'https://wa.me/' + (tel.length === 9 ? '51' + tel : tel) + '?text=' + encodeURIComponent(mensaje(_actual, _leerForm()));
    global.open(url, '_blank', 'noopener');
  }

  global.Reclamos = {abrir: abrir, cerrar: cerrar, guardar: guardar, agregarNota: agregarNota, whatsapp: whatsapp, mensaje: mensaje,
    comprobanteHtml: comprobanteHtml, armar: armar, validar: validar};
})(window);
