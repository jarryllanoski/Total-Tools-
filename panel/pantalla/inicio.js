function pintarEncabezado(){
  const cfg = (window.S && S.config) || {};
  document.title = (cfg.name ? cfg.name + ' · ' : '') + 'Panel';
}
window.pintarEncabezado = pintarEncabezado;

window.addEventListener('tt:aviso', function(e){ if(e && e.detail) toast(e.detail); });
window.addEventListener('tt:nube-sincronizada', function(){
  if(window.pintarEncabezado) pintarEncabezado();
  render();
  renderChips();
  if(typeof _liberarPantallasNube === 'function') _liberarPantallasNube();
  toast('☁️ Datos sincronizados');
});
window.addEventListener('tt:nube-lista', function(){
  if(typeof _liberarPantallasNube === 'function') _liberarPantallasNube();
});
window._pantallaLista = true;
(window._avisosPendientes || []).splice(0).forEach(function(a){
  try{ window.dispatchEvent(new CustomEvent(a[0], {detail: a[1]})); }catch(_){}
});

function _arrancarNube(){
if(window._fbReady) {
  _initFirebase();
} else {
  setTimeout(_initFirebase, 500);
}
}
if(window._copiaEnIdb && window.CopiaLocal){
  CopiaLocal.leer().then(function(c){
    if(c && typeof c === 'object' && !window._nubeLista){
      Object.keys(c).forEach(function(k){ S[k] = c[k]; });
      S.labels = [...FIXED_LABELS, ..._sinRepetir((S.labels||[]).filter(function(l){ return !FIXED_LABELS.includes(l); }))];
      try{ pintarEncabezado(); render(); renderChips(); }catch(_){}
    }
  }).then(_arrancarNube, _arrancarNube);
} else {
  _arrancarNube();
}

window.addEventListener('tt:config-cambiada', function(){
  try{
    renderChips();
    if(typeof loadCfgUI==='function' && document.querySelector('#page-configurar.active')) loadCfgUI();
    if(typeof recRender==='function' && document.querySelector('#page-recursos.active')) recRender();
  }catch(_){}
});

pintarEncabezado();
renderChips();
render();
function abrirDashboard(){
  if(window.DashBoard){ DashBoard.abrir(); return; }
  if(window.Shalom && Shalom.modulo) Shalom.modulo('dashboard').then(function(){ DashBoard.abrir(); }, function(){ toast('⚠️ Revisa tu conexión'); });
}
window.abrirDashboard = abrirDashboard;
(function(){
  var _t=0, _espera=null;
  var logo=document.getElementById('hdrLogo');
  if(logo) logo.addEventListener('click',function(){
    var now=Date.now();
    if(now-_t<380){ clearTimeout(_espera); _t=0; abrirDashboard(); return; }
    _t=now;
    _espera=setTimeout(function(){
      openOverlay('excelOverlay');
      if(window.Respaldo) Respaldo.refrescarFecha();
      if(typeof pintarSync==='function') pintarSync();
    },300);
  });
})();
