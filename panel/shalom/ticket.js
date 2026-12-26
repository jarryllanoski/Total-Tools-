(function (global) {
  'use strict';

  function _toast(msg) {
    if (typeof global.toast === 'function') global.toast(msg);
  }

  function _getOrderData() {
    var g = '', c = '';
    var elG = document.getElementById('fShalomGuia');
    var elC = document.getElementById('fShalomCodigo');
    if (elG) g = (elG.value || '').trim();
    if (elC) c = (elC.value || '').trim();

    if ((!g || !c) && typeof _editId !== 'undefined' && _editId &&
        global.S && global.S.shipments) {
      var s = global.S.shipments.find(function (x) { return x.id === _editId; });
      if (s) {
        if (!g) g = s.trackingOrderNumber || s.shalomGuia   || '';
        if (!c) c = s.trackingOrderCode   || s.shalomCodigo || '';
      }
    }
    return { orderNumber: String(g).trim(), orderCode: String(c).trim() };
  }

  var TicketModule = {};

  TicketModule.jalar = async function () {
    var data = _getOrderData();
    if (!data.orderNumber) {
      _toast('⚠️ Ingresa la guía de Shalom primero');
      return;
    }

    var id = (typeof _editId !== 'undefined') ? _editId : null;
    if (!id) { _toast('⚠️ Guarda el pedido primero y luego jala el ticket'); return; }
    if (!global.Shalom || typeof global.Shalom.ticket !== 'function') {
      _toast('⚠️ Recarga la página (falta shalom.js)'); return;
    }
    var actual = (typeof _docs !== 'undefined' && _docs) ? _docs.guia : null;
    if (actual && actual.d && typeof global.confirm === 'function' &&
        !global.confirm('Este pedido ya tiene una Guía / Ticket. ¿Reemplazarla por el ticket de Shalom?')) {
      return;
    }
    var btn = document.getElementById('btnJalarTicket');
    var txt = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Jalando ticket…'; }
    try {
      var rt = await global.Shalom.ticket(id, data.orderNumber, 'ticket', data.orderCode);
      if (!rt || !rt.ok || !rt.doc) {
        _toast(TicketModule.textoMotivo(rt));
        return;
      }
      if (typeof _docs !== 'undefined' && _docs) _docs.guia = rt.doc;
      if (typeof global.refreshSlot === 'function') global.refreshSlot('guia');
      var s = global.S && global.S.shipments &&
        global.S.shipments.find(function (x) { return x.id === id; });
      if (s) { s.docGuia = rt.doc; if (global._histAgregar) global._histAgregar(s, 'ticket', 'manual'); }
      if (typeof global.render === 'function') global.render();
      _toast('🧾 Ticket de Shalom guardado ✓');
      if (global.Avisos) global.Avisos.anotar({k: 'ticket', i: '🧾', t: 'Ticket de Shalom: ' + ((s && s.name) || 'Pedido'), id: id}, {reemplazaToast: true});
    } catch (e) {
      _toast('📡 No se pudo conectar — revisa tu internet');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = txt; }
    }
  };

  TicketModule.textoMotivo = function (rt) {
    var m = rt && rt.motivo;
    if (m === 'SIN_DATO') return '⚠️ Revisa la guía (8 o 9 dígitos)' + (rt && rt.detalle ? ': ' + String(rt.detalle).slice(0, 120) : '');
    if (m === 'POR_DEJAR') return '📦 El comprobante sale cuando dejes el paquete en la agencia — después jálalo aquí';
    if (m === 'VENCIDA') return '⏰ Esta guía venció sin dejar el paquete — regístrala de nuevo';
    if (m === 'NO_ENCONTRADO') return '⚠️ Shalom no encontró el ticket de esa guía (también se buscó por su código). Si ya dejaste el paquete, revisa número y código' + (rt && rt.detalle ? '. Shalom dijo: ' + String(rt.detalle).slice(0, 140) : '');
    if (m === 'SIN_SESION') return '🔒 Tu sesión venció — ingresa de nuevo';
    if (m === 'SIN_PERMISO') return '🚫 Tu cuenta no está autorizada';
    if (m === 'SIN_RED') return '📡 Sin conexión con Shalom — intenta en un momento';
    if (m === 'SIN_INSTANCIA') return '🔌 Conecta tu cuenta de Shalom Pro en Config → Conectar';
    if (m === 'SIN_INSTANCIA_VALIDA') return '🔌 La cuenta de Shalom Pro no responde — pulsa Conectar en Config';
    if (m === 'BLOQUEADO') return '🔒 Shalom rechazó la sesión — pulsa Conectar en Config';
    if (m === 'PETICION_INVALIDA') return '⚠️ Shalom rechazó la petición del ticket. Avísame con una foto de este mensaje' + (rt && rt.detalle ? ': ' + String(rt.detalle).slice(0, 120) : '');
    if (m === 'LIMITE') return '⏳ Cuota de Shalom agotada — intenta más tarde';
    if (m === 'PUERTA_CERRADA' || m === 'APAGADA') return '🚪 La puerta a Shalom está cerrada (Config)';
    if (m === 'FORMATO_DESCONOCIDO') return '⚠️ Shalom no devolvió un ticket reconocible' + (rt && rt.detalle ? ' — ' + String(rt.detalle).slice(0, 220) : '');
    return '⚠️ No se pudo jalar el ticket' + (rt && rt.detalle ? ': ' + rt.detalle : '');
  };

  function _pedidoDe(id) {
    return (global.S && global.S.shipments || []).find(function (x) { return x.id === id; }) || null;
  }

  function _abrir(ventana, url) {
    if (ventana && !ventana.closed) {
      try { ventana.opener = null; } catch (e) {}
      ventana.location.href = url;
      return true;
    }
    var w = global.open(url, '_blank');
    if (w) { try { w.opener = null; } catch (e) {} }
    return !!w;
  }

  var DOCS = {
    rotulo: {campo: 'docRotulo', boton: 'btnRotulo', nombre: 'rótulo', bajando: '⏳ Bajando rótulo…', listo: '🏷️ Rótulo listo para imprimir'},
    comprobante: {campo: 'docComprobanteShalom', boton: 'btnComprobanteShalom', nombre: 'comprobante', bajando: '⏳ Bajando comprobante…', listo: '💳 Comprobante de Shalom guardado'}
  };

  async function _docDeLaGuia(tipo) {
    var def = DOCS[tipo];
    var id = (typeof _editId !== 'undefined') ? _editId : null;
    if (!id) { _toast('⚠️ Guarda el pedido primero'); return; }
    var s = _pedidoDe(id);
    var guia = s ? String(s.trackingOrderNumber || s.shalomGuia || '').trim() : '';
    if (!guia) { _toast('⚠️ Este pedido todavía no tiene guía de Shalom guardada'); return; }
    var aviso = '⚠️ Permite las ventanas emergentes para abrir el ' + def.nombre;
    var previo = s[def.campo];
    if (previo && previo.d && String(previo.guia || '') === guia && /^https:\/\//.test(previo.d)) {
      if (!_abrir(null, previo.d)) _toast(aviso);
      return;
    }
    var ventana = null;
    try { ventana = global.open('', '_blank'); } catch (e) { ventana = null; }
    var btn = document.getElementById(def.boton);
    var txt = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.textContent = def.bajando; }
    try {
      var rt = await global.Shalom.ticket(id, guia, tipo);
      if (!rt || !rt.ok || !rt.doc || !/^https:\/\//.test(String(rt.doc.d || ''))) {
        if (ventana) ventana.close();
        _toast(TicketModule.textoMotivo(rt).replace('ticket', def.nombre));
        return;
      }
      s[def.campo] = rt.doc;
      if (!_abrir(ventana, rt.doc.d)) _toast(aviso);
      _toast(def.listo);
    } catch (e) {
      if (ventana) ventana.close();
      _toast('📡 No se pudo conectar — revisa tu internet');
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = txt; }
    }
  }

  var ACEPTADO = /origen|tr[aá]nsito|destino|reparto|entregad|recib|camino/i;
  TicketModule.puedeJalar = function (s, ahora) {
    if (!s) return {ok: false, motivo: 'sin_pedido'};
    if (!String(s.trackingOrderNumber || s.shalomGuia || '').trim()) return {ok: false, motivo: 'sin_guia'};
    if (ACEPTADO.test(String(s.trackingStatus || s.shalomEstado || ''))) return {ok: true};
    var t = Date.parse(String(s.shalomRegistradoEn || ''));
    if (isFinite(t) && (ahora || Date.now()) - t >= 86400000) return {ok: false, motivo: 'vencida'};
    return {ok: false, motivo: 'no_en_shalom'};
  };
  TicketModule.textoNoPuede = function (m) {
    return m === 'vencida' ? '⏰ Venció el plazo de 24 h para dejarlo en Shalom: no hay ticket. Vuelve a registrarlo.' :
      m === 'sin_guia' ? '⚠️ Este pedido no tiene guía de Shalom' :
      '📦 Todavía no está en Shalom: el ticket sale cuando lo dejas en la agencia.';
  };

  TicketModule.desdeTarjeta = async function (id) {
    var s = _pedidoDe(id);
    if (!s) { _toast('⚠️ Pedido no encontrado'); return null; }
    var guia = String(s.trackingOrderNumber || s.shalomGuia || '').trim();
    var codigo = String(s.trackingOrderCode || s.shalomCodigo || '').trim();
    if (!guia) { _toast('⚠️ Este pedido no tiene guía de Shalom'); return null; }
    var pj = TicketModule.puedeJalar(s);
    if (!pj.ok) { _toast(TicketModule.textoNoPuede(pj.motivo)); return {ok: false, motivo: pj.motivo}; }
    var previo = s.docGuia;
    if (previo && previo.d && previo.origen === 'shalom' && (!previo.guia || String(previo.guia) === guia)) {
      _toast('🧾 El ticket de Shalom ya está guardado — míralo en 📎 Documentos');
      return {ok: true, yaEstaba: true};
    }
    if (previo && previo.d && previo.origen !== 'shalom' && typeof global.confirm === 'function' &&
        !global.confirm('Este pedido ya tiene una Guía / Ticket. ¿Reemplazarla por el ticket de Shalom?')) {
      return null;
    }
    if (!global.Shalom || typeof global.Shalom.ticket !== 'function') { _toast('⚠️ Recarga la página'); return null; }
    _toast('⏳ Jalando ticket de Shalom…');
    var rt = null;
    try { rt = await global.Shalom.ticket(id, guia, 'ticket', codigo); } catch (e) { rt = {ok: false, motivo: 'SIN_RED'}; }
    if (!rt || !rt.ok || !rt.doc) {
      _toast(TicketModule.textoMotivo(rt));
      return rt;
    }
    s.docGuia = rt.doc;
    if (typeof global.render === 'function') global.render();
    _toast('🧾 Ticket de Shalom guardado ✓ — míralo en 📎 Documentos');
    return rt;
  };

  TicketModule.rotulo = function () { return _docDeLaGuia('rotulo'); };
  TicketModule.comprobante = function () { return _docDeLaGuia('comprobante'); };

  function _injectBtn() {
    var addBtn = document.getElementById('addBtnGuia');
    if (!addBtn) return;
    if (document.getElementById('btnJalarTicket')) return;

    var b = document.createElement('button');
    b.id          = 'btnJalarTicket';
    b.type        = 'button';
    b.textContent = '🧾 Jalar ticket de Shalom';
    b.style.cssText =
      'width:100%;margin-top:6px;padding:8px;border-radius:8px;cursor:pointer;' +
      'font-family:inherit;font-size:12px;font-weight:700;' +
      'background:color-mix(in srgb,var(--purple) 15%,transparent);border:1px solid color-mix(in srgb,var(--purple) 35%,transparent);color:var(--purple);';
    b.onclick = function () { TicketModule.jalar(); };

    addBtn.parentNode.insertBefore(b, addBtn.nextSibling);

    var r = document.createElement('button');
    r.id = 'btnRotulo';
    r.type = 'button';
    r.className = 'btn-rotulo';
    r.textContent = '🏷️ Rótulo de Shalom (PDF)';
    r.title = 'Abre el rótulo para imprimirlo y pegarlo en el paquete';
    r.onclick = function () { TicketModule.rotulo(); };
    b.parentNode.insertBefore(r, b.nextSibling);

    var c = document.createElement('button');
    c.id = 'btnComprobanteShalom';
    c.type = 'button';
    c.className = 'btn-rotulo';
    c.textContent = '💳 Comprobante de Shalom (PDF)';
    c.title = 'Boleta o factura que Shalom emitió por este envío';
    c.onclick = function () { TicketModule.comprobante(); };
    r.parentNode.insertBefore(c, r.nextSibling);
  }

  function _patchOpenForm() {
    if (typeof global.openForm !== 'function') return false;
    var _orig = global.openForm;
    global.openForm = function () {
      var ret = _orig.apply(this, arguments);
      setTimeout(_injectBtn, 30);
      return ret;
    };
    return true;
  }

  TicketModule.init = function () {
    var attempts = 0;
    function tryPatch() {
      var ok = _patchOpenForm();
      _injectBtn();
      if (!ok && attempts < 30) {
        attempts++;
        setTimeout(tryPatch, 200);
      } else {
      }
    }
    setTimeout(tryPatch, 500);
  };

  global.TicketModule = TicketModule;

  if (document.readyState !== 'complete') {
    document.addEventListener('DOMContentLoaded', TicketModule.init);
  } else {
    TicketModule.init();
  }

})(window);
