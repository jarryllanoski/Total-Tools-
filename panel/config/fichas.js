(function(global){
  'use strict';

  var FN = 'https://us-central1-total-tools-24ce8.cloudfunctions.net/catalogoFichas';
  var LOTE = 6;
  var REINTENTO = 30 * 24 * 3600 * 1000;
  var MAX_FILAS = 30;
  var CAMPOS = [['ap', 'Para qué sirve (Aplicación)', 900], ['re', 'Recomendaciones', 900], ['ob', 'Observaciones', 900]];
  var CAJA = [['me', 'Medida', 80], ['pe', 'Peso', 80], ['em', 'Empaque', 80], ['ma', 'Marca', 40]];
  var ESTILOS = '.fi-fila{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr) 44px;gap:6px;align-items:center}.fi-fila .ct-in{margin:2px 0;font-size:14px}.fi-meta{font-size:12px;color:var(--text2);font-family:ui-monospace,monospace;margin:4px 0}.fi-est{font-size:11px;font-weight:700;color:var(--text2)}.fi-est svg{width:12px;height:12px}.fi-est.ok{color:var(--accion-texto)}.fi-est.rv{color:var(--amber,var(--texto))}.fi-rv{margin:8px 0;padding:10px 12px;border-radius:10px;border:1px solid var(--borde-fuerte);font-size:13px;line-height:1.45}.fi-rv ul{margin:4px 0 0;padding-left:18px}.fi-prev{--texto:var(--negro);--texto-2:color-mix(in srgb,var(--negro) 64%,var(--blanco));--g4:color-mix(in srgb,var(--negro) 12%,var(--blanco));--g6:color-mix(in srgb,var(--negro) 24%,var(--blanco));--g1:color-mix(in srgb,var(--negro) 4%,var(--blanco));background:var(--blanco);color:var(--negro);border-radius:14px;padding:14px;margin:8px 0}';
  var MOTIVOS = {simbolo: 'Hay un símbolo «?» que vino mal desde Safari (suele ser ≤ o ≥).', unidad: 'Una cantidad parece estar en la unidad equivocada (por ejemplo «600 l» de aceite en vez de 600 ml).', vacia: 'No tiene especificaciones.', repetido: 'Hay un dato repetido.'};
  var VISTA = 'cliente/tienda-ficha.js?v=2';

  var _f = {trayendo: false, parar: false, progreso: '', edit: null, desde: -1, recalculado: false};

  function _C(){ return global.Catalogo; }
  function _v(){ return _C()._v; }
  function _N(){ return global._fbBase || null; }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _txt(v, max){ return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _el(id){ return global.document.getElementById(id); }

  function revisar(e){ return e && e.f && Array.isArray(e.rv) ? e.rv.filter(function(x){ return MOTIVOS[x]; }) : []; }

  function estado(e){
    if(!e) return '';
    if(e.f) return e.ed ? 'editada' : 'safari';
    if(e.q) return 'quitada';
    if(e.x) return 'nohay';
    return '';
  }

  function pendientes(items, mapa, ahora){
    var t = ahora || Date.now(), m = mapa || {};
    return (items || []).filter(function(it){
      var e = m[it.c];
      if(e && (e.f || e.q)) return false;
      return !(e && e.x && t - Number(e.x) < REINTENTO);
    }).map(function(it){ return it.c; });
  }

  function cuenta(items, mapa){
    var r = {con: 0, ed: 0, nohay: 0, rv: 0, total: (items || []).length};
    (items || []).forEach(function(it){
      var s = estado((mapa || {})[it.c]);
      if(revisar((mapa || {})[it.c]).length) r.rv++;
      if(s === 'safari' || s === 'editada') r.con++;
      if(s === 'editada') r.ed++;
      if(s === 'nohay') r.nohay++;
    });
    return r;
  }

  function vacia(){ return {n: '', sku: '', mod: '', e: [], ap: '', re: '', ob: '', ex: [], me: '', pe: '', em: '', ma: '', ac: []}; }

  function deFormulario(raiz, base){
    var f = Object.assign(vacia(), base || {});
    if(!raiz) return f;
    var q = function(s){ return Array.prototype.slice.call(raiz.querySelectorAll(s)); };
    f.e = q('[data-fk]').map(function(k){ var v = raiz.querySelector('[data-fv="' + k.getAttribute('data-fk') + '"]'); return [_txt(k.value, 60), _txt(v && v.value, 160)]; });
    CAMPOS.concat(CAJA).forEach(function(c){ var el = raiz.querySelector('[data-fc="' + c[0] + '"]'); if(el) f[c[0]] = _txt(el.value, c[2]); });
    var ac = raiz.querySelector('[data-fc="ac"]');
    if(ac) f.ac = String(ac.value || '').split(/\n+/).map(function(x){ return _txt(x, 80); }).filter(Boolean).slice(0, 12);
    f.ex = q('[data-fxt]').map(function(t){ var v = raiz.querySelector('[data-fxv="' + t.getAttribute('data-fxt') + '"]'); return [_txt(t.value, 40), _txt(v && v.value, 900)]; });
    return f;
  }

  function paraGuardar(f){
    var s = Object.assign(vacia(), f || {});
    s.e = (s.e || []).filter(function(x){ return x && x[0] && x[1]; }).slice(0, MAX_FILAS);
    s.ex = (s.ex || []).filter(function(x){ return x && x[0] && x[1]; });
    return s;
  }

  function tieneAlgo(f){ return !!(f && ((f.e || []).length || f.ap || f.re || f.ob || f.me || f.pe || (f.ac || []).length || (f.ex || []).length)); }

  async function _pedir(cuerpo){
    var h = await _N().autorizar(); h['Content-Type'] = 'application/json';
    var r = await global.fetch(FN, {method: 'POST', headers: h, body: JSON.stringify(cuerpo)});
    var j = await r.json().catch(function(){ return {}; });
    if(!r.ok || !j.ok) throw new Error(j.motivo || ('error ' + r.status));
    return j;
  }

  function _repintar(){ var C = _C(); if(C && C._v.tab === 'fichas' && C.pintar) C.pintar(); }

  async function traer(limite){
    if(_f.trayendo) return;
    var v = _v();
    var faltan = pendientes(v.items, v.fichas);
    if(limite) faltan = faltan.slice(0, limite);
    if(!faltan.length){ _toast('Todas las fichas posibles ya están'); return; }
    _f.trayendo = true; _f.parar = false;
    var total = faltan.length, hechas = 0, nuevas = 0;
    _f.progreso = '0 de ' + total; _repintar();
    try{
      while(faltan.length && !_f.parar){
        var lote = faltan.splice(0, LOTE);
        var j = await _pedir({codigos: lote});
        Object.keys(j.hechos || {}).forEach(function(c){ v.fichas[c] = j.hechos[c]; if(j.hechos[c].f) nuevas++; });
        hechas += lote.length;
        _f.progreso = hechas + ' de ' + total + ' · ' + nuevas + ' fichas encontradas';
        _repintar();
      }
      _toast('📄 ' + nuevas + ' fichas nuevas. Publica el catálogo para que se vean en la tienda.');
    }catch(e){ _toast('⚠️ Se detuvo la búsqueda de fichas: ' + ((e && e.message) || 'sin conexión')); }
    _f.trayendo = false;
    _repintar();
  }

  async function recalcular(){
    var v = _v();
    var falta = Object.keys(v.fichas || {}).some(function(c){ var e = v.fichas[c]; return e && e.f && e.k === undefined; });
    if(!falta || _f.recalculado) return;
    _f.recalculado = true;
    try{
      var j = await _pedir({recalcular: true});
      Object.keys(j.hechos || {}).forEach(function(c){ v.fichas[c] = j.hechos[c]; });
      _repintar();
    }catch(e){}
  }

  async function completar(){
    if(_f.trayendo || _v().trayendo) return;
    var antes = cuenta(_v().items, _v().fichas).con;
    var fotosAntes = Object.keys(_v().fotos || {}).filter(function(c){ return _v().fotos[c] && _v().fotos[c].t; }).length;
    _toast('✨ Completando catálogo: primero las fotos, luego las fichas…');
    await _C().traerFotos();
    if(_v().parar) return;
    await traer();
    if(_f.parar) return;
    var fichas = cuenta(_v().items, _v().fichas).con - antes;
    var fotos = Object.keys(_v().fotos || {}).filter(function(c){ return _v().fotos[c] && _v().fotos[c].t; }).length - fotosAntes;
    if(global.confirm('Listo: ' + fotos + ' fotos y ' + fichas + ' fichas nuevas.\n\n¿Publicar el catálogo ahora para que tus clientes lo vean?')) await _C().publicar();
  }

  function deshacible(texto, revertir){
    var S = global.SiguientePaso;
    if(S && S.ofrecerDeshacer) S.ofrecerDeshacer(texto, revertir); else _toast(texto);
  }
  async function copiar(de, a){
    var v = _v(), antes = v.fichas[a] ? Object.assign({}, v.fichas[a]) : null, anterior = null;
    if(antes && antes.f){ try{ anterior = (await _pedir({ver: a})).ficha || null; }catch(e){} }
    var j = await _pedir({copiar: {de: de, a: a}});
    v.fichas[a] = j.hecho;
    _repintar();
    deshacible('📄 Ficha de ' + de + ' copiada a ' + a, function(){
      (anterior ? _pedir({guardar: {c: a, f: anterior}}) : _pedir({quitar: a})).then(function(r){ v.fichas[a] = anterior ? r.hecho : (antes || r.hecho); _repintar(); _toast('↩️ Ficha de ' + a + ' como antes'); }, function(){ _toast('⚠️ No se pudo deshacer'); });
    });
    return j;
  }
  function kitsSinFicha(items, mapa){
    var con = {};
    (items || []).forEach(function(it){ var e = (mapa || {})[it.c]; if(e && e.f) con[it.c] = 1; });
    var out = [];
    (items || []).forEach(function(it){
      var e = (mapa || {})[it.c];
      if(e && (e.f || e.q)) return;
      if(!/bater|cargador/i.test(it.n || '')) return;
      for(var k = 1; k <= 2; k++){ var base = it.c.slice(0, -k); if(base.length >= 5 && con[base]){ out.push({de: base, a: it.c}); return; } }
    });
    return out;
  }
  async function pasarAKits(){
    var v = _v(), lista = kitsSinFicha(v.items, v.fichas);
    if(!lista.length){ _toast('No hay versiones con batería sin ficha'); return; }
    if(!global.confirm('Copiar la ficha de la herramienta a ' + lista.length + ' versiones con batería (por ejemplo ' + lista[0].a + ' ← ' + lista[0].de + ')?\n\nQuedan como corregidas a mano.')) return;
    var n = 0;
    for(var i = 0; i < lista.length; i++){ try{ await _pedir({copiar: lista[i]}).then(function(j){ v.fichas[lista[i].a] = j.hecho; n++; }); }catch(e){} }
    _repintar();
    _toast('📄 ' + n + ' fichas copiadas a sus versiones con batería. Publica para que se vean.');
  }

  async function borrar(){
    if(_f.trayendo) return;
    if(!global.confirm('¿Borrar TODAS las fichas traídas de Safari?\n\nLas que corregiste a mano se conservan. Luego puedes volver a traerlas.')) return;
    try{
      _toast('⏳ Borrando fichas…');
      var j = await _pedir({borrar: true});
      var v = _v(), quedan = {};
      Object.keys(v.fichas || {}).forEach(function(c){ if(v.fichas[c] && v.fichas[c].ed) quedan[c] = v.fichas[c]; });
      v.fichas = quedan;
      _toast('🗑️ ' + (j.borradas || 0) + ' fichas borradas. Vuelve a publicar para que la tienda se actualice.');
      _repintar();
    }catch(e){ _toast('⚠️ No se pudo borrar: ' + ((e && e.message) || 'sin conexión')); }
  }

  function _tarjeta(it){
    var v = _v(), s = estado(v.fichas[it.c]);
    var rv = revisar(v.fichas[it.c]).length;
    var etq = rv ? '⚠️ Revisar' : s === 'safari' ? '📄 ' + ((v.fichas[it.c] || {}).n || 0) + ' datos' : s === 'editada' ? '✏️ Editada' : s === 'nohay' ? 'No está en Safari' : s === 'quitada' ? 'Quitada' : 'Sin buscar';
    return '<button type="button" class="ct-card" data-fi="abrir" data-c="' + _esc(it.c) + '" draggable="true" aria-label="Ficha de ' + _esc(it.c) + '"><span class="ct-cod">' + _esc(it.c) + '</span><span class="ct-nom">' + _esc(it.n) + '</span><span class="fi-est' + (rv ? ' rv' : s === 'safari' || s === 'editada' ? ' ok' : '') + '">' + _esc(etq) + '</span></button>';
  }

  function tabHtml(){
    _estilos();
    recalcular();
    var v = _v();
    var n = cuenta(v.items, v.fichas), faltan = pendientes(v.items, v.fichas).length;
    var pct = n.total ? Math.round(n.con * 100 / n.total) : 0;
    var q = String(_f.q || '').toLowerCase();
    var lista = v.items.filter(function(it){ return !q || (it.c + ' ' + it.n).toLowerCase().indexOf(q) >= 0; });
    var para = lista.filter(function(it){ return revisar(v.fichas[it.c]).length; });
    var con = lista.filter(function(it){ var s = estado(v.fichas[it.c]); return (s === 'safari' || s === 'editada') && !revisar(v.fichas[it.c]).length; });
    var sin = lista.filter(function(it){ var s = estado(v.fichas[it.c]); return s !== 'safari' && s !== 'editada'; });
    return '<div class="ct-card-i"><b>' + n.con + ' de ' + n.total + ' productos con ficha técnica</b><span class="ct-barra"><i style="width:' + pct + '%"></i></span><small>' + n.ed + ' corregidas a mano · ' + n.rv + ' para revisar · ' + n.nohay + ' no están en Safari · ' + faltan + ' por buscar</small></div>' +
      (_f.trayendo ? '<div class="ct-aviso info" role="status" aria-live="polite">⏳ ' + _esc(_f.progreso || 'Buscando…') + '</div><button type="button" class="ct-b" data-fi="parar">Detener</button>' :
        '<button type="button" class="ct-b pri" data-fi="completar">✨ Completar catálogo (fotos y fichas)</button><div class="ct-acc"><button type="button" class="ct-b" data-fi="traer"' + (faltan ? '' : ' disabled') + '>📄 Traer solo fichas</button><button type="button" class="ct-b" data-fi="traer20"' + (faltan ? '' : ' disabled') + '>🧪 Probar con los primeros 20</button><button type="button" class="ct-b" data-fi="borrar">🗑️ Borrar fichas de Safari</button></div>') +
      '<div class="ct-nota">Se copia <b>solo el texto</b> de la ficha técnica de safari.com.pe (especificaciones, para qué sirve, recomendaciones, observaciones, caja, marca y accesorios). No se guardan imágenes ni el PDF. Cada ficha se busca <b>una sola vez</b>; si un código no aparece, se reintenta en 30 días. Toca un producto para ver o corregir su ficha. Después, <b>publica el catálogo</b> para que la tienda la muestre.</div>' +
      '<input class="ct-in" id="ctFiQ" type="search" placeholder="Buscar por código o nombre" aria-label="Buscar ficha" value="' + _esc(_f.q || '') + '">' +
      (kitsSinFicha(v.items, v.fichas).length ? '<div class="ct-aviso info ct-pend">📋 ' + kitsSinFicha(v.items, v.fichas).length + ' versiones con batería no tienen ficha, pero su herramienta sí<button type="button" class="ct-b" data-fi="kits">📋 Pasarles la ficha</button></div>' : '') +
      (para.length ? '<div class="ct-sec">⚠️ Para revisar (' + para.length + ')</div><div class="ct-grilla">' + para.slice(0, 60).map(_tarjeta).join('') + '</div>' : '') +
      (con.length ? '<div class="ct-sec">Con ficha (' + con.length + ')</div><div class="ct-grilla">' + con.slice(0, 60).map(_tarjeta).join('') + '</div>' : '') +
      (sin.length ? '<div class="ct-sec">Sin ficha (' + sin.length + ')</div><div class="ct-grilla">' + sin.slice(0, 60).map(_tarjeta).join('') + '</div>' : '');
  }

  function editorHtml(){
    var ed = _f.edit;
    if(!ed) return '';
    if(ed.cargando) return '<div class="ct-editor" role="dialog" aria-label="Ficha técnica"><div class="ct-ed-cab"><b>📄 ' + _esc(ed.c) + '</b><button type="button" class="ct-x" data-fi="cerrar" aria-label="Cerrar" title="Cerrar">✕</button></div><div class="ct-vacio">⏳ Cargando ficha…</div></div>';
    var f = ed.f, e = estado(_v().fichas[ed.c]);
    var filas = (f.e.length ? f.e : [['', '']]).map(function(x, i){
      return '<div class="fi-fila"><input class="ct-in" data-fk="' + i + '" maxlength="60" placeholder="Dato" aria-label="Nombre del dato ' + (i + 1) + '" value="' + _esc(x[0]) + '"><input class="ct-in" data-fv="' + i + '" maxlength="160" placeholder="Valor" aria-label="Valor del dato ' + (i + 1) + '" value="' + _esc(x[1]) + '"><button type="button" class="ct-x" data-fi="filamenos" data-i="' + i + '" aria-label="Quitar fila ' + (i + 1) + '" title="Quitar fila">✕</button></div>';
    }).join('');
    return '<div class="ct-editor" id="ctFiEd" role="dialog" aria-label="Ficha técnica de ' + _esc(ed.c) + '"><div class="ct-ed-cab"><b>📄 ' + _esc(ed.c) + '</b><button type="button" class="ct-x" data-fi="cerrar" aria-label="Cerrar" title="Cerrar">✕</button></div>' +
      '<div class="fi-meta">' + _esc([f.sku ? 'SKU ' + f.sku : '', f.mod ? 'Modelo ' + f.mod : '', e === 'editada' ? 'corregida a mano' : e === 'safari' ? 'de Safari' : 'sin ficha'].filter(Boolean).join(' · ')) + '</div>' +
      (f.n ? '<div class="ct-nota">' + _esc(f.n) + '</div>' : '') +
      (revisar(_v().fichas[ed.c]).length ? '<div class="fi-rv" role="note"><b>⚠️ Para revisar</b><ul>' + revisar(_v().fichas[ed.c]).map(function(x){ return '<li>' + _esc(MOTIVOS[x]) + '</li>'; }).join('') + '</ul></div>' : '') +
      '<button type="button" class="ct-b" data-fi="vista" aria-pressed="' + !!ed.vista + '">👁️ Así lo ve tu cliente</button>' +
      (ed.vista ? '<div class="fi-prev" id="fiPrev">' + (global.FichaVista ? global.FichaVista.html(paraGuardar(f), {productos: _productos(), codigo: ed.c, nombre: (_item(ed.c) || {}).n, acciones: false}) : '⏳') + '</div>' : '') +
      '<div class="ct-sec">Especificaciones</div>' + filas +
      '<button type="button" class="ct-b" data-fi="filamas"' + (f.e.length >= MAX_FILAS ? ' disabled' : '') + '>➕ Agregar dato</button>' +
      CAMPOS.map(function(c){ return '<label class="ct-lbl">' + c[1] + '<textarea class="ct-in ct-area" data-fc="' + c[0] + '" maxlength="' + c[2] + '">' + _esc(f[c[0]]) + '</textarea></label>'; }).join('') +
      (f.ex || []).map(function(x, i){ return '<label class="ct-lbl">Otra sección<input class="ct-in" data-fxt="' + i + '" maxlength="40" value="' + _esc(x[0]) + '"></label><textarea class="ct-in ct-area" data-fxv="' + i + '" maxlength="900" aria-label="Texto de ' + _esc(x[0]) + '">' + _esc(x[1]) + '</textarea>'; }).join('') +
      '<div class="ct-dos">' + CAJA.map(function(c){ return '<label class="ct-lbl">' + c[1] + '<input class="ct-in" data-fc="' + c[0] + '" maxlength="' + c[2] + '" value="' + _esc(f[c[0]]) + '"></label>'; }).join('') + '</div>' +
      '<label class="ct-lbl">Incluye (un accesorio por línea)<textarea class="ct-in ct-area" data-fc="ac" maxlength="900">' + _esc((f.ac || []).join('\n')) + '</textarea></label>' +
      '<button type="button" class="ct-b pri" data-fi="guardar">💾 Guardar ficha</button>' +
      '<div class="ct-acc"><button type="button" class="ct-b" data-fi="retraer">🔄 Volver a traer de Safari</button>' + (e === 'safari' || e === 'editada' ? '<button type="button" class="ct-b" data-fi="quitar">🗑️ Quitar ficha</button>' : '') + '</div>' +
      '<div class="ct-nota">Lo que corrijas aquí queda marcado y no se pisa al traer fichas. Publica el catálogo para que la tienda muestre los cambios.</div></div>';
  }

  function _estilos(){
    if(!global.document.createElement || _el('fiEstilos')) return;
    var st = global.document.createElement('style'); st.id = 'fiEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st);
  }

  function pintarEditor(){
    _estilos();
    var ed = _el('ctEd'); if(!ed) return;
    ed.innerHTML = editorHtml();
  }

  function _item(c){ return _v().items.filter(function(it){ return it.c === c; })[0] || null; }
  function _productos(){ var C = _C(), v = _v(); return v.items.map(function(it){ var ft = C.fotoDe(it, v.fotos); return {c: it.c, n: it.n, t: ft ? ft.t : ''}; }); }
  function _cargarVista(){
    if(global.FichaVista) return Promise.resolve();
    if(_f.cargandoVista) return _f.cargandoVista;
    _f.cargandoVista = new Promise(function(ok, mal){
      var sc = global.document.createElement('script'); sc.src = VISTA; sc.defer = true;
      sc.onload = function(){ ok(); }; sc.onerror = function(){ _f.cargandoVista = null; mal(new Error('vista')); };
      global.document.head.appendChild(sc);
    });
    return _f.cargandoVista;
  }
  function vista(){
    if(!_f.edit || !_f.edit.f) return;
    _leer();
    _f.edit.vista = !_f.edit.vista;
    pintarEditor();
    if(_f.edit.vista) _cargarVista().then(function(){ if(_f.edit && _f.edit.vista) pintarEditor(); }, function(){ _toast('⚠️ No se pudo cargar la vista previa'); });
  }

  async function abrir(c){
    var it = _item(c);
    if(!it) return;
    _f.desde = _v().sel;
    _f.edit = {c: c, cargando: true};
    pintarEditor();
    var f = null;
    try{
      var j = await _pedir({ver: c});
      f = j.ficha;
    }catch(e){ _toast('⚠️ No se pudo leer la ficha: ' + ((e && e.message) || 'sin conexión')); }
    if(!_f.edit || _f.edit.c !== c) return;
    _f.edit = {c: c, f: Object.assign(vacia(), f || {n: it.n})};
    pintarEditor();
  }

  function _leer(){ if(_f.edit && _f.edit.f) _f.edit.f = deFormulario(_el('ctFiEd'), _f.edit.f); }

  function cerrar(){
    _f.edit = null;
    var C = _C(), v = _v();
    v.sel = _f.desde;
    _f.desde = -1;
    if(C.pintarEditor) C.pintarEditor();
    if(C.pintar) C.pintar();
  }

  async function guardar(){
    if(!_f.edit || !_f.edit.f) return;
    _leer();
    var f = paraGuardar(_f.edit.f), c = _f.edit.c;
    if(!tieneAlgo(f)){ _toast('⚠️ La ficha está vacía. Escribe al menos un dato.'); return; }
    try{
      var j = await _pedir({guardar: {c: c, f: f}});
      _v().fichas[c] = j.hecho;
      if(_f.edit && _f.edit.c === c){ _f.edit.f = Object.assign(vacia(), j.ficha || f); pintarEditor(); var bg = global.document.querySelector('[data-fi="guardar"]'); if(bg) bg.focus(); }
      _toast('✅ Ficha guardada. Publica el catálogo para que se vea en la tienda.');
      _repintar();
    }catch(e){ _toast('⚠️ No se pudo guardar: ' + ((e && e.message) || 'sin conexión')); }
  }

  async function retraer(){
    if(!_f.edit) return;
    var c = _f.edit.c;
    if(estado(_v().fichas[c]) === 'editada' && !global.confirm('Esta ficha la corregiste a mano. ¿Reemplazarla por la de Safari?')) return;
    try{
      _toast('⏳ Buscando en Safari…');
      var j = await _pedir({forzar: c, codigos: []});
      var h = (j.hechos || {})[c];
      if(!h || !h.f){ _toast('No encontré la ficha de ' + c + ' en Safari'); return; }
      _v().fichas[c] = h;
      _toast('✅ Ficha traída de Safari');
      await abrir(c);
      _repintar();
    }catch(e){ _toast('⚠️ ' + ((e && e.message) || 'sin conexión')); }
  }

  async function quitar(){
    if(!_f.edit) return;
    var c = _f.edit.c;
    if(!global.confirm('¿Quitar la ficha técnica de ' + c + '?\n\nNo se volverá a traer sola; puedes traerla otra vez con «Volver a traer».')) return;
    try{
      var j = await _pedir({quitar: c});
      _v().fichas[c] = j.hecho;
      _f.edit.f = Object.assign(vacia(), {n: (_item(c) || {}).n});
      pintarEditor();
      _toast('🗑️ Ficha quitada. Publica el catálogo para que la tienda se actualice.');
      _repintar();
    }catch(e){ _toast('⚠️ ' + ((e && e.message) || 'sin conexión')); }
  }

  function click(b){
    var a = b.getAttribute('data-fi');
    if(a === 'completar') return completar();
    if(a === 'kits') return pasarAKits();
    if(a === 'vista') return vista();
    if(a === 'traer') return traer();
    if(a === 'traer20') return traer(20);
    if(a === 'borrar') return borrar();
    if(a === 'parar'){ _f.parar = true; return; }
    if(a === 'abrir') return abrir(b.getAttribute('data-c'));
    if(a === 'cerrar') return cerrar();
    if(a === 'guardar') return guardar();
    if(a === 'retraer') return retraer();
    if(a === 'quitar') return quitar();
    if(a === 'filamas'){ _leer(); if(_f.edit.f.e.length < MAX_FILAS) _f.edit.f.e.push(['', '']); pintarEditor(); var ks = global.document.querySelectorAll('[data-fk]'); if(ks.length) ks[ks.length - 1].focus(); return; }
    if(a === 'filamenos'){ _leer(); _f.edit.f.e.splice(Number(b.getAttribute('data-i')), 1); return pintarEditor(); }
  }

  function buscar(q){
    _f.q = String(q || '').slice(0, 60);
    clearTimeout(_f.tq);
    _f.tq = setTimeout(function(){ _repintar(); var el = _el('ctFiQ'); if(el){ el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 220);
  }

  global.Fichas = {copiar: copiar, kitsSinFicha: kitsSinFicha, pasarAKits: pasarAKits, revisar: revisar, completar: completar, recalcular: recalcular, MOTIVOS: MOTIVOS, estado: estado, pendientes: pendientes, cuenta: cuenta, deFormulario: deFormulario, paraGuardar: paraGuardar, tieneAlgo: tieneAlgo,
    tabHtml: tabHtml, editorHtml: editorHtml, abrir: abrir, cerrar: cerrar, guardar: guardar, traer: traer, borrar: borrar, retraer: retraer, quitar: quitar, click: click, buscar: buscar,
    editando: function(){ return !!_f.edit; }, _f: _f, FN: FN, LOTE: LOTE};
})(window);
