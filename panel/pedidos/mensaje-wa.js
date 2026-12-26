(function(global){
  'use strict';

  var PLANTILLAS = {
    'NUEVO PEDIDO': ['Hola {nombre}, recibimos tu pedido{comprobante_de} por {costo}.', 'Te avisamos apenas lo enviemos.', 'Puedes ver su estado aquí: {link}'],
    'EN PROCESO': ['Hola {nombre}, ya estamos preparando tu pedido.', 'Te avisamos cuando salga.', 'Estado de tu pedido: {link}'],
    'POR ALISTAR': ['Hola {nombre}, tu pedido ya está listo y sale por {courier}.', 'Te enviamos los datos del envío apenas lo dejemos.', 'Estado de tu pedido: {link}'],
    'ALISTADO': ['Hola {nombre}, tu pedido ya está embalado y sale por {courier}.', 'Te enviamos los datos del envío apenas lo dejemos.', 'Estado de tu pedido: {link}'],
    'ENVIADO': ['Hola {nombre}, tu pedido ya va en camino por {courier}.', 'Orden: {orden}', 'Código: {codigo}', 'Sigue tu envío aquí: {link}', 'Tu ticket: {ticket}'],
    'LLEGÓ A DESTINO': ['Hola {nombre}, tu pedido llegó a {agencia}.', 'Orden: {orden}', 'Código: {codigo}', '{clave_linea}', 'Tu ticket: {ticket}', 'Estado: {link}'],
    'PENDIENTE DE PAGO': ['Hola {nombre}, tu pedido tiene un saldo pendiente de {saldo}.', 'Apenas confirmemos tu pago te enviamos la clave para recogerlo.', 'Estado de tu pedido: {link}'],
    'FINALIZADO': ['Hola {nombre}, gracias por tu compra.', '¿Nos ayudas calificando cómo te atendimos? {link}']
  };
  var GENERICO = ['Hola {nombre}, te escribimos por tu pedido.', 'Estado de tu pedido: {link}'];

  function _txt(v){ return v == null ? '' : String(v).trim(); }

  function pagado(s){
    var M = global.MontoPedido;
    if(!M || typeof M.de !== 'function') return false;
    var m = M.de(s);
    return !!m && m.tipo !== 'debe';
  }

  function variables(s, linkDe){
    var p = s || {};
    var M = global.MontoPedido;
    var m = M && M.de ? M.de(p) : null;
    var esShalom = /SHALOM/i.test(_txt(p.courier));
    var ok = pagado(p);
    var clave = /^[0-9]{4}$/.test(_txt(p.shalomClave)) ? _txt(p.shalomClave) : '';
    var ticket = p.docGuia && typeof p.docGuia === 'object' && /^https:\/\//.test(_txt(p.docGuia.d)) ? _txt(p.docGuia.d) : '';
    var nro = global.NroComprobante && global.NroComprobante.de ? _txt(global.NroComprobante.de(p)) : '';
    var link = '';
    try{ link = typeof linkDe === 'function' ? _txt(linkDe(p.id)) : ''; }catch(e){ link = ''; }
    return {
      nombre: _txt(p.name).split(/\s+/)[0] ? (_txt(p.name).split(/\s+/)[0].charAt(0).toUpperCase() + _txt(p.name).split(/\s+/)[0].slice(1).toLowerCase()) : '',
      courier: _txt(p.courier),
      costo: M && M.formato && (Number(_txt(p.monto) || _txt(p.cost)) > 0) ? M.formato(_txt(p.monto) || _txt(p.cost)) : '',
      saldo: m && m.tipo === 'debe' ? m.texto : '',
      orden: esShalom ? _txt(p.trackingOrderNumber || p.shalomGuia) : _txt(p.trackingOrderNumber),
      codigo: esShalom ? _txt(p.trackingOrderCode || p.shalomCodigo).toUpperCase() : '',
      clave: ok ? clave : '',
      clave_linea: !esShalom ? '' : (ok ? (clave ? 'Clave de recojo: ' + clave : '') : (m && m.tipo === 'debe' ? 'Saldo pendiente: ' + m.texto + '. Te enviamos la clave apenas confirmemos tu pago.' : '')),
      ticket: ticket,
      agencia: _txt(p.agenciaNombre || p.trackingDestino) || (esShalom ? 'la agencia de Shalom' : 'su destino'),
      comprobante: nro,
      comprobante_de: nro ? ' ' + nro : '',
      link: link
    };
  }

  function llenar(lineas, v){
    return (lineas || []).map(function(l){
      var vacia = false;
      var t = String(l).replace(/\{([a-z_]+)\}/g, function(_, k){
        var x = Object.prototype.hasOwnProperty.call(v, k) ? v[k] : '';
        if(!x && k !== 'comprobante_de') vacia = true;
        return x;
      });
      return vacia ? '' : t;
    }).filter(function(l){ return l.trim(); }).join('\n');
  }

  function predeterminado(s, linkDe){
    var l = PLANTILLAS[_txt(s && s.status)] || GENERICO;
    return llenar(l, variables(s, linkDe));
  }

  function mensaje(s, linkDe){
    var t = (global.S && global.S.msgTemplates && global.S.msgTemplates[s.status]) || [];
    var propio = _txt(t[0]);
    if(propio) return typeof global.fillVars === 'function' ? global.fillVars(propio, s) : propio;
    return predeterminado(s, linkDe);
  }

  function enviado(s){ return !!(s && s.waEnviado && s.waEnviado.st === s.status && s.waEnviado.t); }

  function esPC(){
    try{ return !!(global.matchMedia && global.matchMedia('(hover: hover) and (pointer: fine)').matches); }catch(e){ return false; }
  }

  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function copiar(txt){
    var ok = function(){ if(typeof global.toast === 'function') global.toast('📋 Mensaje copiado: pégalo en WhatsApp'); return true; };
    var cb = global.navigator && global.navigator.clipboard;
    if(cb && cb.writeText) return cb.writeText(txt).then(ok, function(){ return _copiarViejo(txt) && ok(); });
    return Promise.resolve(_copiarViejo(txt) && ok());
  }
  function _copiarViejo(txt){
    try{
      var d = global.document, ta = d.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      d.body.appendChild(ta); ta.select();
      var r = d.execCommand('copy'); ta.remove(); return r;
    }catch(e){ return false; }
  }

  function elegirEnPC(s, txt){
    var d = global.document, viejo = d.getElementById('waPcElegir'); if(viejo) viejo.remove();
    var h = d.createElement('div');
    h.id = 'waPcElegir';
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Enviar mensaje de WhatsApp');
    h.style.cssText = 'position:fixed;inset:0;z-index:9995;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--negro) 55%,transparent);padding:16px';
    h.innerHTML = '<div style="width:min(460px,100%);background:var(--superficie);color:var(--texto);border:1px solid var(--borde-fuerte);border-radius:14px;padding:16px">' +
      '<div style="font-weight:700;font-size:15px;margin-bottom:4px">💬 ' + _esc(s.name || 'Cliente') + '</div><div style="font-size:12px;color:var(--text2);margin-bottom:8px">+51 ' + _esc(s.phone) + '</div>' +
      '<div style="white-space:pre-line;font-size:13px;background:var(--fondo);border:1px solid var(--borde);border-radius:10px;padding:10px;max-height:40vh;overflow:auto">' + _esc(txt) + '</div>' +
      '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button type="button" data-wa="copiar" style="flex:1;min-height:42px;border-radius:10px;border:none;background:var(--accion);color:var(--sobre-accion);font:inherit;font-weight:700;cursor:pointer">📋 Copiar mensaje</button>' +
      '<button type="button" data-wa="abrir" style="flex:1;min-height:42px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-weight:700;cursor:pointer">💬 Abrir WhatsApp</button>' +
      '<button type="button" data-wa="cerrar" aria-label="Cerrar" title="Cerrar" style="min-width:42px;min-height:42px;border-radius:10px;border:1px solid var(--borde);background:transparent;color:var(--texto);font:inherit;cursor:pointer">✕</button></div></div>';
    var cerrar = function(){ h.remove(); d.removeEventListener('keydown', tecla); };
    var tecla = function(e){ if(e.key === 'Escape') cerrar(); };
    d.addEventListener('keydown', tecla);
    h.addEventListener('click', function(e){
      if(e.target === h) return cerrar();
      var b = e.target.closest('[data-wa]'); if(!b) return;
      var a = b.getAttribute('data-wa');
      if(a === 'cerrar') return cerrar();
      if(a === 'copiar') copiar(txt);
      else if(typeof global.waOpen === 'function') global.waOpen(s.phone, txt);
      anotarEnvio(s);
      cerrar();
    });
    d.body.appendChild(h);
    var bc = h.querySelector('[data-wa="copiar"]'); if(bc && bc.focus) bc.focus();
    return h;
  }

  function enviar(id, op){
    var s = ((global.S && global.S.shipments) || []).find(function(x){ return x.id === id; });
    if(!s){ if(typeof global.toast === 'function') global.toast('⚠️ Ese pedido ya no está en la lista'); return null; }
    if(!_txt(s.phone)){ if(typeof global.toast === 'function') global.toast('⚠️ Este pedido no tiene teléfono'); return null; }
    var txt = mensaje(s, global.linkSeguimientoDe);
    if(!(op && op.directo) && esPC()){ elegirEnPC(s, txt); return txt; }
    if(typeof global.waOpen === 'function') global.waOpen(s.phone, txt);
    anotarEnvio(s);
    return txt;
  }

  function anotarEnvio(s){
    var ahora = Date.now();
    s.waEnviado = {st: s.status, t: ahora};
    if(global._histAgregar) global._histAgregar(s, 'whatsapp', s.status, ahora);
    if(typeof global.save === 'function') global.save(s.id);
    if(typeof global.render === 'function') global.render();
    if(global.Avisos) global.Avisos.anotar({k: 'whatsapp', i: '💬', t: 'WhatsApp a ' + (s.name || 'cliente') + ' (' + s.status + ')', id: s.id}, {silencio: true});
  }

  global.MensajeWA = {PLANTILLAS: PLANTILLAS, pagado: pagado, variables: variables, llenar: llenar, predeterminado: predeterminado, mensaje: mensaje, enviado: enviado, enviar: enviar, esPC: esPC, copiar: copiar, elegirEnPC: elegirEnPC, anotarEnvio: anotarEnvio};
})(window);
