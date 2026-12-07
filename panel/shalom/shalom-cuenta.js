
let _cuenta = {estado: 'mirando'};
let _cuentaPedida = false;
let _cuentaAuto = false;
let _cuentaForm = false;

function cuentaShalomEstado(){ return _cuenta; }

function _cuentaPintar(){
  if(typeof _pintarShalomConfig === 'function') _pintarShalomConfig();
  if(typeof _pintarRegistroShalom === 'function') _pintarRegistroShalom();
}

function _cuentaRecordarId(id){
  if(id && window.S) S.shalomInstancia = Object.assign({}, S.shalomInstancia, {id: String(id)});
}

function cuentaShalomRevisar(forzar){
  if(!window.Shalom || typeof Shalom.estadoCuenta !== 'function') return;
  if(_cuentaPedida && !forzar) return;
  _cuentaPedida = true;
  _cuenta = {estado: 'mirando'};
  _cuentaPintar();
  Shalom.estadoCuenta().then(function(r){
    if(r && r.conectada){
      _cuenta = {estado: 'ok', usuario: r.usuario};
      _cuentaRecordarId(r.id);
      _cuentaPintar();
      return;
    }
    const caida = r && r.hayCredenciales && r.motivo !== 'SIN_RED';
    if(caida && !_cuentaAuto){
      _cuentaAuto = true;
      return _cuentaConectar('', '', true);
    }
    _cuenta = (r && !r.hayCredenciales) ? {estado: 'sinCuenta'} :
      {estado: 'caida', motivo: (r && r.motivo) || 'SIN_RED', usuario: r && r.usuario};
    _cuentaPintar();
  }).catch(function(){
    _cuenta = {estado: 'error', motivo: 'SIN_RED'};
    _cuentaPintar();
  });
}

async function _cuentaConectar(usuario, clave, sola){
  _cuenta = {estado: 'conectando'};
  _cuentaPintar();
  let r = null;
  try{ r = await Shalom.conectar(usuario, clave); }catch(e){ r = null; }
  if(r && r.ok){
    _cuenta = {estado: 'ok', usuario: r.usuario, aviso: r.aviso || ''};
    _cuentaForm = false;
    _cuentaRecordarId(r.id);
    if(!sola) toast('✅ Shalom Pro conectada');
  } else {
    _cuenta = {estado: 'caida', motivo: (r && r.motivo) || 'SIN_RED',
      detalle: (r && r.detalle) || ''};
  }
  _cuentaPintar();
  return r;
}

function cuentaShalomConectar(){
  const u = $('credUser'), k = $('credPass');
  const usuario = (u && u.value || '').trim();
  const clave = (k && k.value) || '';
  if(k) k.value = '';
  if(usuario && !clave){ toast('Escribe también la contraseña'); return; }
  _cuentaConectar(usuario, clave, false);
}

function cuentaShalomCambiar(){ _cuentaForm = !_cuentaForm; _cuentaPintar(); }

function _cuentaTexto(c){
  if(c.detalle) return c.detalle;
  const T = {NO_EXISTE: 'La cuenta guardada ya no existe en Shalom. Pulsa Conectar.',
    SIN_SESION: 'Shalom cerró la sesión. Pulsa Conectar.',
    SIN_CUENTA: 'Aún no está conectada.', SIN_RED: 'No se pudo comprobar (sin conexión).'};
  return T[c.motivo] || ((window.Shalom && Shalom.textoMotivo) ? Shalom.textoMotivo(c.motivo) : c.motivo);
}

