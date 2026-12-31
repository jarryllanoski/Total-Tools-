(function(global){
  'use strict';

  var API = 'https://us-central1-total-tools-24ce8.cloudfunctions.net/formApi?action=';
  var POLL_MS = 6000, POLL_MAX_MS = 15 * 60000;
  var SALUDOS = ['hola', 'buenas', 'buenos', 'buen dia', 'hey', 'saludos', 'que tal'];
  var HUMANO = ['persona', 'humano', 'asesor real', 'vendedor', 'atencion', 'hablar con', 'llamar', 'reclamo', 'garantia', 'envio', 'delivery', 'pago', 'yape', 'plin', 'factura', 'boleta', 'precio por mayor', 'mayorista', 'descuento'];

  function norm(t){ return String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function escU(u){ var s = String(u || ''); return /^https:\/\/firebasestorage\.googleapis\.com\//.test(s) ? esc(s) : ''; }

  var GENERICAS = ['herramient', 'product', 'cosa', 'articul', 'equip', 'ver', 'quier', 'busc', 'tien', 'hay', 'de', 'la', 'el', 'lo', 'la', 'para', 'con', 'y', 'mostr', 'muestr', 'categori', 'seccion', 'tod', 'un', 'una', 'mi', 'me'];
  function raiz(w){ return w.length > 3 ? w.replace(/(es|s)$/, '').replace(/[aeo]$/, '') : w; }
  function raices(t){ return norm(t).split(' ').filter(Boolean).map(raiz).filter(function(r){ return GENERICAS.indexOf(r) < 0; }).sort().join(' '); }
  function categoriaDe(q, cats){
    var r = raices(q);
    if(!r) return null;
    return (cats || []).filter(function(c){ var rn = raices(c.n); return rn === r || (rn.indexOf(' ') < 0 && raiz(norm(c.id)) === r); })[0] || null;
  }
  function destacadosDe(productos, cat, max){
    var pts = function(p){ return (p.de ? 8 : 0) + (p.t ? 4 : 0) + (p.s !== 0 ? 2 : 0) + (p.p ? 1 : 0); };
    return global.Tienda.deCategoria(productos, cat).map(function(p, i){ return {p: p, s: pts(p), i: i}; }).sort(function(a, b){ return b.s - a.s || a.i - b.i; }).slice(0, max || 4).map(function(x){ return x.p; });
  }
  function entender(q, productos, cats){
    var t = norm(q);
    if(!t) return {tipo: 'vacio'};
    var soloSaludo = SALUDOS.some(function(s){ return t === s || t.indexOf(s + ' ') === 0; }) && t.split(' ').length <= 3;
    if(soloSaludo) return {tipo: 'saludo'};
    if(HUMANO.some(function(h){ return (' ' + t + ' ').indexOf(' ' + h) >= 0; })) return {tipo: 'humano'};
    var T = global.Tienda, d = _datos();
    var cat = categoriaDe(q, cats || (d && d.cats));
    if(cat){
      var todos = T.deCategoria(productos, cat.id);
      return todos.length ? {tipo: 'categoria', cat: cat, n: todos.length, lista: destacadosDe(productos, cat.id, 4)} : {tipo: 'nada'};
    }
    var lista = T ? T.buscar(productos, q, 4) : [];
    return lista.length ? {tipo: 'productos', lista: lista} : {tipo: 'nada'};
  }

  function parecidos(q, productos){
    var T = global.Tienda;
    var raices = norm(q).split(' ').filter(function(w){ return w.length >= 5; }).map(function(w){ return w.slice(0, 4); });
    return raices.length && T ? T.buscar(productos, raices.join(' '), 3) : [];
  }

  function nuevoId(){
    var a = new Uint8Array(12), abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789', s = '';
    try{ global.crypto.getRandomValues(a); }catch(e){ for(var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256); }
    for(var j = 0; j < a.length; j++) s += abc[a[j] % abc.length];
    return 'v_' + s + Date.now().toString(36).slice(-4).replace(/[^A-Za-z0-9]/g, '');
  }

  var _a = {abierto: false, humano: false, id: '', desde: 0, timer: 0, inicioPoll: 0, prod: null, enviando: false, fallos: 0, cat: '', noHallado: false};
  function $(id){ return global.document.getElementById(id); }
  function _ls(k, v){ try{ if(v === undefined) return global.localStorage.getItem(k); global.localStorage.setItem(k, v); }catch(e){} return null; }
  function _datos(){ return global.Tienda && global.Tienda.datos ? global.Tienda.datos() : null; }

  function _caja(){
    var c = $('asChat');
    if(c) return c;
    c = global.document.createElement('div');
    c.id = 'asChat'; c.className = 'as-chat'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Asesor de la tienda');
    var es3d = !!(global.Recorrido && global.Recorrido.es3d && global.Recorrido.estado && global.Recorrido.estado());
    c.innerHTML = '<div class="as-cab"><img src="' + (es3d ? 'narrador/delfi.webp?v=1' : 'narrador/toby.webp?v=1') + '" alt="" class="as-ava"><div><b>' + (es3d ? 'Delfi' : 'Toby') + '</b><small id="asEstado">Asesor · responde al instante</small></div><button type="button" class="td-ico" data-ascerrar aria-label="Cerrar" title="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" style="fill:none;stroke:currentColor;stroke-width:2"/></svg></button></div>' +
      '<div class="as-msgs" id="asMsgs" aria-live="polite"></div><div class="as-chips" id="asChips"></div>' +
      '<form class="as-form" id="asForm"><input id="asQ" maxlength="300" autocomplete="off" placeholder="Escribe qué buscas" aria-label="Escribe tu pregunta"><button type="submit" class="td-pildora" aria-label="Enviar">Enviar</button></form>';
    global.document.body.appendChild(c);
    c.addEventListener('click', _click);
    $('asForm').addEventListener('submit', function(e){ e.preventDefault(); var q = $('asQ'); var t = q.value; q.value = ''; preguntar(t); });
    return c;
  }

  function _burbuja(html, quien){
    var m = $('asMsgs'); if(!m) return;
    var d = global.document.createElement('div');
    d.className = 'as-msg ' + (quien || 'el');
    d.innerHTML = html;
    m.appendChild(d);
    m.scrollTop = m.scrollHeight;
  }

  function _chips(lista){
    var c = $('asChips'); if(!c) return;
    c.innerHTML = (lista || []).map(function(x){ return '<button type="button" class="as-chip" data-ask="' + esc(x) + '">' + esc(x) + '</button>'; }).join('');
  }

  function _tarjeta(p){
    var enTienda = !!(global.Recorrido && global.Recorrido.estado && global.Recorrido.estado());
    return '<div class="as-prod">' + (p.t ? '<img src="' + escU(p.t) + '" alt="">' : '<span class="as-sinfoto"></span>') +
      '<div><b>' + esc(p.n) + '</b><small>' + esc(p.c) + (p.p ? ' · S/ ' + Number(p.p).toFixed(2) : '') + (p.s === 0 ? ' · consultar' : '') + '</small>' +
      '<div class="as-acc">' + (enTienda ? '<button type="button" class="as-mini pri" data-llevar="' + esc(p.c) + '">Llévame</button>' : '') + '<button type="button" class="as-mini" data-ver="' + esc(p.c) + '">Ver</button></div></div></div>';
  }

  function preguntar(texto){
    var t = String(texto || '').trim().slice(0, 300);
    if(!t) return;
    _burbuja(esc(t), 'yo');
    if(_a.humano){ enviarHumano(t); return; }
    var T = global.Tienda, prod = _a.prod || (T && T.producto && T.producto());
    if(prod && prod.f && T.fichaCompleta && !/^(hola|buenas|buenos)/i.test(t)){
      T.fichaCompleta(prod).then(function(r){
        var res = r && r.V.responder(r.f, t);
        if(res){ _burbuja('Según la ficha de <b>' + esc(prod.n) + '</b>: ' + esc(res)); _chips(['¿Qué incluye?', '¿Cuánto pesa?', 'Hablar con una persona']); return; }
        _responder(t);
      }, function(){ _responder(t); });
      return;
    }
    _responder(t);
  }

  function _responder(t){
    var d = _datos();
    var r = entender(t, d ? d.p : [], d ? d.cats : []);
    if(r.tipo === 'saludo'){ _burbuja('¡Hola! Dime qué herramienta buscas y te llevo hasta ella. Por ejemplo: «amoladora», «taladro inalámbrico» o un código.'); _chips(_sugerencias()); return; }
    if(r.tipo === 'humano'){ _ofrecerHumano('Eso te lo responde mejor una persona del equipo.', t); return; }
    if(r.tipo === 'categoria'){
      _a.fallos = 0; _a.cat = r.cat.id;
      var en3d = !!(global.Recorrido && global.Recorrido.irAGondola && global.Recorrido.estado && global.Recorrido.estado());
      _burbuja('En <b>' + esc(r.cat.n) + '</b> tenemos ' + r.n + (r.n === 1 ? ' producto' : ' productos') + '. Algunos:' + r.lista.map(_tarjeta).join('') +
        '<div class="as-acc"><button type="button" class="as-mini pri" data-vercat="' + esc(r.cat.id) + '">' + (en3d ? 'Llévame al pasillo' : 'Ver ' + (r.n === 1 ? 'el producto' : 'los ' + r.n)) + '</button></div>');
      _chips(_sugerencias().filter(function(x){ return x !== r.cat.n; }));
      return;
    }
    if(r.tipo === 'productos'){
      _a.fallos = 0;
      _burbuja((r.lista.length === 1 ? '¡Sí, lo tenemos!' : 'Encontré esto:') + r.lista.map(_tarjeta).join(''));
      if(r.lista.length === 1 && global.Recorrido && global.Recorrido.estado && global.Recorrido.estado()){ setTimeout(function(){ guiar(r.lista[0].c); }, 600); }
      _chips(['Hablar con una persona']);
      return;
    }
    _a.fallos++;
    if(_a.fallos >= 2){ _a.noHallado = true; _ofrecerHumano('Tampoco lo encuentro.', t); return; }
    var par = parecidos(t, d ? d.p : []);
    _burbuja('No encontré «' + esc(t) + '».' + (par.length ? ' ¿Quizás buscas esto?' + par.map(_tarjeta).join('') : ' Prueba con otra palabra, un código o elige una categoría.'));
    _chips(_sugerencias());
  }

  function _sugerencias(){
    var d = _datos();
    return ((d && d.cats) || []).slice(0, 4).map(function(c){ return c.n; }).concat(['Hablar con una persona']);
  }

  function _ofrecerHumano(intro, pregunta){
    _a.pendiente = pregunta;
    var d = _datos() || {};
    _burbuja(esc(intro) + ' ¿Te comunico con una persona del equipo? Te responde aquí mismo.<div class="as-acc"><button type="button" class="as-mini pri" data-humano>Sí, con una persona</button>' + (d.tel ? '<a class="as-mini" target="_blank" rel="noopener" href="' + esc(global.Tienda.linkWA(d.tel, pregunta || 'Hola, tengo una consulta')) + '">WhatsApp</a>' : '') + '</div>');
  }

  function guiar(codigo){
    if(global.Recorrido && global.Recorrido.guiar && global.Recorrido.estado && global.Recorrido.estado()){
      cerrar();
      if(!global.Recorrido.guiar(codigo)) global.Tienda.abrirProducto(codigo, true);
      return;
    }
    cerrar();
    global.Tienda.abrirProducto(codigo, true);
  }

  async function _api(accion, opciones){
    var r = await global.fetch(API + accion, opciones);
    var j = await r.json().catch(function(){ return {}; });
    if(!r.ok) throw new Error(j.status || String(r.status));
    return j;
  }

  function _contexto(t){
    var T = global.Tienda, prod = _a.prod || (T && T.producto && T.producto());
    var cat = _a.cat || (T && T._v && T._v.cat) || '';
    var o = {id: _a.id, texto: t, apodo: _ls('td_apodo') || '', producto: prod ? prod.c : ''};
    if(/^[a-z0-9-]{1,30}$/.test(cat)) o.cat = cat;
    if(_a.noHallado) o.nh = 1;
    return o;
  }

  async function enviarHumano(t){
    if(_a.enviando) return;
    _a.enviando = true;
    try{
      if(!_a.id){ _a.id = nuevoId(); _ls('td_chat', _a.id); }
      await _api('tchat', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(_contexto(t))});
      _a.noHallado = false;
      _ls('td_chat_ts', String(Date.now()));
      _poll(true);
    }catch(e){
      var d = _datos() || {};
      _burbuja('No pude enviar tu mensaje ' + (String(e.message) === 'rapido' ? '(espera un segundo)' : 'ahora') + '.' + (d.tel ? ' <a class="as-mini" target="_blank" rel="noopener" href="' + esc(global.Tienda.linkWA(d.tel, t)) + '">Escríbenos por WhatsApp</a>' : ''));
    }
    _a.enviando = false;
  }

  function activarHumano(){
    _a.humano = true;
    var e = $('asEstado'); if(e) e.textContent = 'Equipo Total Tools · te respondemos aquí';
    _chips([]);
    _burbuja('Listo. Escribe tu consulta y una persona del equipo te responde aquí (déjanos tu WhatsApp si prefieres).');
    if(_a.pendiente){ var p = _a.pendiente; _a.pendiente = ''; enviarHumano(p); _burbuja(esc(p), 'yo'); }
  }

  function _poll(reiniciar){
    if(reiniciar) _a.inicioPoll = Date.now();
    clearTimeout(_a.timer);
    if(!_a.id || Date.now() - _a.inicioPoll > POLL_MAX_MS || global.document.hidden) return;
    _a.timer = setTimeout(async function(){
      try{
        var j = await _api('tleer&id=' + encodeURIComponent(_a.id) + '&desde=' + _a.desde, {method: 'GET'});
        (j.m || []).forEach(function(m){
          _a.desde = Math.max(_a.desde, m.ts);
          if(m.q === 'a'){ _burbuja('<span class="as-quien">Equipo</span>' + esc(m.t).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')); _a.inicioPoll = Date.now(); if(!_a.abierto) _avisar(); }
        });
      }catch(e){}
      _poll(false);
    }, POLL_MS);
  }

  function _avisar(){ var b = $('tdAsesorBtn'); if(b) b.classList.add('as-nuevo'); if(global.Tienda.toast) global.Tienda.toast('El equipo te respondió'); }

  function _click(e){
    var b = e.target.closest('button'); if(!b) return;
    if(b.hasAttribute('data-ascerrar')) return cerrar();
    if(b.hasAttribute('data-vercat')){
      var id = b.getAttribute('data-vercat'), R = global.Recorrido;
      if(R && R.irAGondola && R.estado && R.estado()){ cerrar(); R.irAGondola(id); return; }
      cerrar(); if(global.Tienda.verCategoria) global.Tienda.verCategoria(id); return;
    }
    if(b.hasAttribute('data-ask')){ var q = b.getAttribute('data-ask'); if(q === 'Hablar con una persona') return activarHumano(); return preguntar(q); }
    if(b.hasAttribute('data-humano')) return activarHumano();
    if(b.hasAttribute('data-llevar')) return guiar(b.getAttribute('data-llevar'));
    if(b.hasAttribute('data-ver')){ cerrar(); global.Tienda.abrirProducto(b.getAttribute('data-ver'), true); }
  }

  function abrir(prod){
    var c = _caja();
    c.hidden = false; _a.abierto = true;
    var bt = $('tdAsesorBtn'); if(bt) bt.classList.remove('as-nuevo');
    _a.prod = prod || null;
    if(!_a.saludo){
      _a.saludo = true;
      _a.id = _ls('td_chat') || '';
      var reciente = Number(_ls('td_chat_ts') || 0);
      if(_a.id && Date.now() - reciente < 24 * 3600000){ _a.humano = true; var e = $('asEstado'); if(e) e.textContent = 'Equipo Total Tools · te respondemos aquí'; _poll(true); }
      _burbuja('¡Hola! Soy ' + (global.Recorrido && global.Recorrido.es3d && global.Recorrido.estado && global.Recorrido.estado() ? 'Delfi' : 'Toby') + '. ¿Qué herramienta buscas? Te digo si la tenemos' + (global.Recorrido && global.Recorrido.estado && global.Recorrido.estado() ? ' y te llevo hasta ella.' : '.'));
      _chips(_sugerencias());
    }
    if(prod){ _burbuja('¿Qué quieres saber de <b>' + esc(prod.n) + '</b>?' + (prod.f ? ' Puedo contarte lo que dice su ficha técnica.' : '')); _chips(prod.f ? ['¿Para qué sirve?', '¿Qué incluye?', '¿Cuánto pesa?', 'Hablar con una persona'] : ['Hablar con una persona']); }
    setTimeout(function(){ var q = $('asQ'); if(q) q.focus(); }, 60);
  }
  function cerrar(){ var c = $('asChat'); if(c) c.hidden = true; _a.abierto = false; }

  global.document.addEventListener('visibilitychange', function(){ if(!global.document.hidden && _a.id) _poll(true); });

  global.Asesor = {categoriaDe: categoriaDe, destacadosDe: destacadosDe, parecidos: parecidos, abrir: abrir, cerrar: cerrar, preguntar: preguntar, entender: entender, nuevoId: nuevoId, activarHumano: activarHumano, guiar: guiar, _a: _a};
})(window);
