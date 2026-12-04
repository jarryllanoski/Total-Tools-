(function(global){
'use strict';

function _injectCSS(){
  if(document.getElementById('dashCSS')) return;
  var s = document.createElement('style');
  s.id = 'dashCSS';
  s.textContent = [
    '#dashOv{display:none;position:fixed;inset:0;background:rgba(0,0,0,.93);z-index:850;overflow-y:auto;-webkit-overflow-scrolling:touch}',
    '#dashOv.open{display:block}',
    '#dashSheet{max-width:480px;margin:0 auto;padding:16px 16px 48px}',
    '.dash-hdr{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid var(--bg3)}',
    '.dash-ttl{font-family:Syne,sans-serif;font-size:20px;font-weight:900;color:var(--text);letter-spacing:-.3px}',
    '.dash-sub{font-size:10px;color:var(--text2);margin-top:3px}',
    '.dash-close{background:none;border:1px solid var(--bd);border-radius:8px;color:var(--text2);font-size:12px;padding:6px 14px;cursor:pointer;font-family:inherit;flex-shrink:0;margin-top:2px}',
    '.dash-sec{margin-bottom:14px;background:var(--bg2);border:1px solid var(--bg3);border-radius:14px;padding:14px}',
    '.dash-sec-ttl{font-size:9px;font-weight:700;color:var(--text2);letter-spacing:1.2px;text-transform:uppercase;margin-bottom:12px}',
    '.dash-grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.dash-kpi{background:var(--bg);border:1px solid var(--bg3);border-radius:10px;padding:11px 12px}',
    '.dash-kpi-n{font-size:21px;font-weight:900;line-height:1;margin-bottom:3px}',
    '.dash-kpi-l{font-size:10px;color:var(--text2);line-height:1.4}',
    '.c-green{color:var(--green)}.c-blue{color:var(--blue)}.c-orange{color:var(--amber)}.c-red{color:var(--red)}.c-purple{color:var(--purple)}',
    '.dash-bar-row{display:flex;align-items:center;gap:8px;margin-bottom:7px}',
    '.dash-bar-row:last-child{margin-bottom:0}',
    '.dash-bar-lbl{font-size:11px;color:var(--text);width:110px;flex-shrink:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.dash-bar-wrap{flex:1;background:var(--bg);border-radius:4px;height:12px;overflow:hidden}',
    '.dash-bar-fill{height:100%;border-radius:4px}',
    '.dash-bar-val{font-size:11px;color:var(--text2);min-width:24px;text-align:right;flex-shrink:0}',
    '.dash-rank{display:flex;align-items:center;gap:10px;padding:8px 0;border-bottom:1px solid var(--bg3)}',
    '.dash-rank:last-child{border-bottom:none;padding-bottom:0}',
    '.dash-rank-pos{font-size:10px;font-weight:700;color:var(--text2);min-width:18px;text-align:center}',
    '.dash-rank-info{flex:1;min-width:0}',
    '.dash-rank-name{font-size:12px;font-weight:700;color:var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.dash-rank-sub{font-size:10px;color:var(--text2);margin-top:1px}',
    '.dash-rank-cnt{font-size:14px;font-weight:900;color:var(--blue);flex-shrink:0}',
    '.dash-rank-cnt span{font-size:9px;color:var(--text2);font-weight:400}',
    '.dash-time-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.dash-time-cell{background:var(--bg);border-radius:10px;padding:11px;text-align:center}',
    '.dash-time-n{font-size:22px;font-weight:900;color:var(--purple);line-height:1}',
    '.dash-time-l{font-size:10px;color:var(--text2);margin-top:3px}',
    '.dash-alert-row{display:flex;align-items:center;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--bg3)}',
    '.dash-alert-row:last-child{border-bottom:none;padding-bottom:0}',
    '.dash-alert-lbl{font-size:12px;color:var(--text)}',
    '.dash-alert-cnt{font-size:14px;font-weight:900;color:var(--red)}',
    '.dash-alert-ok{font-size:14px;font-weight:900;color:var(--green)}',
    '.dash-empty{font-size:12px;color:var(--text2);text-align:center;padding:8px 0}',
  ].join('');
  document.head.appendChild(s);
}

function _injectOverlay(){
  if(document.getElementById('dashOv')) return;
  var ov = document.createElement('div');
  ov.id = 'dashOv';
  ov.innerHTML = '<div id="dashSheet"></div>';
  ov.addEventListener('click', function(e){ if(e.target===ov) DashBoard.cerrar(); });
  document.body.appendChild(ov);
}

function _esc(str){
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
function _money(n){ return 'S/ '+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); }
function _pct(n,total){ return total>0?Math.round(n/total*100):0; }
function _monthKey(d){ return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'); }
function _weekStart(){
  var d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-d.getDay()); return d;
}
function _extractProvincia(s){
  if(s.ciudadDestino) return s.ciudadDestino.toUpperCase().trim();
  var a=(s.address||'').trim();
  if(a.includes('/')) return a.split('/')[0].trim().toUpperCase();
  return '';
}

var ST_COLORS={
  'NUEVO PEDIDO':'var(--amber)','EN PROCESO':'var(--amber)','POR ALISTAR':'var(--blue)',
  'ALISTADO':'var(--blue)','ENVIADO':'var(--purple)','LLEGÓ A DESTINO':'var(--green)',
  'PENDIENTE DE PAGO':'var(--red)','FINALIZADO':'var(--green)'
};

function _renderBars(items, maxVal, colorFn){
  if(!items.length) return '<div class="dash-empty">Sin datos</div>';
  return items.map(function(it){
    var pct = maxVal>0 ? Math.round(it.count/maxVal*100) : 0;
    var color = colorFn ? colorFn(it.key) : 'var(--blue)';
    return '<div class="dash-bar-row">'+
      '<div class="dash-bar-lbl" title="'+_esc(it.key)+'">'+_esc(it.key)+'</div>'+
      '<div class="dash-bar-wrap"><div class="dash-bar-fill" style="width:'+pct+'%;background:'+color+'"></div></div>'+
      '<div class="dash-bar-val">'+it.count+'</div>'+
    '</div>';
  }).join('');
}

function _compute(){
  var all = (typeof S!=='undefined' && Array.isArray(S.shipments)) ? S.shipments : [];
  var now = new Date();
  var todayStr = now.toISOString().slice(0,10);
  var thisMon  = _monthKey(now);
  var prevDate = new Date(now); prevDate.setMonth(prevDate.getMonth()-1);
  var prevMon  = _monthKey(prevDate);
  var weekSt   = _weekStart();

  var total=0;
  var conCosto=0, sinCosto=0, finalizados=0, pendPago=0, conMonto=0;
  var facturado=0, facturadoMes=0, facturadoPrevMes=0;
  var cobrado=0,   cobradoMes=0,   cobradoPrevMes=0;
  var porCobrar=0, conDeuda=0, cxcListo=0, cxcPorVencer=0, cxcFuturo=0;
  var hoy=0, semana=0, mes=0;
  var statusMap={}, courierMap={}, clientMap={}, provMap={};

  all.forEach(function(s){
    total++;
    var deuda = parseFloat(s.cost)||0;
    var monto = parseFloat(s.monto); if(!(monto>0)) monto = deuda;
    var adel  = parseFloat(s.adelanto)||0;
    var esFin = (s.status==='FINALIZADO');
    if(monto>0) conMonto++;
    if(deuda>0) conCosto++; else sinCosto++;

    var fecha = (s.date||'').slice(0,10);
    var enMes = fecha && fecha.slice(0,7)===thisMon;
    var enPrev= fecha && fecha.slice(0,7)===prevMon;

    facturado += monto;
    if(enMes)  facturadoMes     += monto;
    if(enPrev) facturadoPrevMes += monto;

    var cobradoOrden = esFin ? monto : adel;
    cobrado += cobradoOrden;
    if(enMes)  cobradoMes     += cobradoOrden;
    if(enPrev) cobradoPrevMes += cobradoOrden;

    if(!esFin && deuda>0){
      porCobrar += deuda; conDeuda++;
      if(s.status==='PENDIENTE DE PAGO')                          cxcListo += deuda;
      else if(s.status==='ENVIADO'||s.status==='LLEGÓ A DESTINO') cxcPorVencer += deuda;
      else                                                        cxcFuturo += deuda;
    }

    var refD = s.createdAt ? new Date(s.createdAt) : (fecha ? new Date(fecha+'T12:00:00') : null);
    if(refD && !isNaN(refD)){
      if(refD.toISOString().slice(0,10)===todayStr) hoy++;
      if(refD>=weekSt) semana++;
      if(_monthKey(refD)===thisMon) mes++;
    }

    var st=s.status||'Sin estado';
    statusMap[st]=(statusMap[st]||0)+1;
    if(st==='PENDIENTE DE PAGO') pendPago++;
    if(st==='FINALIZADO') finalizados++;

    var co=s.courier||'Sin courier';
    courierMap[co]=(courierMap[co]||0)+1;

    var ph=(s.phone||'').trim();
    if(ph){
      if(!clientMap[ph]) clientMap[ph]={name:s.name||'—',phone:ph,count:0};
      clientMap[ph].count++;
      if(s.name && clientMap[ph].name==='—') clientMap[ph].name=s.name;
    }

    var prov=_extractProvincia(s);
    if(prov) provMap[prov]=(provMap[prov]||0)+1;
  });

  function sortDesc(map){ return Object.keys(map).map(function(k){return{key:k,count:map[k]};}).sort(function(a,b){return b.count-a.count;}); }

  return {
    total,
    facturado, facturadoMes, facturadoPrevMes,
    cobrado, cobradoMes, cobradoPrevMes,
    porCobrar, conDeuda, cxcListo, cxcPorVencer, cxcFuturo,
    pctCobranza: facturado>0 ? (cobrado/facturado*100) : 0,
    ticketProm: conMonto>0 ? facturado/conMonto : 0,
    conCosto, sinCosto, finalizados, pendPago,
    hoy, semana, mes,
    statusList:  sortDesc(statusMap),
    courierList: sortDesc(courierMap),
    clientList:  Object.values(clientMap).sort(function(a,b){return b.count-a.count;}).slice(0,10),
    provList:    sortDesc(provMap).slice(0,10),
  };
}

function _render(d){
  var facMesDiff = d.facturadoMes - d.facturadoPrevMes;
  var facDiffTxt = (facMesDiff>=0?'+':'')+_money(facMesDiff);
  var facDiffColor = facMesDiff>=0?'var(--green)':'var(--red)';

  var maxSt   = d.statusList.length  ? d.statusList[0].count  : 1;
  var maxCo   = d.courierList.length ? d.courierList[0].count : 1;
  var maxProv = d.provList.length    ? d.provList[0].count    : 1;

  var html = '';

  html += '<div class="dash-hdr">'+
    '<div>'+
      '<div class="dash-ttl">Dashboard</div>'+
      '<div class="dash-sub">'+new Date().toLocaleDateString('es-PE',{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'</div>'+
    '</div>'+
    '<button class="dash-close" onclick="DashBoard.cerrar()">✕ Cerrar</button>'+
  '</div>';

  html += '<div class="dash-sec">'+
    '<div class="dash-sec-ttl">Resumen financiero</div>'+
    '<div class="dash-grid2">'+
      '<div class="dash-kpi"><div class="dash-kpi-n c-blue">'+_money(d.facturado)+'</div><div class="dash-kpi-l">Facturado (ventas)</div></div>'+
      '<div class="dash-kpi"><div class="dash-kpi-n c-green">'+_money(d.cobrado)+'</div><div class="dash-kpi-l">Cobrado</div></div>'+
      '<div class="dash-kpi"><div class="dash-kpi-n c-orange">'+_money(d.porCobrar)+'</div><div class="dash-kpi-l">Por cobrar</div></div>'+
      '<div class="dash-kpi"><div class="dash-kpi-n">'+Math.round(d.pctCobranza)+'%</div><div class="dash-kpi-l">% Cobranza</div></div>'+
    '</div>'+
    '<div style="font-size:10.5px;color:var(--text2);margin-top:8px;line-height:1.6">'+
      'Este mes — Facturado: <b style="color:var(--text)">'+_money(d.facturadoMes)+'</b> <span style="color:'+facDiffColor+'">'+facDiffTxt+'</span> · Cobrado: <b style="color:var(--text)">'+_money(d.cobradoMes)+'</b> · Ticket prom.: <b style="color:var(--text)">'+_money(d.ticketProm)+'</b>'+
    '</div>'+
  '</div>';

  html += '<div class="dash-sec">'+
    '<div class="dash-sec-ttl">Cuentas por cobrar</div>'+
    '<div class="dash-grid2">'+
      '<div class="dash-kpi"><div class="dash-kpi-n c-red">'+_money(d.cxcListo)+'</div><div class="dash-kpi-l">Cobrar ya (pend. de pago)</div></div>'+
      '<div class="dash-kpi"><div class="dash-kpi-n c-orange">'+_money(d.cxcPorVencer)+'</div><div class="dash-kpi-l">En camino</div></div>'+
      '<div class="dash-kpi"><div class="dash-kpi-n">'+_money(d.cxcFuturo)+'</div><div class="dash-kpi-l">En preparación</div></div>'+
      '<div class="dash-kpi"><div class="dash-kpi-n">'+d.conDeuda+'</div><div class="dash-kpi-l">Pedidos con deuda</div></div>'+
    '</div>'+
  '</div>';

  html += '<div class="dash-sec">'+
    '<div class="dash-sec-ttl">Actividad</div>'+
    '<div class="dash-time-grid">'+
      '<div class="dash-time-cell"><div class="dash-time-n">'+d.hoy+'</div><div class="dash-time-l">Hoy</div></div>'+
      '<div class="dash-time-cell"><div class="dash-time-n">'+d.semana+'</div><div class="dash-time-l">Esta semana</div></div>'+
      '<div class="dash-time-cell"><div class="dash-time-n">'+d.mes+'</div><div class="dash-time-l">Este mes</div></div>'+
      '<div class="dash-time-cell"><div class="dash-time-n">'+d.total+'</div><div class="dash-time-l">Total histórico</div></div>'+
    '</div>'+
  '</div>';

  html += '<div class="dash-sec">'+
    '<div class="dash-sec-ttl">Pipeline por estado</div>'+
    _renderBars(d.statusList, maxSt, function(k){ return ST_COLORS[k]||'var(--blue)'; })+
  '</div>';

  html += '<div class="dash-sec">'+
    '<div class="dash-sec-ttl">Por courier / agencia</div>'+
    _renderBars(d.courierList, maxCo, function(){ return 'var(--blue)'; })+
  '</div>';

  html += '<div class="dash-sec">'+
    '<div class="dash-sec-ttl">Top 10 clientes</div>'+
    (d.clientList.length ? d.clientList.map(function(c,i){
      return '<div class="dash-rank">'+
        '<div class="dash-rank-pos">'+(i+1)+'</div>'+
        '<div class="dash-rank-info">'+
          '<div class="dash-rank-name">'+_esc(c.name)+'</div>'+
          '<div class="dash-rank-sub">'+_esc(c.phone)+'</div>'+
        '</div>'+
        '<div class="dash-rank-cnt">'+c.count+' <span>env</span></div>'+
      '</div>';
    }).join('') : '<div class="dash-empty">Sin datos</div>')+
  '</div>';

  html += '<div class="dash-sec">'+
    '<div class="dash-sec-ttl">Top 10 provincias / ciudades</div>'+
    (d.provList.length ?
      _renderBars(d.provList, maxProv, function(){ return 'var(--purple)'; }) :
      '<div class="dash-empty">Las direcciones no tienen formato de provincia</div>')+
  '</div>';

  html += '<div class="dash-sec">'+
    '<div class="dash-sec-ttl">Alertas</div>'+
    '<div class="dash-alert-row"><span class="dash-alert-lbl">Pendientes de pago</span><span class="dash-alert-'+(d.pendPago?'cnt':'ok')+'">'+d.pendPago+'</span></div>'+
    '<div class="dash-alert-row"><span class="dash-alert-lbl">Sin costo asignado</span><span class="dash-alert-'+(d.sinCosto?'cnt':'ok')+'">'+d.sinCosto+'</span></div>'+
    '<div class="dash-alert-row"><span class="dash-alert-lbl">Finalizados acumulados</span><span class="dash-alert-ok">'+d.finalizados+'</span></div>'+
  '</div>';

  document.getElementById('dashSheet').innerHTML = html;
}

var DashBoard = {};

DashBoard.abrir = function(){
  var ov = document.getElementById('dashOv');
  if(!ov) return;
  try {
    var data = _compute();
    _render(data);
    ov.scrollTop = 0;
    ov.classList.add('open');
  } catch(e){
    console.warn('[DashBoard] Error:', e);
    if(typeof window.toast==='function') toast('⚠️ Error al abrir dashboard');
  }
};

DashBoard.cerrar = function(){
  var ov = document.getElementById('dashOv');
  if(ov) ov.classList.remove('open');
};

DashBoard.init = function(){
  _injectCSS();
  _injectOverlay();
};

global.DashBoard = DashBoard;

if(document.readyState!=='complete'){
  document.addEventListener('DOMContentLoaded', DashBoard.init);
} else {
  DashBoard.init();
}

})(window);
