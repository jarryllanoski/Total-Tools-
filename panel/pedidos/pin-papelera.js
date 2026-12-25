
function openPin(cb, msg){
  _pinEntry=''; _pinCallback=cb;
  updatePinDots();
  $('pinMsg').textContent=msg||'Ingresa la clave para cambiar el estado';
  $('pinMsg').style.color='var(--text2)';
  openOverlay('pinOverlay');
}
function _pinTecla(e){
  const o=$('pinOverlay'); if(!o||!o.classList.contains('open')) return;
  if(/^[0-9]$/.test(e.key)){ pinTap(e.key); e.preventDefault(); }
  else if(e.key==='Backspace'){ pinDel(); e.preventDefault(); }
  else if(e.key==='Escape'){ closeOverlay('pinOverlay'); _pinCallback=null; e.preventDefault(); }
}
if(typeof document!=='undefined') document.addEventListener('keydown', _pinTecla);
function pinTap(d){
  if(_pinEntry.length>=4) return;
  _pinEntry+=d;
  updatePinDots();
  if(_pinEntry.length===4) setTimeout(checkPin,150);
}
function pinDel(){
  _pinEntry=_pinEntry.slice(0,-1);
  updatePinDots();
}
function updatePinDots(){
  for(let i=0;i<4;i++){
    const dot=$('pd'+i);
    dot.classList.toggle('filled',i<_pinEntry.length);
    dot.classList.remove('error');
  }
}
function checkPin(){
  if(_pinEntry===S.statusPin){
    closeOverlay('pinOverlay');
    if(_pinCallback){ _pinCallback(); _pinCallback=null; }
  } else {
    $('pinMsg').textContent='❌ Clave incorrecta';
    $('pinMsg').style.color='var(--red)';
    for(let i=0;i<4;i++) $('pd'+i).classList.add('error');
    setTimeout(()=>{ _pinEntry=''; updatePinDots(); $('pinMsg').textContent='Ingresa la clave'; $('pinMsg').style.color='var(--text2)'; },700);
  }
}
function onTrashBtnTap(){
  const sel=Seleccion.marcados();
  if(sel.length && window.Papelera){ Papelera.preguntar(sel.map(s=>s.id)); return; }
  openTrash();
}

const PAPELERA_DIAS=30;
function papeleraVigentes(lista, ahora){
  const limite=PAPELERA_DIAS*24*60*60*1000;
  return (Array.isArray(lista)?lista:[]).filter(x=>x&&x.shipment&&typeof x.deletedAt==='number'&&ahora-x.deletedAt<limite);
}

function openTrash(){ if(window.Papelera) Papelera.abrir(); }