function _pintarShalomConfig(){
  const box = $('shalomCfgBloque'); if(!box) return;
  cuentaShalomRevisar();
  const c = _cuenta;
  let lin;
  if(c.estado === 'ok'){
    lin = '<span style="color:var(--green)">● Conectada</span>' +
      (c.usuario ? '<span style="color:var(--text2)"> · '+escH(c.usuario)+'</span>' : '');
  } else if(c.estado === 'mirando' || c.estado === 'conectando'){
    lin = '<span style="opacity:.65">'+(c.estado === 'mirando' ? 'comprobando…' : 'conectando…')+'</span>';
  } else {
    lin = '<span style="color:var(--amber)">'+escH(_cuentaTexto(c))+'</span>';
  }
  let html = '<div style="display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text2);line-height:1.5">'+
    '<span style="flex:1"><b style="color:var(--text)">Shalom Pro</b> '+lin+'</span>'+
    (c.estado === 'ok' ? '<span onclick="cuentaShalomCambiar()" style="font-size:11px;color:var(--blue);cursor:pointer;font-weight:700;white-space:nowrap">'+
      (_cuentaForm ? 'cerrar' : 'cambiar cuenta')+'</span>' : '')+
    '<span onclick="if(window.Ayuda)Ayuda.abrir(\'registroShalom\')" title="Ayuda" style="font-size:12px;color:var(--text2);cursor:pointer">📖</span></div>';
  if(c.aviso) html += '<div style="font-size:11px;color:var(--amber);margin-top:6px">'+escH(c.aviso)+'</div>';
  const pidiendo = c.estado === 'conectando';
  if((c.estado !== 'ok' && c.estado !== 'mirando') || _cuentaForm){
    html += '<div style="margin-top:10px"><div class="frow">'+
      '<div class="fg"><label class="fl">Correo</label><input class="fi" id="credUser" type="email" autocomplete="off" placeholder="correo de pro.shalom.pe"></div>'+
      '<div class="fg"><label class="fl">Contraseña</label><input class="fi" id="credPass" type="password" autocomplete="new-password" placeholder="contraseña de pro.shalom.pe"></div>'+
      '</div><button type="button" onclick="cuentaShalomConectar()" '+(pidiendo ? 'disabled ' : '')+
      'style="width:100%;margin-top:9px;padding:11px;border-radius:9px;cursor:pointer;font-family:inherit;font-size:13px;font-weight:700;'+
      'background:color-mix(in srgb,var(--green) 14%,transparent);border:1px solid color-mix(in srgb,var(--green) 35%,transparent);color:var(--green)">'+
      (pidiendo ? '⏳ Conectando…' : '🔗 Conectar')+'</button>'+
      '<div style="font-size:10.5px;color:var(--text2);margin-top:6px;line-height:1.45">'+
      'Se guardan una sola vez, cifradas en el servidor. Después se mantiene conectada sola.</div></div>';
  }
  html += '<button type="button" class="medir-api" onclick="cuentaShalomMedir()">📏 Medir respuestas de la API</button>';
  box.innerHTML = html;
  const sal = $('shalomCfgSalida'); if(sal){ sal.style.display = 'none'; sal.innerHTML = ''; }
}

function cuentaShalomFila(){
  cuentaShalomRevisar();
  const c = _cuenta;
  if(c.estado === 'ok') return {ico: '🔌', txt: 'Shalom Pro <span style="color:var(--green)">conectada</span>'+
    (c.usuario ? ' · '+escH(c.usuario) : '')};
  if(c.estado === 'mirando' || c.estado === 'conectando') return {ico: '🔌', txt: '<span style="opacity:.6">Shalom Pro — '+
    (c.estado === 'mirando' ? 'comprobando…' : 'conectando…')+'</span>'};
  return {ico: '⚠️', txt: '<span style="color:var(--amber)">'+escH(_cuentaTexto(c))+'</span>',
    accion: 'conectar en Config'};
}

function _medidaTexto(r){
  if(!r || !r.ok) return 'No se pudo medir: ' + ((window.Shalom && Shalom.textoMotivo) ? Shalom.textoMotivo(r && r.motivo) : '');
  return (r.medidas || []).map(function(m){
    return m.de + ': ' + (m.ok ? (m.traduce ? 'se entiende' : 'NO se entiende') + '\n' + JSON.stringify(m.forma, null, 1) :
      'error ' + (m.http || '') + ' ' + m.motivo + (m.detalle ? ' · ' + m.detalle : ''));
  }).join('\n\n');
}

async function cuentaShalomMedir(){
  const sal = $('shalomCfgSalida'); if(!sal) return;
  sal.style.display = 'block';
  sal.innerHTML = '<div class="medir-espera">Midiendo… (solo nombres de campos, ningún dato)</div>';
  let r = null;
  const muestra = ((window.S && S.shipments) || []).find(function(x){
    return x && /SHALOM/i.test(String(x.courier || '')) && (x.trackingOrderNumber || x.shalomGuia) && (x.trackingOrderCode || x.shalomCodigo);
  });
  try{ r = await Shalom.medir(muestra && (muestra.trackingOrderNumber || muestra.shalomGuia),
    muestra && (muestra.trackingOrderCode || muestra.shalomCodigo), muestra && muestra.dni); }catch(e){ r = null; }
  const txt = _medidaTexto(r);
  sal.innerHTML = '<textarea class="fi medir-salida" readonly aria-label="Resultado de la medición">' + escH(txt) + '</textarea>' +
    '<button type="button" class="medir-api" onclick="copiarMedida()">📋 Copiar para enviar</button>';
}

function copiarMedida(){
  const t = document.querySelector('#shalomCfgSalida .medir-salida'); if(!t) return;
  const listo = function(){ toast('📋 Copiado'); };
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(listo).catch(function(){ t.select(); });
  else { t.select(); try{ document.execCommand('copy'); listo(); }catch(e){} }
}

window.addEventListener('tt:nube-sincronizada', function(){ cuentaShalomRevisar(); });
