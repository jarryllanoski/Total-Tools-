(function(global){
  'use strict';

  var TANDA = 10;
  var TANDA_DE = {comprobante: 5};
  var NOMBRE = {rotulo: 'Rótulos', ticket: 'Tickets', comprobante: 'Comprobantes'};
  var _ocupado = false;

  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _https(u){ return /^https:\/\/[^\s"'<>]+$/.test(String(u || '')) ? String(u) : ''; }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }

  function tandaDe(tipo){ return TANDA_DE[tipo] || TANDA; }

  function partir(ids, tipo){
    var n = tandaDe(tipo);
    var out = [];
    for(var i = 0; i < ids.length; i += n) out.push(ids.slice(i, i + n));
    return out;
  }

  function marcadosDe(courier){
    var lista = typeof global.visibleShipments === 'function' ? global.visibleShipments() : ((global.S && global.S.shipments) || []);
    var sel = global.Seleccion;
    return lista.filter(function(x){
      return x && x.courier === courier && sel && sel.tiene(x.id);
    }).map(function(x){ return x.id; });
  }

  function textoMotivo(r){
    var m = r && r.motivo;
    if(m === 'SIN_GUIAS') return 'Ninguno de los marcados tiene guía de Shalom todavía.';
    if(m === 'SIN_INSTANCIA') return 'Conecta tu cuenta de Shalom Pro en Configuración.';
    if(m === 'PUERTA_CERRADA' || m === 'APAGADA') return 'La puerta a Shalom está cerrada (Configuración).';
    if(m === 'CORTAFUEGOS') return 'La protección de la API bloqueó la consulta.';
    if(global.Shalom && typeof global.Shalom.textoMotivo === 'function') return global.Shalom.textoMotivo(m);
    return 'No se pudo armar el PDF.';
  }

  function _caja(){
    var d = global.document;
    var el = d.getElementById('loteDocsEl');
    if(!el){
      el = d.createElement('div');
      el.id = 'loteDocsEl';
      el.className = 'lote-aviso';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      d.body.appendChild(el);
    }
    return el;
  }

  function pintar(estado){
    var el = _caja();
    var filas = estado.partes.map(function(p, i){
      var t = 'Parte ' + (i + 1) + ' de ' + estado.partes.length + ' · ';
      if(p.estado === 'esperando') return '<li>' + t + 'en espera</li>';
      if(p.estado === 'bajando') return '<li>' + t + 'armando el PDF…</li>';
      if(p.estado === 'listo'){
        var u = _https(p.url);
        var extra = p.fallidos ? ' (' + p.fallidos + ' sin documento)' : '';
        return '<li>' + t + p.guias + ' guía' + (p.guias === 1 ? '' : 's') + extra +
          (u ? ' <a class="lote-abrir" href="' + _esc(u) + '" target="_blank" rel="noopener">Abrir</a>' : '') + '</li>';
      }
      return '<li class="lote-mal">' + t + _esc(p.texto || 'falló') + '</li>';
    }).join('');
    var saltados = estado.sinGuia.length ? '<div class="lote-nota">Sin guía (no van): ' + _esc(estado.sinGuia.slice(0, 6).join(', ')) +
      (estado.sinGuia.length > 6 ? '…' : '') + '</div>' : '';
    el.innerHTML = '<div class="lote-cab"><b>' + _esc(NOMBRE[estado.tipo]) + ' de Shalom</b>' +
      '<button type="button" class="lote-x" aria-label="Cerrar aviso" title="Cerrar aviso">✕</button></div><ul>' + filas + '</ul>' + saltados;
    el.querySelector('.lote-x').onclick = function(){ el.classList.remove('on'); };
    el.classList.add('on');
  }

  async function iniciar(courier, tipo){
    var t = NOMBRE[tipo] ? tipo : 'rotulo';
    if(_ocupado){ _toast('Ya se está armando un PDF, espera a que termine'); return false; }
    var ids = marcadosDe(courier);
    if(!ids.length){ _toast('Marca los pedidos de ' + courier + ' primero'); return false; }
    if(!global.Shalom || typeof global.Shalom.imprimirLote !== 'function'){ _toast('Recarga la página'); return false; }
    _ocupado = true;
    var estado = {tipo: t, sinGuia: [], partes: partir(ids, t).map(function(g){ return {ids: g, estado: 'esperando'}; })};
    pintar(estado);
    try{
      for(var i = 0; i < estado.partes.length; i++){
        var p = estado.partes[i];
        p.estado = 'bajando';
        pintar(estado);
        var r = null;
        try{ r = await global.Shalom.imprimirLote(p.ids, t); }catch(e){ r = {ok: false, motivo: 'SIN_RED'}; }
        if(r && Array.isArray(r.sinGuia)) r.sinGuia.forEach(function(n){ if(estado.sinGuia.indexOf(n) < 0) estado.sinGuia.push(n); });
        if(r && r.ok){
          p.estado = 'listo'; p.url = r.url; p.guias = r.guias || 0;
          p.fallidos = (r.resumen && r.resumen.fallidos) || 0;
        } else {
          p.estado = 'mal'; p.texto = textoMotivo(r);
          if(r && (r.motivo === 'PUERTA_CERRADA' || r.motivo === 'APAGADA')){
            for(var k = i + 1; k < estado.partes.length; k++){ estado.partes[k].estado = 'mal'; estado.partes[k].texto = 'no se pidió'; }
            pintar(estado);
            break;
          }
        }
        pintar(estado);
      }
    } finally {
      _ocupado = false;
    }
    return estado;
  }

  global.LoteDocs = {iniciar: iniciar, partir: partir, marcadosDe: marcadosDe, textoMotivo: textoMotivo, TANDA: TANDA, tandaDe: tandaDe};
})(window);
