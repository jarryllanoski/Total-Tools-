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

  function enviar(id){
    var s = ((global.S && global.S.shipments) || []).find(function(x){ return x.id === id; });
    if(!s){ if(typeof global.toast === 'function') global.toast('⚠️ Ese pedido ya no está en la lista'); return null; }
    if(!_txt(s.phone)){ if(typeof global.toast === 'function') global.toast('⚠️ Este pedido no tiene teléfono'); return null; }
    var txt = mensaje(s, global.linkSeguimientoDe);
    if(typeof global.waOpen === 'function') global.waOpen(s.phone, txt);
    var ahora = Date.now();
    s.waEnviado = {st: s.status, t: ahora};
    if(global._histAgregar) global._histAgregar(s, 'whatsapp', s.status, ahora);
    if(typeof global.save === 'function') global.save(s.id);
    if(typeof global.render === 'function') global.render();
    if(global.Avisos) global.Avisos.anotar({k: 'whatsapp', i: '💬', t: 'WhatsApp a ' + (s.name || 'cliente') + ' (' + s.status + ')', id: s.id}, {silencio: true});
    return txt;
  }

  global.MensajeWA = {PLANTILLAS: PLANTILLAS, pagado: pagado, variables: variables, llenar: llenar, predeterminado: predeterminado, mensaje: mensaje, enviado: enviado, enviar: enviar};
})(window);
