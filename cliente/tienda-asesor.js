(function(global){
  'use strict';

  var API = 'https://us-central1-total-tools-24ce8.cloudfunctions.net/formApi?action=';
  var POLL_MS = 6000, POLL_MAX_MS = 15 * 60000, EQUIPO_MS = 30 * 60000;
  var FICHA_Q = /pesa|peso|kilo|inclu|trae |viene|bateria|cargador|compatib|funciona con|sirve con|medida|mide|tamano|dimension|voltaje|voltio|potencia|watt|rpm|velocidad|disco|para que sirve|caudal|presion|capacidad|motor/;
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

  var VACIAS = ['que', 'cual', 'cuanto', 'cuanta', 'como', 'la', 'el', 'los', 'las', 'de', 'del', 'esta', 'este', 'esa', 'ese', 'tiene', 'trae', 'viene', 'con', 'sin', 'para', 'por', 'su', 'sus', 'es', 'un', 'una', 'y', 'o', 'a', 'me', 'mi', 'le', 'lo', 'se', 'si', 'no', 'hay', 'necesito', 'usa', 'sirve', 'pesa', 'peso', 'mide', 'incluye', 'bateria', 'cargador', 'compatible', 'compatibles', 'medida', 'voltaje', 'potencia', 'velocidad', 'disco', 'caja', 'cuantos', 'cuantas'];
  function productoDe(q, productos){
    var T = global.Tienda;
    var cods = (String(q).toUpperCase().match(/\b[A-Z]{2,}[A-Z0-9-]{3,}\b/g) || []);
    for(var i = 0; i < cods.length; i++){ var p = T.porCodigo(productos, cods[i]); if(p) return {uno: p}; }
    var resto = norm(q).split(' ').filter(function(w){ return w.length > 1 && VACIAS.indexOf(w) < 0; }).join(' ');
    if(!resto) return null;
    var lista = T.buscar(productos, resto, 3);
    if(!lista.length) return null;
    return lista.length === 1 ? {uno: lista[0]} : {varios: lista};
  }
  function preguntaFicha(q){ return FICHA_Q.test(' ' + norm(q) + ' '); }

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

  var _a = {abierto: false, humano: false, id: '', desde: 0, timer: 0, inicioPoll: 0, prod: null, enviando: false, fallos: 0, cat: '', noHallado: false, cola: [], actividad: 0, ultimaQ: ''};
  function $(id){ return global.document.getElementById(id); }
  function _ls(k, v){ try{ if(v === undefined) return global.localStorage.getItem(k); global.localStorage.setItem(k, v); }catch(e){} return null; }
  function _datos(){ return global.Tienda && global.Tienda.datos ? global.Tienda.datos() : null; }

  function _caja(){
    var c = $('asChat');
    if(c) return c;
    c = global.document.createElement('div');
    c.id = 'asChat'; c.className = 'as-chat'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Asesor de la tienda');
    var es3d = !!(global.Recorrido && global.Recorrido.es3d && global.Recorrido.estado && global.Recorrido.estado());
    c.innerHTML = '<div class="as-cab"><img src="' + (es3d ? 'narrador/delfi.webp?v=1' : 'narrador/toby.webp?v=1') + '" alt="" class="as-ava"><div><b id="asQuien">' + (es3d ? 'Delfi' : 'Toby') + '</b><small id="asEstado">Responde al instante</small></div><button type="button" class="as-mini" data-volver-toby hidden>Volver con ' + (es3d ? 'Delfi' : 'Toby') + '</button><button type="button" class="td-ico as-grande-btn" data-asgrande aria-pressed="false" aria-label="Agrandar chat" title="Agrandar chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round"/></svg></button><button type="button" class="td-ico" data-ascerrar aria-label="Cerrar" title="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" style="fill:none;stroke:currentColor;stroke-width:2"/></svg></button></div>' +
      '<div class="as-msgs" id="asMsgs" aria-live="polite"></div><div class="as-chips" id="asChips"></div>' +
      '<form class="as-form" id="asForm"><input id="asQ" maxlength="300" autocomplete="off" placeholder="Escribe qué buscas" aria-label="Escribe tu pregunta"><button type="submit" class="td-pildora" aria-label="Enviar">Enviar</button></form>';
    global.document.body.appendChild(c);
    c.addEventListener('click', _click);
    if(global.visualViewport){ global.visualViewport.addEventListener('resize', _ajustarTeclado); global.visualViewport.addEventListener('scroll', _ajustarTeclado); }
    if(_ss('td_chat_grande') === '1') _grande(c, true);
    global.addEventListener('resize', _acomodar);
    $('asForm').addEventListener('submit', function(e){ e.preventDefault(); var q = $('asQ'); var t = q.value; q.value = ''; preguntar(t); });
    return c;
  }

  function _burbuja(html, quien){
    var m = $('asMsgs'); if(!m) return;
    var d = global.document.createElement('div');
    d.className = 'as-msg ' + (quien || 'el');
    d.innerHTML = html;
    m.appendChild(d);
    if(quien === 'yo'){ _a.ancla = d; _a.anclaT = Date.now(); }
    _verUltimo(m);
    _acomodar();
  }
  function _ss(k, v){ try{ if(v === undefined) return global.sessionStorage.getItem(k); global.sessionStorage.setItem(k, v); }catch(e){} return null; }
  function _pc(){ return global.innerWidth > 520; }
  function _verUltimo(m){
    var y = _a.ancla;
    if(_pc() && y && y.parentNode === m && Date.now() - _a.anclaT < 10000) m.scrollTop = Math.min(m.scrollHeight - m.clientHeight, y.offsetTop - 8);
    else m.scrollTop = m.scrollHeight;
  }
  function _grande(c, si){
    c.classList.toggle('as-grande', si);
    var b = c.querySelector('[data-asgrande]'); if(b){ var t = si ? 'Achicar chat' : 'Agrandar chat'; b.setAttribute('aria-pressed', String(si)); b.setAttribute('aria-label', t); b.title = t; }
    _ss('td_chat_grande', si ? '1' : '0'); _acomodar();
  }
  function _acomodar(){
    var c = $('asChat'); if(!c || c.hidden) return;
    c.style.maxHeight = ''; c.style.right = '';
    var pr = $('tdProducto'), bt = pr && !pr.hidden && pr.querySelector('[data-agregar]');
    if(!_pc() || !bt || c.classList.contains('as-grande')) return;
    var r = bt.getBoundingClientRect(), cr = c.getBoundingClientRect(), m = $('asMsgs');
    if(!r.width || r.right <= cr.left || r.bottom <= 0) return;
    var libre = global.innerHeight - 12 - (r.bottom + 12), natural = c.offsetHeight - (m ? m.clientHeight - m.scrollHeight : 0);
    if(natural <= libre || libre >= 420){ if(natural > libre) c.style.maxHeight = libre + 'px'; return; }
    if(r.left - 24 >= cr.width) c.style.right = Math.round(global.innerWidth - r.left + 12) + 'px';
  }

  function _chips(lista){
    var c = $('asChips'); if(!c) return;
    c.innerHTML = (lista || []).map(function(x){ return '<button type="button" class="as-chip" data-ask="' + esc(x) + '">' + esc(x) + '</button>'; }).join('');
  }

  function _tarjeta(p, extra){
    var enTienda = !!(global.Recorrido && global.Recorrido.estado && global.Recorrido.estado());
    return '<div class="as-prod">' + (p.t ? (global.Tienda.miniHtml ? global.Tienda.miniHtml(p, 128) : '<img src="' + escU(p.t) + '" alt="" loading="lazy">') : '<span class="as-sinfoto"></span>') +
      '<div><b>' + esc(p.n) + '</b><small>' + esc(p.c) + (p.p ? ' · S/ ' + Number(p.p).toFixed(2) : '') + (p.s === 0 ? ' · consultar' : '') + '</small>' +
      '<div class="as-acc"><button type="button" class="as-mini pri" data-agregar-c="' + esc(p.c) + '">Agregar</button>' + (enTienda ? '<button type="button" class="as-mini" data-llevar="' + esc(p.c) + '">Llévame</button>' : '') + '<button type="button" class="as-mini" data-ver="' + esc(p.c) + '">Ver</button>' + (extra || '') + '</div></div></div>';
  }
  function _escribiendo(){
    var m = $('asMsgs'); if(!m) return function(){};
    var d = global.document.createElement('div');
    d.className = 'as-msg el as-esc'; d.setAttribute('role', 'status'); d.innerHTML = 'Buscando en la ficha<span aria-hidden="true">…</span>';
    m.appendChild(d); m.scrollTop = m.scrollHeight;
    return function(){ d.remove(); };
  }
  function enEquipo(){ return _a.humano && Date.now() - _a.actividad < EQUIPO_MS; }
  function _estado(){
    var e = $('asEstado'), v = global.document.querySelector('[data-volver-toby]');
    var eq = enEquipo();
    if(e) e.textContent = eq ? 'Hablando con el equipo Total Tools' : 'Responde al instante';
    if(v) v.hidden = !eq;
  }
  function volverToby(){
    _a.humano = false; _ls('td_chat_ts', '0'); _estado();
    _burbuja('Listo, sigo yo. Pregúntame por un producto, una categoría o un dato de su ficha.');
    _chips(_sugerencias());
  }
  function responderFicha(t, p){
    var T = global.Tienda;
    if(!p.f){ _burbuja('<b>' + esc(p.n) + '</b> aún no tiene ficha técnica.' + _tarjeta(p)); _ofrecerHumano('Te lo confirma una persona del equipo.', t); return; }
    var listo = _escribiendo();
    T.fichaCompleta(p).then(function(r){
      listo();
      var res = r && r.V.responder(r.f, t);
      _a.prod = p;
      if(res){ _a.fallos = 0; _burbuja('Según la ficha de <b>' + esc(p.n) + '</b>: ' + esc(res) + _tarjeta(p)); _chips(['¿Qué incluye?', '¿Cuánto pesa?', '¿Trae batería?', 'Hablar con una persona']); return; }
      _burbuja('La ficha de <b>' + esc(p.n) + '</b> no dice eso.' + _tarjeta(p));
      _ofrecerHumano('Te lo confirma una persona del equipo.', t);
    }, function(){ listo(); _burbuja('No pude abrir la ficha ahora. Revisa tu conexión e inténtalo otra vez.'); });
  }

  function _puntos(){
    var m = $('asMsgs'); if(!m) return function(){};
    var d = global.document.createElement('div');
    d.className = 'as-msg el as-puntos'; d.setAttribute('aria-label', 'Escribiendo'); d.innerHTML = '<i></i><i></i><i></i>';
    m.appendChild(d); m.scrollTop = m.scrollHeight;
    return function(){ d.remove(); };
  }
  function _reducido(){ try{ return global.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } }
  function preguntar(texto, deBoton){
    var t = String(texto || '').trim().slice(0, 300);
    if(!t) return;
    _burbuja(esc(t), 'yo');
    _a.ultimaQ = t;
    if(enEquipo() && !deBoton){ enviarHumano(t); _a.actividad = Date.now(); return; }
    var quita = _puntos();
    setTimeout(function(){ quita(); responder(t, deBoton); }, _reducido() ? 0 : 420);
  }
  function responder(t, deBoton){
    var T = global.Tienda, d = _datos();
    if(T && T.fichaCompleta && preguntaFicha(t)){
      var actual = _a.prod || (T.producto && T.producto());
      var r = productoDe(t, d ? d.p : []);
      if(r && r.uno) return responderFicha(t, r.uno);
      if(!r && actual) return responderFicha(t, actual);
      if(r && r.varios){ _burbuja('¿De cuál producto?' + r.varios.map(function(p){ return _tarjeta(p, '<button type="button" class="as-mini" data-sobre="' + esc(p.c) + '">Este</button>'); }).join('')); return; }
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
      _burbuja('En <b>' + esc(r.cat.n) + '</b> tenemos ' + r.n + (r.n === 1 ? ' producto' : ' productos') + '. Algunos:' + r.lista.map(function(p){ return _tarjeta(p); }).join('') +
        '<div class="as-acc"><button type="button" class="as-mini pri" data-vercat="' + esc(r.cat.id) + '">' + (en3d ? 'Llévame al pasillo' : 'Ver ' + (r.n === 1 ? 'el producto' : 'los ' + r.n)) + '</button></div>');
      _chips(_sugerencias(r.cat.n).slice(0, 2).concat([VER_TODAS, 'Hablar con una persona']));
      return;
    }
    if(r.tipo === 'productos'){
      _a.fallos = 0;
      _burbuja((r.lista.length === 1 ? '¡Sí, lo tenemos!' : 'Encontré esto:') + r.lista.map(function(p){ return _tarjeta(p); }).join(''));
      if(r.lista.length === 1 && global.Recorrido && global.Recorrido.estado && global.Recorrido.estado()){ setTimeout(function(){ guiar(r.lista[0].c); }, 600); }
      _chips(['Hablar con una persona']);
      return;
    }
    _a.fallos++;
    if(_a.fallos >= 2){ _a.noHallado = true; _ofrecerHumano('Tampoco lo encuentro.', t); return; }
    var par = parecidos(t, d ? d.p : []);
    _burbuja('No encontré «' + esc(t) + '».' + (par.length ? ' ¿Quizás buscas esto?' + par.map(function(p){ return _tarjeta(p); }).join('') : ' Prueba con otra palabra, un código o elige una categoría.'));
    _chips(_sugerencias());
  }

  var VER_TODAS = 'Ver todas';
  function _sugerencias(sin){
    var d = _datos(), cats = ((d && d.cats) || []).filter(function(c){ return c.n !== sin; });
    return cats.slice(0, 3).map(function(c){ return c.n; }).concat(cats.length > 3 ? [VER_TODAS] : []);
  }
  function _todas(){
    var d = _datos(), cats = (d && d.cats) || [];
    _burbuja('Estas son todas nuestras categorías:<div class="as-todas">' + cats.map(function(c){ return '<button type="button" class="as-cat" data-ask="' + esc(c.n) + '">' + esc(c.n) + (c.q ? '<small>' + c.q + '</small>' : '') + '</button>'; }).join('') + '</div>');
    _chips(['Hablar con una persona']);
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

  function _espera(ms){ return new Promise(function(ok){ setTimeout(ok, ms); }); }
  async function enviarHumano(t){
    _a.cola.push(t);
    if(_a.enviando) return;
    _a.enviando = true;
    while(_a.cola.length){
      var x = _a.cola.shift();
      for(var intento = 0; intento < 3; intento++){
        try{
          if(!_a.id){ _a.id = nuevoId(); _ls('td_chat', _a.id); }
          await _api('tchat', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(_contexto(x))});
          _a.noHallado = false;
          _a.actividad = Date.now();
          _ls('td_chat_ts', String(_a.actividad));
          _poll(true);
          break;
        }catch(e){
          var m = String(e.message);
          if((m === 'rapido' || m === 'rate_limited') && intento < 2){ await _espera(3000); continue; }
          var d = _datos() || {};
          _burbuja('No pude enviar tu mensaje ahora.' + (d.tel ? ' <a class="as-mini" target="_blank" rel="noopener" href="' + esc(global.Tienda.linkWA(d.tel, x)) + '">Escríbenos por WhatsApp</a>' : ''));
          break;
        }
      }
      if(_a.cola.length) await _espera(2700);
    }
    _a.enviando = false;
  }

  function _mensajeEquipo(t){
    var d = _datos(), T = global.Tienda, tarjetas = [];
    var texto = String(t || '').replace(/https:\/\/[^\s]*tienda\.html\?[^\s]*[?&]p=([A-Za-z0-9._-]{2,40})[^\s]*/g, function(u, c){
      var p = d && T.porCodigo(d.p, c);
      if(!p) return u;
      tarjetas.push(p);
      return '';
    }).trim();
    return esc(texto).replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>') + tarjetas.map(function(p){ return _tarjeta(p); }).join('');
  }

  function activarHumano(){
    _a.humano = true; _a.actividad = Date.now();
    _estado();
    _chips([]);
    _burbuja('Listo. Escribe tu consulta y una persona del equipo te responde aquí (déjanos tu WhatsApp si prefieres). Puedes volver conmigo cuando quieras.');
    if(_a.pendiente){ var p = _a.pendiente; _a.pendiente = ''; enviarHumano(p); }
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
          if(m.q === 'a'){ _burbuja('<span class="as-quien">Equipo</span>' + _mensajeEquipo(m.t)); _a.inicioPoll = Date.now(); _a.humano = true; _a.actividad = Date.now(); _ls('td_chat_ts', String(_a.actividad)); _estado(); if(!_a.abierto) _avisar(); }
        });
      }catch(e){}
      _poll(false);
    }, POLL_MS);
  }

  function _avisar(){ var b = $('tdAsesorBtn'); if(b) b.classList.add('as-nuevo'); if(global.Tienda.toast) global.Tienda.toast('El equipo te respondió'); }

  function _click(e){
    var b = e.target.closest('button'); if(!b) return;
    if(b.hasAttribute('data-ascerrar')) return cerrar();
    if(b.hasAttribute('data-asgrande')) return _grande($('asChat'), !$('asChat').classList.contains('as-grande'));
    if(b.hasAttribute('data-vercat')){
      var id = b.getAttribute('data-vercat'), R = global.Recorrido;
      if(R && R.irAGondola && R.estado && R.estado()){ cerrar(); R.irAGondola(id); return; }
      cerrar(); if(global.Tienda.verCategoria) global.Tienda.verCategoria(id); return;
    }
    if(b.hasAttribute('data-volver-toby')) return volverToby();
    if(b.hasAttribute('data-agregar-c')){ if(global.Tienda.agregarCodigo) global.Tienda.agregarCodigo(b.getAttribute('data-agregar-c'), 1); return; }
    if(b.hasAttribute('data-sobre')){ var d0 = _datos(), pp = d0 && global.Tienda.porCodigo(d0.p, b.getAttribute('data-sobre')); if(pp) responderFicha(_a.ultimaQ, pp); return; }
    if(b.hasAttribute('data-inicio')){ var qi = b.getAttribute('data-inicio'); if(qi === 'humano') return activarHumano(); if(qi === 'destacados'){ _burbuja('Ver destacados', 'yo'); return _destacados(); } var qq = $('asQ'); if(qq){ qq.placeholder = 'Ej.: taladro, amoladora o un código'; qq.focus(); } return; }
    if(b.hasAttribute('data-ask')){ var q = b.getAttribute('data-ask'); if(q === 'Hablar con una persona') return activarHumano(); if(q === VER_TODAS) return _todas(); return preguntar(q, true); }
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
      if(_a.id && Date.now() - reciente < EQUIPO_MS){ _a.humano = true; _a.actividad = reciente; _poll(true); }
      else if(_a.id && Date.now() - reciente < 24 * 3600000) _poll(true);
      _estado();
      _bienvenida();
      if(_a.viejo) _burbuja('¡Hola! Soy ' + (global.Recorrido && global.Recorrido.es3d && global.Recorrido.estado && global.Recorrido.estado() ? 'Delfi' : 'Toby') + '. ¿Qué herramienta buscas? Te digo si la tenemos' + (global.Recorrido && global.Recorrido.estado && global.Recorrido.estado() ? ' y te llevo hasta ella.' : '.'));
      _chips(_sugerencias());
    }
    if(prod){ _burbuja('¿Qué quieres saber de <b>' + esc(prod.n) + '</b>?' + (prod.f ? ' Puedo contarte lo que dice su ficha técnica.' : '')); _chips(prod.f ? ['¿Para qué sirve?', '¿Qué incluye?', '¿Cuánto pesa?', 'Hablar con una persona'] : ['Hablar con una persona']); }
    _acomodar();
    setTimeout(function(){ var q = $('asQ'); if(q && !(global.matchMedia && global.matchMedia('(pointer: coarse)').matches)) q.focus(); }, 60);
  }
  function cerrar(){ var c = $('asChat'); if(c) c.hidden = true; _a.abierto = false; }
  function _bienvenida(){
    var es3d = !!(global.Recorrido && global.Recorrido.estado && global.Recorrido.estado());
    _burbuja('<b>¡Hola! Soy ' + (es3d ? 'Delfi' : 'Toby') + '.</b> ¿En qué te ayudo?' +
      '<div class="as-inicio"><button type="button" data-inicio="buscar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 21 21" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"/></svg>Busco una herramienta</button><button type="button" data-inicio="destacados"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s5 4 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3 1-5.5 1-7.5z" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"/></svg>Ver destacados</button><button type="button" data-inicio="humano"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"/></svg>Hablar con una persona</button></div>');
  }
  function _destacados(){
    var d = _datos(), l = ((d && d.p) || []).filter(function(p){ return p.de; }).slice(0, 4);
    if(!l.length) l = ((d && d.p) || []).filter(function(p){ return p.t; }).slice(0, 4);
    _burbuja('Lo más destacado de la tienda:' + l.map(function(p){ return _tarjeta(p); }).join(''));
    _chips(_sugerencias());
  }
  function _ajustarTeclado(){
    var c = $('asChat'), vv = global.visualViewport;
    if(!c || !vv || global.innerWidth > 520) return;
    c.style.height = vv.height + 'px'; c.style.top = vv.offsetTop + 'px';
    var m = $('asMsgs'); if(m) m.scrollTop = m.scrollHeight;
  }

  global.document.addEventListener('visibilitychange', function(){ if(!global.document.hidden && _a.id) _poll(true); });

  global.Asesor = {productoDe: productoDe, preguntaFicha: preguntaFicha, enEquipo: enEquipo, volverToby: volverToby, _mensajeEquipo: _mensajeEquipo, categoriaDe: categoriaDe, destacadosDe: destacadosDe, parecidos: parecidos, abrir: abrir, cerrar: cerrar, preguntar: preguntar, entender: entender, nuevoId: nuevoId, activarHumano: activarHumano, guiar: guiar, _a: _a};
})(window);
