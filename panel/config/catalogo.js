(function(global){
  'use strict';

  var MAX_ITEMS = 5000;
  var FN_FOTOS = 'https://us-central1-total-tools-24ce8.cloudfunctions.net/catalogoFotos';
  var SITIO = 'https://total-tools-24ce8.web.app/';
  var LOTE = 12;
  var POR_PAG = 40;

  var CATS = [
    {id: 'inalambricas', n: 'Inalámbricas', k: ['inalambric', 'bateria', 'cargador', '20v', '12v', 'li-ion', 'litio', 'p20s']},
    {id: 'electricas', n: 'Eléctricas', k: ['taladro', 'amoladora', 'esmeril', 'sierra circular', 'caladora', 'lijadora', 'rotomartillo', 'demoledor', 'pistola de calor', 'atornillador', 'fresadora', 'router', 'mezcladora', 'cepillo electrico', 'tronzadora', 'ingleteadora', 'sierra sable', 'pulidora']},
    {id: 'soldadura', n: 'Soldadura', k: ['soldadora', 'electrodo', 'careta', 'cautin', 'soldar']},
    {id: 'compresores', n: 'Compresores y lavado', k: ['compresor', 'hidrolavadora', 'pistola de pintar', 'neumatic', 'inflador', 'aspiradora', 'sopladora']},
    {id: 'medicion', n: 'Medición', k: ['wincha', 'flexometro', 'nivel', 'laser', 'multimetro', 'medidor', 'escuadra', 'calibrador', 'vernier', 'detector', 'pinza amperimetrica', 'telemetro', 'cinta metrica']},
    {id: 'jardin', n: 'Jardín', k: ['manguera', 'podadora', 'tijera de podar', 'motoguadana', 'desbrozadora', 'cortacesped', 'rastrillo', 'carretilla', 'aspersor', 'fumigadora', 'motosierra', 'pala', 'picota', 'machete']},
    {id: 'seguridad', n: 'Seguridad', k: ['guante', 'lente', 'casco', 'mascarilla', 'respirador', 'protector', 'chaleco', 'tapon', 'botas', 'arnes']},
    {id: 'accesorios', n: 'Accesorios', k: ['disco', 'broca', 'hoja de sierra', 'lija', 'punta', 'copa', 'mandril', 'adaptador', 'escobilla', 'cinta', 'grata', 'puntas', 'dado de impacto', 'carbon']},
    {id: 'almacenaje', n: 'Almacenaje', k: ['caja de herramientas', 'maletin', 'organizador', 'mochila', 'carrito', 'banco de trabajo', 'portaherramientas', 'bolsa']},
    {id: 'manuales', n: 'Manuales', k: ['martillo', 'alicate', 'desarmador', 'destornillador', 'llave', 'dado', 'juego', 'cincel', 'serrucho', 'tenaza', 'cuchilla', 'cutter', 'lima', 'prensa', 'sargento', 'remachadora', 'engrapadora', 'pistola de silicona', 'tijera', 'sierra de arco', 'formon', 'barreta', 'combo']}
  ];

  function _txt(v, max){ return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200); }
  function norm(t){ return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ñ/g, 'n'); }
  function clave(c){ return String(c == null ? '' : c).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function codigo(c){ var t = _txt(c, 40).toUpperCase().replace(/\s+/g, ''); return /^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(t) ? t : ''; }
  function precio(v){
    if(typeof v === 'number') return isFinite(v) && v > 0 && v < 1e6 ? Math.round(v * 100) / 100 : 0;
    var t = String(v == null ? '' : v).replace(/s\/\.?/i, '').replace(/\s+/g, '');
    if(!t) return 0;
    if(/,\d{3}(\.|$)/.test(t)) t = t.replace(/,/g, ''); else t = t.replace(',', '.');
    var n = parseFloat(t);
    return isFinite(n) && n > 0 && n < 1e6 ? Math.round(n * 100) / 100 : 0;
  }
  function stock(v){
    if(v === '' || v == null) return 1;
    if(typeof v === 'number') return v > 0 ? 1 : 0;
    var t = norm(v);
    if(/^(no|agotad|sin|0+$)/.test(t)) return 0;
    var n = parseInt(t, 10);
    return isFinite(n) ? (n > 0 ? 1 : 0) : 1;
  }

  function categoria(nombre){
    var t = ' ' + norm(nombre) + ' ';
    for(var i = 0; i < CATS.length; i++){
      for(var j = 0; j < CATS[i].k.length; j++){
        if(t.indexOf(CATS[i].k[j]) >= 0) return CATS[i].id;
      }
    }
    return 'otros';
  }
  function nombreCat(id, propias){
    var c = CATS.filter(function(x){ return x.id === id; })[0];
    if(c) return c.n;
    var p = (propias || []).filter(function(x){ return x.id === id; })[0];
    return p ? p.n : 'Otros';
  }
  function idCat(nombre){ return norm(nombre).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'otros'; }

  var CAB = {
    c: /^(c[oó]d(igo)?(\s*total)?|sku|modelo|item|ref(erencia)?)$/i,
    n: /descrip|producto|nombre|art[ií]culo/i,
    pr: /precio(?!\s*(de\s*)?(costo|compra))|p\.?\s*v\.?\s*p|p\.?\s*venta|pvp|p\.?\s*u\b/i,
    cat: /categor|familia|l[ií]nea|rubro|grupo/i,
    st: /stock|cantidad|existenc|saldo|disponib/i,
    d: /ficha|detalle|caracter[ií]st|especific/i
  };

  function leerExcel(aoa){
    var filas = Array.isArray(aoa) ? aoa : [];
    var h = -1, col = {};
    for(var i = 0; i < Math.min(filas.length, 40) && h < 0; i++){
      var r = filas[i] || [];
      for(var j = 0; j < r.length; j++){ if(CAB.c.test(_txt(r[j], 40))){ h = i; break; } }
    }
    if(h < 0) return {items: [], repetidos: [], error: 'No encontré la columna «Código»'};
    (filas[h] || []).forEach(function(v, j){
      var t = _txt(v, 60);
      if(/costo/i.test(t)) return;
      Object.keys(CAB).forEach(function(k){
        if(col[k] !== undefined) return;
        if(k === 'n' && CAB.c.test(t)) return;
        if(CAB[k].test(t)) col[k] = j;
      });
    });
    var vistos = {}, items = [], repetidos = [];
    for(var f = h + 1; f < filas.length && items.length < MAX_ITEMS; f++){
      var row = filas[f] || [];
      var c = codigo(row[col.c]);
      if(!c || !/[0-9]/.test(c)) continue;
      var k = clave(c);
      if(vistos[k]){ repetidos.push(c); continue; }
      vistos[k] = 1;
      var n = _txt(row[col.n], 120);
      var catTexto = col.cat !== undefined ? _txt(row[col.cat], 40) : '';
      items.push({c: c, n: n || c, cat: catTexto ? idCat(catTexto) : categoria(n), catN: catTexto, pr: col.pr !== undefined ? precio(row[col.pr]) : 0,
        st: col.st !== undefined ? stock(row[col.st]) : 1, d: col.d !== undefined ? _txt(row[col.d], 600) : '', de: 0, oc: 0, ft: '', fm: ''});
    }
    return {items: items, repetidos: repetidos, columnas: col};
  }

  function propiasDe(items){
    var vistas = {}, out = [];
    (items || []).forEach(function(it){
      if(it.catN && !vistas[it.cat] && !CATS.some(function(x){ return x.id === it.cat; })){ vistas[it.cat] = 1; out.push({id: it.cat, n: it.catN}); }
    });
    return out;
  }

  function fusionar(viejos, nuevos){
    var ind = {};
    (viejos || []).forEach(function(it){ ind[clave(it.c)] = it; });
    return (nuevos || []).map(function(n){
      var v = ind[clave(n.c)];
      if(!v) return n;
      return Object.assign({}, n, {de: v.de, oc: v.oc, ft: v.ft, fm: v.fm, d: n.d || v.d, cat: v.cm ? v.cat : n.cat, catN: v.cm ? v.catN : n.catN, cm: v.cm || 0, pr: n.pr || v.pr});
    });
  }

  var CAMPOS = ['c', 'n', 'cat', 'catN', 'pr', 'st', 'd', 'de', 'oc', 'ft', 'fm', 'cm'];
  var NUMEROS = {pr: 1, st: 1, de: 1, oc: 1, cm: 1};
  function aTexto(items){
    return (items || []).map(function(it){ return CAMPOS.map(function(k){ return String(it[k] == null ? '' : it[k]).replace(/[\t\n\r]+/g, ' '); }).join('\t'); }).join('\n');
  }
  function deTexto(t){
    return String(t || '').split('\n').filter(Boolean).map(function(l){
      var p = l.split('\t'), it = {};
      CAMPOS.forEach(function(k, i){ it[k] = NUMEROS[k] ? (Number(p[i]) || 0) : (p[i] || ''); });
      if(p[5] === undefined || p[5] === '') it.st = 1;
      return it;
    }).filter(function(it){ return it.c; });
  }

  function fotoDe(it, fotos){
    if(it.ft && it.fm) return {t: it.ft, m: it.fm};
    var f = (fotos || {})[it.c];
    return f && f.t ? {t: f.t, m: f.m || f.t} : null;
  }

  function slugValido(s){ return /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(String(s || '')); }
  function telefono(t){ var d = String(t || '').replace(/\D/g, ''); if(d.indexOf('51') === 0 && d.length > 9) d = d.slice(2); return /^9\d{8}$/.test(d) ? d : ''; }

  function publicable(items, fotos, meta, fichas){
    var m = meta || {};
    var visibles = (items || []).filter(function(it){ return !it.oc; });
    var propias = propiasDe(items);
    var usadas = {};
    var p = visibles.map(function(it){
      var f = fotoDe(it, fotos);
      usadas[it.cat] = (usadas[it.cat] || 0) + 1;
      var o = {c: it.c, n: it.n, k: it.cat};
      if(it.pr && m.precios !== false) o.p = it.pr;
      if(!it.st) o.s = 0;
      if(it.d) o.d = it.d;
      if(it.de) o.de = 1;
      if(f){ o.t = f.t; o.m = f.m; }
      var fi = (fichas || {})[it.c];
      if(fi && fi.f){ o.f = Number(fi.f).toString(36); if(fi.k) o.x = _txt(fi.k, 60); }
      return o;
    });
    p.sort(function(a, b){ return (b.de || 0) - (a.de || 0) || (a.t ? 0 : 1) - (b.t ? 0 : 1); });
    var orden = CATS.map(function(c){ return c.id; }).concat(propias.map(function(c){ return c.id; })).concat(['otros']);
    var cats = orden.filter(function(id, i){ return usadas[id] && orden.indexOf(id) === i; }).map(function(id){ return {id: id, n: nombreCat(id, propias), q: usadas[id]}; });
    var out = {v: 1, slug: m.slug, nombre: _txt(m.nombre, 60) || 'Total Tools', aviso: _txt(m.aviso, 120), tel: telefono(m.tel), ts: m.ts || Date.now(), cats: cats, p: p};
    var pg = pagosDe(m.pagos);
    if(pg) out.pg = pg;
    return out;
  }

  function filtrar(items, fotos, filtro, cat, q){
    var t = norm(_txt(q, 60)), k = clave(q);
    return (items || []).filter(function(it){
      if(filtro === 'sinfoto' && fotoDe(it, fotos)) return false;
      if(filtro === 'ocultos' && !it.oc) return false;
      if(filtro === 'destacados' && !it.de) return false;
      if(filtro === 'sinprecio' && it.pr) return false;
      if(cat && it.cat !== cat) return false;
      if(!t) return true;
      if(k.length >= 2 && clave(it.c).indexOf(k) >= 0) return true;
      var nn = norm(it.n);
      return t.split(' ').filter(Boolean).every(function(p){ return nn.indexOf(p) >= 0; });
    });
  }

  function linkTienda(slug, codigoProd){ return SITIO + 'tienda.html?c=' + encodeURIComponent(slug || '') + (codigoProd ? '&p=' + encodeURIComponent(codigoProd) : ''); }

  function _el(id){ return global.document.getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _escU(u){ var s = String(u || ''); return /^https:\/\//.test(s) ? _esc(s) : ''; }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _soles(n){ return n ? 'S/ ' + Number(n).toLocaleString('es-PE', {minimumFractionDigits: 2, maximumFractionDigits: 2}) : 'Sin precio'; }
  function _hace(t){ if(!t) return 'nunca'; var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'recién' : m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.round(m / 60) + ' h' : new Date(t).toLocaleDateString('es-PE'); }

  var _v = {items: [], fotos: {}, fichas: {}, meta: {}, tab: 'productos', filtro: 'todos', cat: '', q: '', pag: 1, sel: -1, cargado: false, sucio: false, trayendo: false, parar: false, progreso: ''};

  function _N(){ return global._fbBase || null; }

  async function chatsLista(){
    var N = _N(); if(!N) return [];
    var h = await N.autorizar(); h['Content-Type'] = 'application/json';
    var q = {from: [{collectionId: 'items'}], orderBy: [{field: {fieldPath: 'ts'}, direction: 'DESCENDING'}], limit: 30};
    var r = await global.fetch(N.BASE + '/' + N.RAIZ + '/tiendaChats:runQuery?key=' + N.KEY, {method: 'POST', headers: h, body: JSON.stringify({structuredQuery: q})});
    if(!r.ok) throw new Error('chats ' + r.status);
    var l = await r.json();
    return (Array.isArray(l) ? l : []).filter(function(x){ return x.document; }).map(function(x){
      var o = {}; Object.keys(x.document.fields || {}).forEach(function(k){ o[k] = N.fromFs(x.document.fields[k]); });
      o.id = String(x.document.name || '').split('/').pop();
      return o;
    });
  }

  async function chatResponder(id, texto){
    var N = _N(); if(!N) throw new Error('sin nube');
    var t = _txt(texto, 400);
    if(!t || !/^v_[A-Za-z0-9]{12,24}$/.test(id)) throw new Error('dato');
    var ahora = Date.now();
    var h = await N.autorizar(); h['Content-Type'] = 'application/json';
    var w = {update: {name: N.docName(N.RAIZ + '/tiendaChats/items/' + id), fields: {ts: N.toFs(ahora), ult: N.toFs('a'), nuevo: N.toFs(0)}}, updateMask: {fieldPaths: ['ts', 'ult', 'nuevo']},
      updateTransforms: [{fieldPath: 'm', appendMissingElements: {values: [N.toFs({q: 'a', t: t, ts: ahora})]}}], currentDocument: {exists: true}};
    var r = await global.fetch(N.BASE + ':commit?key=' + N.KEY, {method: 'POST', headers: h, body: JSON.stringify({writes: [w]})});
    if(!r.ok) throw new Error('No se pudo enviar (' + r.status + ')');
    return {q: 'a', t: t, ts: ahora};
  }

  var RESPUESTAS = ['¡Hola! Sí, lo tenemos. ¿Cuántas unidades necesitas?', 'Te paso el precio y el envío por aquí en un momento.', '¿A qué ciudad te lo enviamos?', 'Escríbenos tu WhatsApp y te mandamos el link para registrar tu pedido.', 'Por ahora no lo tenemos, pero te avisamos apenas llegue.'];

  async function cargarJuegos(){
    var N = _N(); if(!N) return;
    try{
      var d = await N.fsGet(N.RAIZ + '/tiendaJuegos');
      _v.juegos = (d && d.ruleta) || {activa: false, premios: [{t: '5% de descuento en accesorios', peso: 20, sin: false}, {t: 'Envío gratis en Lima', peso: 10, sin: false}, {t: 'Sigue intentando', peso: 70, sin: true}]};
    }catch(e){ _v.juegos = _v.juegos || {activa: false, premios: []}; }
    try{
      var h = await N.autorizar(); h['Content-Type'] = 'application/json';
      var q = {from: [{collectionId: 'giros'}], orderBy: [{field: {fieldPath: 'ts'}, direction: 'DESCENDING'}], limit: 25};
      var r = await global.fetch(N.BASE + '/' + N.RAIZ + '/tiendaJuegos:runQuery?key=' + N.KEY, {method: 'POST', headers: h, body: JSON.stringify({structuredQuery: q})});
      var l = r.ok ? await r.json() : [];
      _v.giros = (Array.isArray(l) ? l : []).filter(function(x){ return x.document; }).map(function(x){ var o = {}; Object.keys(x.document.fields || {}).forEach(function(k){ o[k] = N.fromFs(x.document.fields[k]); }); return o; });
    }catch(e){ _v.giros = []; }
    if(_v.tab === 'juegos') pintar();
  }

  async function guardarJuegos(){
    var j = _v.juegos || {activa: false, premios: []};
    var premios = (j.premios || []).map(function(p){ return {t: _txt(p.t, 40), peso: Math.max(0, Math.min(100, parseInt(p.peso, 10) || 0)), sin: !!p.sin}; }).filter(function(p){ return p.t && p.peso > 0; }).slice(0, 8);
    if(j.activa && (premios.length < 2 || !premios.some(function(p){ return !p.sin; }))){ _toast('⚠️ Pon al menos 2 opciones y un premio real para activar la ruleta'); return; }
    try{
      await _N().fsPatch(_N().RAIZ + '/tiendaJuegos', {ruleta: {activa: !!j.activa, premios: premios}});
      var leido = await _N().fsGet(_N().RAIZ + '/tiendaJuegos');
      var r = leido && leido.ruleta;
      if(!r || !!r.activa !== !!j.activa || !Array.isArray(r.premios) || r.premios.length !== premios.length){ _toast('⚠️ No quedó guardada. Vuelve a intentarlo'); return; }
      _v.juegos.premios = premios;
      _toast(j.activa ? '🎡 Ruleta guardada y activa (la tienda la muestra en 1 minuto)' : '💾 Ruleta guardada (apagada)');
      pintar();
    }
    catch(e){ _toast('⚠️ No se pudo guardar: ' + _txt(e && e.message, 80)); }
  }

  function juegosHtml(){
    var j = _v.juegos;
    if(!j) return '<div class="ct-vacio">⏳ Cargando…</div>';
    var total = (j.premios || []).reduce(function(a, p){ return a + (parseInt(p.peso, 10) || 0); }, 0) || 1;
    return '<div class="ct-card-i"><b>🎡 Ruleta del día</b><small>Cada cliente gira 1 vez al día en la tienda 3D. El premio lo decide el servidor y lleva un código (RU-…) que aparece en su pedido de WhatsApp para que lo confirmes.</small></div>' +
      '<label class="ct-chk"><input type="checkbox" id="ctRulActiva"' + (j.activa ? ' checked' : '') + '> Ruleta activa en la tienda</label>' +
      '<div class="ct-sec">Opciones (hasta 8)</div>' + (j.premios || []).map(function(p, i){
        return '<div class="ct-premio"><input class="ct-in" data-premio="' + i + '" data-campop="t" maxlength="40" value="' + _esc(p.t) + '" aria-label="Premio ' + (i + 1) + '">' +
          '<label class="ct-lbl">Chance<input class="ct-in" data-premio="' + i + '" data-campop="peso" inputmode="numeric" value="' + (parseInt(p.peso, 10) || 0) + '"></label>' +
          '<span class="ct-pct">' + Math.round((parseInt(p.peso, 10) || 0) * 100 / total) + '%</span>' +
          '<label class="ct-chk"><input type="checkbox" data-premio="' + i + '" data-campop="sin"' + (p.sin ? ' checked' : '') + '> Sin premio</label>' +
          '<button type="button" class="ct-x" data-quitarpremio="' + i + '" aria-label="Quitar opción" title="Quitar">✕</button></div>';
      }).join('') +
      ((j.premios || []).length < 8 ? '<button type="button" class="ct-b" data-agregarpremio>➕ Agregar opción</button>' : '') +
      '<button type="button" class="ct-b pri" data-guardarjuegos>💾 Guardar ruleta</button>' +
      '<div class="ct-sec">Últimos giros</div>' + ((_v.giros || []).length ? (_v.giros || []).map(function(g){ return '<div class="ct-giro"><b>' + _esc(g.cod || '—') + '</b><span>' + _esc(g.premio) + (g.extra ? ' · giro extra' : '') + '</span><small>' + _hace(g.ts) + '</small></div>'; }).join('') : '<div class="ct-nota">Todavía nadie giró.</div>') +
      '<div class="ct-nota">Además, en la tienda hay 3 Tobys escondidos por día: quien los encuentra gana un giro extra.</div>';
  }

  function chatsHtml(){
    var l = _v.chats || [];
    var sel = l.filter(function(c){ return c.id === _v.chatSel; })[0];
    if(sel){
      var msgs = (sel.m || []).slice(-60);
      return '<button type="button" class="ct-b" data-chatvolver>‹ Todas las conversaciones</button>' +
        '<div class="ct-chat-cab"><b>' + _esc(sel.apodo || 'Cliente') + '</b>' + (sel.prod || sel.cat ? '<small>Miraba: ' + _esc([sel.prod, sel.cat ? 'la categoría ' + nombreCat(sel.cat, propiasDe(_v.items)) : ''].filter(Boolean).join(' · ')) + '</small>' : '') + '</div>' +
        '<div class="ct-msgs" id="ctMsgs">' + msgs.map(function(m){ return '<div class="ct-msg ' + (m.q === 'a' ? 'yo' : '') + '"><span>' + _esc(m.t) + '</span><small>' + (m.nh ? 'Toby no lo encontró · ' : '') + _hace(m.ts) + '</small></div>'; }).join('') + '</div>' +
        '<div class="ct-fils">' + RESPUESTAS.map(function(r, i){ return '<button type="button" class="ct-fil" data-rapida="' + i + '">' + _esc(r.slice(0, 34)) + '…</button>'; }).join('') + '</div>' +
        '<div class="ct-resp"><textarea class="ct-in" id="ctRespuesta" maxlength="400" placeholder="Escribe tu respuesta" aria-label="Respuesta"></textarea><button type="button" class="ct-b pri" data-responder>Enviar</button></div>' +
        (_v.meta.slug ? '<div class="ct-nota">Para mandar un producto, escribe su código o nombre, elígelo y toca «Enviar producto»: <input class="ct-in" id="ctCodLink" list="ctProdLista" placeholder="Código o nombre" autocomplete="off" style="max-width:260px"><datalist id="ctProdLista"></datalist> <button type="button" class="ct-b" data-enviarlink>🔗 Enviar link</button></div>' : '');
    }
    if(!l.length) return '<div class="ct-vacio"><b>Sin conversaciones todavía</b><p>Cuando un cliente pida hablar con una persona desde la tienda, aparece aquí y en la campana de actividad.</p></div>';
    return '<div class="ct-n">Se actualiza solo cada pocos segundos mientras esta pestaña está abierta.</div>' + l.map(function(c){
      var ult = (c.m || []).slice(-1)[0] || {};
      return '<button type="button" class="ct-chat' + (c.ult === 'c' ? ' nuevo' : '') + '" data-chat="' + _esc(c.id) + '"><b>' + _esc(c.apodo || 'Cliente') + (c.ult === 'c' ? ' · espera respuesta' : '') + '</b><span>' + _esc((ult.q === 'a' ? 'Tú: ' : '') + (ult.t || '')) + '</span><small>' + _hace(c.ts) + '</small></button>';
    }).join('');
  }

  async function cargarChats(){
    try{ _v.chats = await chatsLista(); }catch(e){ _v.chats = _v.chats || []; }
    if(_v.tab === 'chats'){
      var txt = (_el('ctRespuesta') || {}).value || '';
      pintar();
      var r = _el('ctRespuesta'); if(r && txt){ r.value = txt; }
      var ms = _el('ctMsgs'); if(ms) ms.scrollTop = ms.scrollHeight;
    }
  }

  async function responder(texto){
    var t = _txt(texto, 400);
    if(!t || !_v.chatSel) return;
    try{
      var m = await chatResponder(_v.chatSel, t);
      var c = (_v.chats || []).filter(function(x){ return x.id === _v.chatSel; })[0];
      if(c){ c.m = (c.m || []).concat([m]); c.ult = 'a'; }
      var r = _el('ctRespuesta'); if(r) r.value = '';
      pintar();
      var ms = _el('ctMsgs'); if(ms) ms.scrollTop = ms.scrollHeight;
    }catch(e){ _toast('⚠️ ' + ((e && e.message) || 'No se pudo enviar')); }
  }

  var _tChats = 0;
  function _vigilarChats(){
    clearInterval(_tChats);
    _tChats = setInterval(function(){
      var h = _el('ctHoja');
      if(!h || !h.classList.contains('on') || _v.tab !== 'chats'){ clearInterval(_tChats); return; }
      cargarChats();
    }, 8000);
  }
  function _storageBase(){ return (global.FBConfig && global.FBConfig.STORAGE_BASE) || 'https://firebasestorage.googleapis.com/v0/b/total-tools-24ce8.firebasestorage.app/o'; }
  function _key(){ return (global.FBConfig && global.FBConfig.KEY) || (_N() && _N().KEY) || ''; }

  async function cargar(){
    var N = _N();
    if(!N) throw new Error('sin nube');
    var res = await Promise.all([N.fsGet(N.RAIZ + '/catalogo'), N.fsGet(N.RAIZ + '/catalogoItems'), N.fsGet(N.RAIZ + '/catalogoFotos'), N.fsGet(N.RAIZ + '/catalogoFichas').catch(function(){ return null; })]);
    _v.meta = res[0] || {};
    _v.items = deTexto(res[1] && res[1].t);
    _v.fotos = (res[2] && res[2].m) || {};
    _v.fichas = (res[3] && res[3].m) || {};
    _v.cargado = true;
  }

  var _tGuardar = 0;
  function itemDe(c){ return _v.items.filter(function(it){ return it.c === c; })[0] || null; }
  function coincidencias(q, excluir, max){
    var t = String(q || '').trim().toLowerCase();
    if(t.length < 2) return [];
    var k = t.toUpperCase().replace(/[^A-Z0-9]/g, '');
    var pal = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/\s+/).filter(Boolean);
    return _v.items.filter(function(it){
      if(it.c === excluir) return false;
      var n = String(it.n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      return (k.length >= 3 && it.c.indexOf(k) === 0) || pal.every(function(w){ return n.indexOf(w) >= 0; });
    }).map(function(it, i){ var n = String(it.n || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return {it: it, s: (it.c.indexOf(k) === 0 ? 0 : 2) + (n.indexOf(pal[0] || '') === 0 ? 0 : 1), i: i}; })
      .sort(function(a, b){ return a.s - b.s || a.i - b.i; }).map(function(x){ return x.it; }).slice(0, max || 8);
  }
  function codigoDeTexto(v){
    var s = String(v || '').trim();
    var m = /^([A-Za-z0-9][A-Za-z0-9._-]{1,39})\s+—/.exec(s);
    var c = codigo(m ? m[1] : s);
    if(c && itemDe(c)) return c;
    var l = coincidencias(s, '', 1);
    return l.length ? l[0].c : '';
  }
  function copiaHtml(){
    var c = _v.copia; if(!c) return '';
    var A = itemDe(c.de), B = itemDe(c.a); if(!A || !B) return '';
    var fa = fotoDe(A, _v.fotos), fi = (_v.fichas || {})[c.de], conFicha = !!(fi && fi.f);
    return '<div class="ct-copiar" role="dialog" aria-label="Copiar de ' + _esc(c.de) + ' a ' + _esc(c.a) + '"><b>Copiar de ' + _esc(c.de) + ' a ' + _esc(c.a) + '</b><small>' + _esc(B.n) + '</small><div class="ct-acc">' +
      (fa ? '<button type="button" class="ct-b" data-copiar-que="foto">🖼️ Foto</button>' : '') + (conFicha ? '<button type="button" class="ct-b" data-copiar-que="ficha">📄 Ficha técnica</button>' : '') + (fa && conFicha ? '<button type="button" class="ct-b pri" data-copiar-que="ambas">Las dos</button>' : '') +
      '<button type="button" class="ct-b" data-copiar-no>Cancelar</button></div>' + (!fa && !conFicha ? '<small>' + _esc(c.de) + ' no tiene foto ni ficha para copiar.</small>' : '') + '</div>';
  }
  function ejecutarCopia(que){
    var c = _v.copia; _v.copia = null;
    var A = c && itemDe(c.de), B = c && itemDe(c.a);
    pintar();
    if(!A || !B) return;
    if(que === 'foto' || que === 'ambas'){
      var fa = fotoDe(A, _v.fotos);
      if(fa){
        var prev = {ft: B.ft, fm: B.fm};
        B.ft = fa.t; B.fm = fa.m; _marcar(); pintar(); pintarEditor();
        var S = global.SiguientePaso, txt = '🖼️ Foto de ' + A.c + ' copiada a ' + B.c, volver = function(){ B.ft = prev.ft; B.fm = prev.fm; _marcar(); pintar(); pintarEditor(); _toast('↩️ Foto de ' + B.c + ' como antes'); };
        if(que === 'foto'){ if(S && S.ofrecerDeshacer) S.ofrecerDeshacer(txt, volver); else _toast(txt); }
      }
    }
    if(que === 'ficha' || que === 'ambas') _conFichas(function(){ global.Fichas.copiar(A.c, B.c).catch(function(e){ _toast('⚠️ No se pudo copiar la ficha: ' + ((e && e.message) || 'sin conexión')); }); });
  }

  function _marcar(){ _v.sucio = true; clearTimeout(_tGuardar); _tGuardar = setTimeout(function(){ guardar().catch(function(){ _toast('⚠️ No se pudo guardar el catálogo'); }); }, 1200); }
  async function guardar(){
    var N = _N(); if(!N) return;
    var t = aTexto(_v.items);
    if(t.length > 950000) throw new Error('muy grande');
    await N.fsPatch(N.RAIZ + '/catalogoItems', {t: t, ts: Date.now()});
    _v.meta.editado = Date.now();
    await N.fsPatch(N.RAIZ + '/catalogo', {editado: _v.meta.editado, n: _v.items.length});
    _v.sucio = false;
    var e = _el('ctGuardado'); if(e) e.textContent = '✅ Guardado';
  }

  async function subirExcel(f){
    var msg = _el('ctSubeMsg');
    try{
      if(!f || f.size > 30 * 1024 * 1024) throw new Error('Archivo muy grande');
      if(msg) msg.textContent = '⏳ Leyendo…';
      var XLSX = global.cargarXLSX ? await global.cargarXLSX() : global.XLSX;
      var wb = XLSX.read(await f.arrayBuffer(), {type: 'array'});
      var hoja = wb.SheetNames.find(function(n){ return /cat[aá]logo|productos|lista/i.test(n); }) || wb.SheetNames[0];
      var r = leerExcel(XLSX.utils.sheet_to_json(wb.Sheets[hoja], {header: 1, raw: true, defval: ''}));
      if(!r.items.length) throw new Error(r.error || 'No encontré productos con código');
      var conPrecio = r.items.filter(function(it){ return it.pr; }).length;
      var aviso = r.items.length + ' productos de la hoja «' + hoja + '» · ' + conPrecio + ' con precio' + (r.columnas.cat === undefined ? ' · categorías puestas solas por el nombre' : '') + (r.repetidos.length ? ' · ' + r.repetidos.length + ' repetidos ignorados' : '');
      if(!global.confirm('¿Cargar ' + aviso + '?\n\nLo que ya editaste (fotos, destacados, ocultos) se conserva.')){ if(msg) msg.textContent = ''; return; }
      _v.items = fusionar(_v.items, r.items);
      _v.meta.excel = {n: r.items.length, nombre: _txt(f.name, 80), ts: Date.now()};
      await guardar();
      await _N().fsPatch(_N().RAIZ + '/catalogo', {excel: _v.meta.excel});
      _toast('✅ Catálogo: ' + r.items.length + ' productos');
      _v.tab = 'fotos';
      pintar();
    }catch(e){ if(msg) msg.textContent = '⚠️ ' + ((e && e.message) || 'No se pudo leer'); }
  }

  function _pendientesFoto(){
    var ahora = Date.now();
    return _v.items.filter(function(it){
      if(fotoDe(it, _v.fotos)) return false;
      var f = _v.fotos[it.c];
      return !(f && f.x && ahora - Number(f.x) < 30 * 24 * 3600 * 1000);
    }).map(function(it){ return it.c; });
  }

  function calentar(lista){
    var urls = [];
    (lista || []).slice(0, 30).forEach(function(x){
      var m = /\/o\/catalogo%2Fimg%2F([A-Z0-9][A-Za-z0-9._-]{1,60})(?:\?[^#]*?[?&]v=([a-z0-9]{1,12}))?/.exec(String(x.m || x.t || ''));
      if(!m || !/^[A-Z0-9][A-Z0-9._-]{1,39}-[tm](-[a-z0-9]{1,12})?\.(jpg|png|webp)$/.test(m[1])) return;
      [256, 384, 640].forEach(function(w){ ['avif', 'webp'].forEach(function(f){ urls.push('https://total-tools-24ce8.web.app/img/' + w + '/' + f + '/' + m[1] + (m[2] ? '?v=' + m[2] : '')); }); });
    });
    var i = 0;
    var sig = function(){ var u = urls[i++]; if(!u) return; global.fetch(u, {mode: 'no-cors'}).catch(function(){}).then(sig); };
    for(var k = 0; k < 3; k++) sig();
    return urls.length;
  }

  async function repararFotos(){
    try{
      var h = await _N().autorizar(); h['Content-Type'] = 'application/json';
      var r = await global.fetch(FN_FOTOS, {method: 'POST', headers: h, body: JSON.stringify({reparar: true})});
      var j = await r.json().catch(function(){ return {}; });
      if(!r.ok || !j.ok) return 0;
      Object.keys(j.cambios || {}).forEach(function(c){ if(j.cambios[c]) _v.fotos[c] = j.cambios[c]; else delete _v.fotos[c]; });
      var n = (j.quitadas || 0) + (j.arregladas || 0);
      if(n) _toast('🛠️ ' + n + ' fotos perdidas se repararon; las que faltan se vuelven a traer ahora');
      return n;
    }catch(e){ return 0; }
  }

  function deSafari(){ return Object.keys(_v.fotos || {}).filter(function(c){ return _v.fotos[c] && _v.fotos[c].t; }).length; }

  function riesgoHtml(clave, etq, n){
    if(!n) return '';
    return '<details class="ct-riesgo"><summary>Zona de riesgo</summary><div class="ct-riesgo-c" data-riesgo-c="' + _esc(clave) + '"><div class="ct-nota">Las que subiste o corregiste tú se conservan, pero esto no se puede deshacer.</div><button type="button" class="ct-b ct-peligro" data-riesgo="' + _esc(clave) + '">🗑️ ' + _esc(etq) + '</button></div></details>';
  }
  var RIESGOS = {fotos: function(){ return borrarFotos(); }, fichas: function(){ return global.Fichas && global.Fichas.borrar(); }};
  var _riesgo = {clave: '', timer: 0};
  function riesgoCancelar(){ clearTimeout(_riesgo.timer); _riesgo.clave = ''; }
  function riesgoPaso(b){
    var c = b.closest('[data-riesgo-c]'); if(!c) return false;
    var clave = c.getAttribute('data-riesgo-c');
    if(b.hasAttribute('data-riesgo')){
      c.innerHTML = '<label class="ct-lbl">Escribe <b>BORRAR</b> para continuar<input class="ct-in" data-riesgo-in autocomplete="off" autocapitalize="characters" spellcheck="false"></label><div class="ct-acc"><button type="button" class="ct-b ct-peligro" data-riesgo-si disabled>Borrar (empieza en 10 s)</button><button type="button" class="ct-b" data-riesgo-no>Cancelar</button></div>';
      var inp = c.querySelector('[data-riesgo-in]');
      inp.oninput = function(){ c.querySelector('[data-riesgo-si]').disabled = inp.value.trim() !== 'BORRAR'; };
      try{ inp.focus(); }catch(e){}
      return true;
    }
    if(b.hasAttribute('data-riesgo-no')){ riesgoCancelar(); pintar(); return true; }
    if(b.hasAttribute('data-riesgo-si')){
      var campo = c.querySelector('[data-riesgo-in]');
      if(!campo || campo.value.trim() !== 'BORRAR' || _riesgo.clave) return true;
      var s = 10; campo.disabled = true; b.disabled = true;
      _riesgo.clave = clave;
      var tick = function(){
        if(_riesgo.clave !== clave) return;
        if(!b.isConnected){ riesgoCancelar(); return; }
        if(s <= 0){ _riesgo.clave = ''; b.textContent = 'Borrando…'; var f = RIESGOS[clave]; if(f) f(); return; }
        b.textContent = 'Se borra en ' + s + ' s'; s--;
        _riesgo.timer = setTimeout(tick, 1000);
      };
      tick();
      return true;
    }
    return false;
  }

  async function borrarFotos(){
    if(_v.trayendo) return;
    try{
      _toast('⏳ Borrando fotos…');
      var h = await _N().autorizar(); h['Content-Type'] = 'application/json';
      var r = await global.fetch(FN_FOTOS, {method: 'POST', headers: h, body: JSON.stringify({borrar: true})});
      var j = await r.json().catch(function(){ return {}; });
      if(!r.ok || !j.ok) throw new Error(j.motivo || ('error ' + r.status));
      _v.fotos = {};
      _v.progreso = '';
      _toast('🗑️ ' + (j.borradas || 0) + ' fotos borradas. Vuelve a publicar para que la tienda se actualice.');
      pintar();
    }catch(e){ _toast('⚠️ No se pudo borrar: ' + ((e && e.message) || 'sin conexión')); }
  }

  async function traerFotos(limite){
    if(_v.trayendo) return;
    var faltan = _pendientesFoto();
    if(limite) faltan = faltan.slice(0, limite);
    if(!faltan.length){ _toast('Todas las fotos posibles ya están'); return; }
    _v.trayendo = true; _v.parar = false;
    var total = faltan.length, hechas = 0, encontradas = 0;
    try{
      while(faltan.length && !_v.parar){
        var lote = faltan.splice(0, LOTE);
        var h = await _N().autorizar(); h['Content-Type'] = 'application/json';
        var r = await global.fetch(FN_FOTOS, {method: 'POST', headers: h, body: JSON.stringify({codigos: lote})});
        var j = await r.json().catch(function(){ return {}; });
        if(!r.ok || !j.ok) throw new Error(j.motivo || ('error ' + r.status));
        Object.keys(j.hechos || {}).forEach(function(c){ _v.fotos[c] = j.hechos[c]; if(j.hechos[c].t) encontradas++; });
        hechas += lote.length;
        _v.progreso = hechas + ' de ' + total + ' · ' + encontradas + ' fotos encontradas';
        if(_v.tab === 'fotos') pintar();
      }
      _toast('🖼️ ' + encontradas + ' fotos nuevas de Safari');
    }catch(e){
      _toast('⚠️ Se detuvo la búsqueda de fotos: ' + ((e && e.message) || 'sin conexión'));
    }
    _v.trayendo = false;
    pintar();
  }

  function _achicar(file, lado){
    return new Promise(function(ok, mal){
      var img = new global.Image();
      var u = global.URL.createObjectURL(file);
      img.onload = function(){
        var esc = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
        var cv = global.document.createElement('canvas');
        cv.width = Math.round(img.naturalWidth * esc); cv.height = Math.round(img.naturalHeight * esc);
        var cx = cv.getContext('2d'); cx.fillStyle = 'white'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
        global.URL.revokeObjectURL(u);
        cv.toBlob(function(b){ b ? ok(b) : mal(new Error('imagen')); }, 'image/webp', 0.82);
      };
      img.onerror = function(){ global.URL.revokeObjectURL(u); mal(new Error('imagen')); };
      img.src = u;
    });
  }

  async function _subirArchivo(ruta, blob, tipo){
    var enc = encodeURIComponent(ruta);
    var tok = await global._authToken();
    var r = await global.fetch(_storageBase() + '/' + enc + '?uploadType=media&name=' + enc + '&key=' + _key(), {method: 'POST', headers: {'Content-Type': tipo, 'Authorization': 'Bearer ' + tok}, body: blob});
    if(!r.ok) throw new Error('No se pudo subir (' + r.status + ')');
    return _storageBase() + '/' + enc + '?alt=media';
  }

  function _cachear(rutas){
    _N().autorizar().then(function(h){ h['Content-Type'] = 'application/json'; return global.fetch(FN_FOTOS, {method: 'POST', headers: h, body: JSON.stringify({cache: rutas})}); }).catch(function(){});
  }

  async function subirFoto(i, file){
    var it = _v.items[i];
    if(!it || !file) return;
    try{
      if(file.size > 15 * 1024 * 1024) throw new Error('Foto muy grande');
      _toast('⏳ Subiendo foto…');
      var v = Date.now().toString(36);
      var chica = await _achicar(file, 480), grande = await _achicar(file, 1100);
      it.ft = await _subirArchivo('catalogo/img/' + it.c + '-t-' + v + '.webp', chica, 'image/webp');
      it.fm = await _subirArchivo('catalogo/img/' + it.c + '-m-' + v + '.webp', grande, 'image/webp');
      _cachear(['catalogo/img/' + it.c + '-t-' + v + '.webp', 'catalogo/img/' + it.c + '-m-' + v + '.webp']);
      _marcar();
      _toast('✅ Foto lista');
      pintar();
    }catch(e){ _toast('⚠️ ' + ((e && e.message) || 'No se pudo subir la foto')); }
  }

  async function publicar(){
    var m = _v.meta;
    var slug = _txt((_el('ctSlug') || {}).value || m.slug, 40).toLowerCase();
    if(!slugValido(slug)){ _toast('⚠️ El nombre del link solo lleva letras, números y guiones (3 a 40)'); return; }
    m.slug = slug;
    m.nombre = _txt((_el('ctNombre') || {}).value || m.nombre || 'Total Tools', 60);
    var ea = _el('ctAviso'), ep = _el('ctSinPrecios');
    if(ea) m.aviso = _txt(ea.value, 120);
    if(ep) m.precios = !ep.checked;
    if(_el('ctPgY')) m.pagos = leerPagos();
    m.tel = (global.S && global.S.config && global.S.config.phone) || m.tel || '';
    m.ts = Date.now();
    var json = publicable(_v.items, _v.fotos, m, _v.fichas);
    if(!json.p.length){ _toast('⚠️ No hay productos visibles para publicar'); return; }
    if(_v.publicando) return;
    _v.publicando = true;
    var bp = global.document.querySelector('[data-publicar]'); if(bp){ bp.disabled = true; bp.setAttribute('aria-busy', 'true'); bp.textContent = '⏳ Publicando…'; }
    try{ var hc = await _N().autorizar(); hc['Content-Type'] = 'application/json'; global.fetch(FN_FOTOS, {method: 'POST', headers: hc, body: JSON.stringify({cors: true})}).catch(function(){}); }catch(e){}
    try{
      if(_v.sucio) await guardar();
      var cuerpo = JSON.stringify(json);
      var url = await _subirArchivo('catalogo/' + slug + '.json', new global.Blob([cuerpo], {type: 'application/json'}), 'application/json');
      try{
        var h = await _N().autorizar(); h['Content-Type'] = 'application/json';
        await global.fetch(_storageBase() + '/' + encodeURIComponent('catalogo/' + slug + '.json') + '?key=' + _key(), {method: 'PATCH', headers: h, body: JSON.stringify({cacheControl: 'public, max-age=60'})});
      }catch(e){}
      await _N().fsPatch(_N().RAIZ + '/catalogo', {slug: slug, nombre: m.nombre, aviso: m.aviso, precios: m.precios, pagos: m.pagos || {}, publicado: m.ts, pubN: json.p.length, url: url});
      m.publicado = m.ts; m.pubN = json.p.length;
      _toast('🚀 Catálogo publicado: ' + json.p.length + ' productos');
      calentar(json.p);
    }catch(e){ _toast('⚠️ ' + ((e && e.message) || 'No se pudo publicar')); }
    _v.publicando = false;
    pintar();
  }

  function _copiar(t){
    try{ global.navigator.clipboard.writeText(t).then(function(){ _toast('📋 Link copiado'); }, function(){ global.prompt('Copia el link:', t); }); }catch(e){ global.prompt('Copia el link:', t); }
  }

  function _foto(it, cls){
    var f = fotoDe(it, _v.fotos);
    return f ? '<img class="' + cls + '" src="' + _escU(f.t) + '" alt="" loading="lazy" decoding="async" draggable="false">' : '<span class="' + cls + ' ct-sinfoto" aria-hidden="true">' + _esc(it.c.slice(0, 6)) + '</span>';
  }

  function _catsUsadas(){
    var vistas = {};
    _v.items.forEach(function(it){ vistas[it.cat] = (vistas[it.cat] || 0) + 1; });
    var propias = propiasDe(_v.items);
    return Object.keys(vistas).map(function(id){ return {id: id, n: nombreCat(id, propias), q: vistas[id]}; }).sort(function(a, b){ return b.q - a.q; });
  }

  function productosHtml(){
    if(!_v.items.length) return '<div class="ct-vacio"><b>Todavía no hay productos</b><p>Sube tu Excel con las columnas Código, Descripción, Precio y (si tienes) Categoría y Stock.</p><button type="button" class="ct-b pri" data-tab="excel">📤 Subir Excel</button></div>';
    var lista = filtrar(_v.items, _v.fotos, _v.filtro, _v.cat, _v.q);
    var vis = lista.slice(0, _v.pag * POR_PAG);
    var fil = {todos: 'Todos', sinfoto: 'Sin foto', destacados: 'Destacados', ocultos: 'Ocultos', sinprecio: 'Sin precio'};
    return '<input class="ct-in" id="ctQ" type="search" placeholder="Buscar por código o nombre" value="' + _esc(_v.q) + '" aria-label="Buscar producto">' +
      '<div class="ct-fils">' + Object.keys(fil).map(function(k){ return '<button type="button" class="ct-fil" data-filtro="' + k + '" aria-pressed="' + (_v.filtro === k) + '">' + fil[k] + '</button>'; }).join('') + '</div>' +
      '<div class="ct-fils">' + [{id: '', n: 'Todas', q: _v.items.length}].concat(_catsUsadas()).map(function(c){ return '<button type="button" class="ct-fil" data-cat="' + _esc(c.id) + '" aria-pressed="' + (_v.cat === c.id) + '">' + _esc(c.n) + ' · ' + c.q + '</button>'; }).join('') + '</div>' +
      '<div class="ct-n">' + lista.length + ' productos · <span id="ctGuardado">' + (_v.sucio ? 'Guardando…' : '') + '</span></div>' +
      '<div class="ct-grilla">' + vis.map(function(it){
        var i = _v.items.indexOf(it);
        return '<button type="button" class="ct-card' + (it.oc ? ' oc' : '') + '" data-editar="' + i + '" data-c="' + _esc(it.c) + '" draggable="true" aria-label="Editar ' + _esc(it.c) + '">' + _foto(it, 'ct-img') +
          (it.de ? '<span class="ct-estrella" aria-hidden="true">⭐</span>' : '') +
          '<span class="ct-cod">' + _esc(it.c) + '</span><span class="ct-nom">' + _esc(it.n) + '</span><span class="ct-pr">' + _soles(it.pr) + '</span></button>';
      }).join('') + '</div>' +
      (lista.length > vis.length ? '<button type="button" class="ct-b" data-mas>Ver más (' + (lista.length - vis.length) + ')</button>' : '');
  }

  function editorHtml(){
    var it = _v.items[_v.sel];
    if(!it) return '';
    var cats = CATS.concat(propiasDe(_v.items)).concat([{id: 'otros', n: 'Otros'}]);
    return '<div class="ct-editor" role="dialog" aria-label="Editar producto"><div class="ct-ed-cab"><b>' + _esc(it.c) + '</b><button type="button" class="ct-x" data-cerrar-ed aria-label="Cerrar" title="Cerrar">✕</button></div>' +
      '<div class="ct-ed-foto">' + _foto(it, 'ct-img-g') + '<div class="ct-acc"><label class="ct-b">📷 Foto<input type="file" accept="image/*" data-foto="' + _v.sel + '" hidden></label>' + (it.ft ? '<button type="button" class="ct-b" data-sinmanual>Usar la de Safari</button>' : '') + '</div></div>' +
      '<label class="ct-lbl">Nombre<input class="ct-in" data-campo="n" maxlength="120" value="' + _esc(it.n) + '"></label>' +
      '<div class="ct-dos"><label class="ct-lbl">Precio S/<input class="ct-in" data-campo="pr" inputmode="decimal" value="' + (it.pr || '') + '"></label>' +
      '<label class="ct-lbl">Disponible<select class="ct-in" data-campo="st"><option value="1"' + (it.st ? ' selected' : '') + '>Hay</option><option value="0"' + (!it.st ? ' selected' : '') + '>Consultar</option></select></label></div>' +
      '<label class="ct-lbl">Categoría<select class="ct-in" data-campo="cat">' + cats.map(function(c){ return '<option value="' + _esc(c.id) + '"' + (c.id === it.cat ? ' selected' : '') + '>' + _esc(c.n) + '</option>'; }).join('') + '<option value="__nueva">➕ Nueva categoría…</option></select></label>' +
      '<button type="button" class="ct-b" data-fi="abrir" data-c="' + _esc(it.c) + '">📄 Ficha técnica' + (_v.fichas[it.c] && _v.fichas[it.c].f ? ' (' + (_v.fichas[it.c].ed ? 'corregida' : (_v.fichas[it.c].n || 0) + ' datos') + ')' : ' (sin ficha)') + '</button>' +
      '<button type="button" class="ct-b" data-copiar-buscar>📋 Copiar foto o ficha de otro producto</button>' + (_v.copiaBusca ? '<div class="ct-copia-busca"><input class="ct-in" id="ctCopiarQ" placeholder="Código o nombre del producto de origen" autocomplete="off" aria-label="Buscar producto de origen"><div id="ctCopiarRes" class="ct-acc"></div></div>' : '') +
      '<label class="ct-lbl">Descripción corta<textarea class="ct-in ct-area" data-campo="d" maxlength="600">' + _esc(it.d) + '</textarea></label>' +
      '<div class="ct-acc"><button type="button" class="ct-b" data-alt="de" aria-pressed="' + !!it.de + '">⭐ Destacado</button><button type="button" class="ct-b" data-alt="oc" aria-pressed="' + !!it.oc + '">🙈 Oculto</button></div>' +
      (_v.meta.slug ? '<button type="button" class="ct-b" data-copiar="' + _esc(linkTienda(_v.meta.slug, it.c)) + '">🔗 Copiar link de este producto</button>' : '') + '</div>';
  }

  function excelHtml(){
    var e = _v.meta.excel || {};
    return '<div class="ct-card-i"><b>Último Excel</b><small>' + (e.n ? e.n + ' productos · ' + _esc(e.nombre || '') + ' · ' + _hace(e.ts) : 'Todavía no subiste ninguno') + '</small></div>' +
      '<label class="ct-b pri ct-subir">📤 Subir Excel del catálogo<input type="file" id="ctArchivo" accept=".xlsx,.xls,.csv" hidden></label>' +
      '<div class="ct-nota">Columnas que entiendo: <b>Código</b> (obligatoria), <b>Descripción</b>, <b>Precio</b>, <b>Categoría</b>, <b>Stock</b> y <b>Ficha</b>. Si no hay categoría, la pongo sola según el nombre (taladro → Eléctricas, wincha → Medición…). Volver a subir actualiza precios y nombres sin perder fotos ni destacados.</div><div id="ctSubeMsg" class="ct-aviso" role="status" aria-live="polite"></div>';
  }

  function fotosHtml(){
    var con = _v.items.filter(function(it){ return fotoDe(it, _v.fotos); }).length;
    var faltan = _pendientesFoto().length;
    var pct = _v.items.length ? Math.round(con * 100 / _v.items.length) : 0;
    var sin = _v.items.filter(function(it){ return !fotoDe(it, _v.fotos); });
    return '<div class="ct-card-i"><b>' + con + ' de ' + _v.items.length + ' productos con foto</b><span class="ct-barra"><i style="width:' + pct + '%"></i></span><small>' + faltan + ' por buscar en safari.com.pe</small></div>' +
      (_v.trayendo ? '<div class="ct-aviso info" role="status" aria-live="polite">⏳ ' + _esc(_v.progreso || 'Buscando…') + '</div><button type="button" class="ct-b" data-parar>Detener</button>' :
        '<button type="button" class="ct-b pri" data-fi="completar">✨ Completar catálogo (fotos y fichas)</button>' + riesgoHtml('fotos', deSafari() === 1 ? 'Borrar la foto traída de Safari' : 'Borrar las ' + deSafari() + ' fotos traídas de Safari', deSafari())) +
      '<div class="ct-nota">Cada foto se busca <b>una sola vez</b> por código y queda guardada en tu Firebase. Si un código no aparece, se vuelve a intentar en 30 días. Puedes cambiar cualquier foto por la tuya. Usa fotos que tengas permiso de usar.</div>' +
      (sin.length ? '<div class="ct-sec">Sin foto (' + sin.length + ')</div><div class="ct-grilla">' + sin.slice(0, 60).map(function(it){ var i = _v.items.indexOf(it); return '<button type="button" class="ct-card" data-editar="' + i + '" aria-label="Poner foto a ' + _esc(it.c) + '">' + _foto(it, 'ct-img') + '<span class="ct-cod">' + _esc(it.c) + '</span><span class="ct-nom">' + _esc(it.n) + '</span></button>'; }).join('') + '</div>' : '');
  }

  function pagosDe(x){
    if(!x || typeof x !== 'object') return null;
    var cel = function(v){ var d = String(v == null ? '' : v).replace(/\D/g, ''); return /^9\d{8}$/.test(d) ? d : ''; };
    var o = {};
    if(cel(x.y)) o.y = cel(x.y);
    if(cel(x.pl)) o.pl = cel(x.pl);
    var b = (Array.isArray(x.b) ? x.b : []).slice(0, 3).map(function(k){ k = k || {}; var c = String(k.c || '').replace(/[^\d-]/g, '').slice(0, 24), i = String(k.i || '').replace(/\D/g, ''); return {n: _txt(k.n, 20), c: c.replace(/\D/g, '').length >= 6 ? c : '', i: i.length === 20 ? i : ''}; }).filter(function(k){ return k.n && (k.c || k.i); });
    if(b.length) o.b = b;
    if(_txt(x.ti, 60)) o.ti = _txt(x.ti, 60);
    if(x.ce) o.ce = 1;
    return (o.y || o.pl || o.b || o.ce) ? o : null;
  }
  function leerPagos(){
    var v = function(id){ return ((_el(id) || {}).value || '').trim(); };
    var b = [0, 1].map(function(i){ return {n: v('ctPgBn' + i), c: v('ctPgBc' + i), i: v('ctPgBi' + i)}; });
    return {y: v('ctPgY'), pl: v('ctPgPl'), ti: v('ctPgTi'), ce: !!(_el('ctPgCe') || {}).checked, b: b};
  }
  function pagosHtml(){
    var pg = _v.meta.pagos || {}, b = pg.b || [];
    var cam = function(id, etq, val, extra){ return '<label class="ct-lbl">' + etq + '<input class="ct-in" id="' + id + '" value="' + _esc(val || '') + '" ' + extra + '></label>'; };
    var mal = function(val, ok){ return val && !ok ? '<small class="ct-err">Revisa este dato: no se publicará así.</small>' : ''; };
    var limpio = pagosDe(pg) || {};
    return '<details class="ct-pagos"' + (pagosDe(pg) ? '' : ' open') + '><summary>💳 Medios de pago en la caja</summary>' +
      '<div class="ct-nota">Se muestran en el carrito y en la caja de la tienda 3D, con botón para copiar. Deja vacío lo que no uses.</div>' +
      cam('ctPgY', 'Yape (celular)', pg.y, 'inputmode="numeric" maxlength="11" placeholder="9XX XXX XXX"') + mal(pg.y, limpio.y) +
      cam('ctPgPl', 'Plin (celular)', pg.pl, 'inputmode="numeric" maxlength="11" placeholder="9XX XXX XXX"') + mal(pg.pl, limpio.pl) +
      [0, 1].map(function(i){ var k = b[i] || {}; return '<div class="ct-fila3">' + cam('ctPgBn' + i, 'Banco ' + (i + 1), k.n, 'maxlength="20" placeholder="BCP"') + cam('ctPgBc' + i, 'Cuenta', k.c, 'inputmode="numeric" maxlength="24"') + cam('ctPgBi' + i, 'CCI (20 dígitos)', k.i, 'inputmode="numeric" maxlength="20"') + '</div>' + mal(k.i, String(k.i || '').replace(/\D/g, '').length === 20) + mal(k.c, String(k.c || '').replace(/\D/g, '').length >= 6); }).join('') +
      cam('ctPgTi', 'Titular (nombre que verá el cliente al pagar)', pg.ti, 'maxlength="60"') +
      '<label class="ct-chk"><input type="checkbox" id="ctPgCe"' + (pg.ce ? ' checked' : '') + '> Acepto pago contra entrega</label></details>';
  }

  function publicarHtml(){
    var m = _v.meta;
    var link = m.slug ? linkTienda(m.slug) : '';
    var pendiente = m.publicado && m.editado && m.editado > m.publicado;
    return '<label class="ct-lbl">Nombre de la tienda<input class="ct-in" id="ctNombre" maxlength="60" value="' + _esc(m.nombre || 'Total Tools') + '"></label>' +
      '<label class="ct-lbl">Link (solo letras, números y guiones)<input class="ct-in" id="ctSlug" maxlength="40" value="' + _esc(m.slug || 'total') + '" autocapitalize="off"></label>' +
      '<label class="ct-lbl">Aviso de arriba (opcional)<input class="ct-in" id="ctAviso" maxlength="120" placeholder="Envíos a todo el Perú" value="' + _esc(m.aviso || '') + '"></label>' +
      '<label class="ct-chk"><input type="checkbox" id="ctSinPrecios"' + (m.precios === false ? ' checked' : '') + '> Ocultar precios (mostrar «Consultar»)</label>' + pagosHtml() +
      '<div class="ct-card-i"><b>' + (m.publicado ? 'Publicado ' + _hace(m.publicado) + ' · ' + (m.pubN || 0) + ' productos' : 'Todavía no está publicado') + '</b>' + (pendiente ? '<small>⚠️ Hay cambios sin publicar</small>' : '') + '</div>' +
      '<button type="button" class="ct-b pri" data-publicar' + (_v.publicando ? ' disabled aria-busy="true">⏳ Publicando…' : '>🚀 Publicar ahora') + '</button>' +
      (link && m.publicado ? '<div class="ct-acc"><button type="button" class="ct-b" data-copiar="' + _esc(link) + '">📋 Copiar link</button><a class="ct-b" href="https://wa.me/?text=' + _esc(encodeURIComponent('Mira nuestro catálogo: ' + link)) + '" target="_blank" rel="noopener">💬 Compartir</a><a class="ct-b" href="' + _esc(link) + '" target="_blank" rel="noopener">👁️ Ver tienda</a></div><div class="ct-link">' + _esc(link) + '</div>' : '') +
      '<div class="ct-nota">Publicar crea un solo archivo liviano que tus clientes abren al instante. Abrirlo no gasta lecturas de tu base de datos.</div>';
  }

  var ESTILOS = '.ct-hoja{position:fixed;inset:0;z-index:9990;display:none;align-items:flex-end;justify-content:center;background:color-mix(in srgb,var(--negro) 55%,transparent)}.ct-hoja.on{display:flex}.ct-cuerpo{position:relative;width:min(900px,100vw);height:94vh;overflow:auto;background:var(--superficie);color:var(--texto);border-radius:16px 16px 0 0;padding:14px 16px 24px;border:1px solid var(--borde-fuerte);box-sizing:border-box}.ct-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.ct-cab h3{margin:0;font-size:16px}.ct-x{min-width:36px;min-height:36px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.ct-tabs{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-bottom:10px}.ct-tab{min-height:48px;line-height:1.25;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;font-weight:700;cursor:pointer}.ct-tab[aria-selected="true"]{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.ct-in{width:100%;min-height:44px;border-radius:12px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:15px;padding:8px 12px;box-sizing:border-box;margin:4px 0}.ct-area{min-height:90px;resize:vertical}.ct-lbl{display:block;font-size:12px;color:var(--text2);margin-top:6px}.ct-dos{display:grid;grid-template-columns:1fr 1fr;gap:8px}.ct-chk{display:flex;gap:8px;align-items:center;font-size:14px;margin:10px 0;min-height:32px}.ct-acc{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.ct-b{flex:1;min-height:44px;padding:6px 12px;border-radius:12px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:14px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px;text-decoration:none;box-sizing:border-box;margin:4px 0}.ct-b.pri{background:var(--accion);color:var(--sobre-accion);border-color:transparent;width:100%}.ct-b[aria-pressed="true"]{background:color-mix(in srgb,var(--accion) 18%,transparent);border-color:var(--accion)}.ct-b[disabled]{opacity:.5;cursor:default}.ct-subir{width:100%}.ct-fils{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:4px 0}.ct-fil{flex:0 0 auto;min-height:34px;padding:0 12px;border-radius:99px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;font-weight:700;cursor:pointer}.ct-fil[aria-pressed="true"]{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.ct-n{font-size:12px;color:var(--text2);margin:6px 0}.ct-grilla{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:6px}.ct-card{position:relative;display:grid;gap:2px;text-align:left;padding:6px;border-radius:12px;border:1px solid var(--borde);background:var(--fondo);color:var(--texto);font:inherit;cursor:pointer;min-width:0}.ct-card.oc{opacity:.45}.ct-img{width:100%;aspect-ratio:1;object-fit:contain;background:var(--blanco);border-radius:8px}.ct-sinfoto{display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;color:var(--text2);background:var(--superficie);border:1px dashed var(--borde-fuerte)}.ct-cod{font-size:11px;font-weight:800;font-family:ui-monospace,monospace}.ct-nom{font-size:11px;color:var(--text2);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.ct-pr{font-size:12px;font-weight:700}.ct-estrella{position:absolute;top:8px;right:8px}.ct-editor{position:fixed;right:0;bottom:0;width:min(420px,100vw);max-height:90vh;overflow:auto;background:var(--superficie);border:1px solid var(--borde-fuerte);border-radius:16px 16px 0 0;padding:14px;box-sizing:border-box;box-shadow:0 -8px 30px color-mix(in srgb,var(--negro) 30%,transparent);z-index:2}.ct-ed-cab{display:flex;justify-content:space-between;align-items:center;font-family:ui-monospace,monospace}.ct-ed-foto{display:grid;gap:4px;margin:8px 0}.ct-img-g{width:100%;max-height:240px;aspect-ratio:1;object-fit:contain;background:var(--blanco);border-radius:12px}.ct-card-i{border:1px solid var(--borde-fuerte);border-radius:12px;padding:12px;margin:8px 0;display:grid;gap:6px}.ct-card-i small{color:var(--text2);font-size:12px}.ct-barra{display:block;height:10px;border-radius:99px;background:var(--borde);overflow:hidden}.ct-barra i{display:block;height:100%;background:var(--accion)}.ct-nota{color:var(--text2);font-size:12px;margin:8px 0;line-height:1.45}.ct-aviso{font-size:14px;font-weight:700;margin:6px 0}.ct-aviso.info{padding:10px 12px;border-radius:10px;background:color-mix(in srgb,var(--accion) 14%,transparent)}.ct-sec{font-size:12px;font-weight:700;margin:14px 0 6px;text-transform:uppercase;letter-spacing:.5px;color:var(--text2)}.ct-vacio{text-align:center;padding:30px 10px}.ct-vacio p{color:var(--text2);font-size:13px}.ct-link{font-size:12px;font-family:ui-monospace,monospace;word-break:break-all;color:var(--text2)}@media (min-width:700px){.ct-grilla{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}}.ct-chat{display:grid;gap:2px;width:100%;text-align:left;padding:10px;border:none;border-bottom:1px solid var(--borde);background:transparent;color:var(--texto);font:inherit;cursor:pointer;min-height:56px}.ct-chat span{font-size:13px;color:var(--text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ct-chat small{font-size:11px;color:var(--text2)}.ct-chat.nuevo b{color:var(--accion-texto)}.ct-chat-cab{display:grid;gap:2px;margin:6px 0}.ct-chat-cab small{color:var(--text2);font-size:12px}.ct-msgs{display:grid;gap:6px;max-height:44vh;overflow:auto;padding:8px;border:1px solid var(--borde);border-radius:12px;background:var(--fondo)}.ct-msg{display:grid;justify-items:start;gap:2px}.ct-msg span{max-width:85%;padding:8px 12px;border-radius:14px 14px 14px 4px;background:var(--superficie-2);font-size:14px;line-height:1.4;white-space:pre-wrap;word-break:break-word}.ct-msg.yo{justify-items:end}.ct-msg.yo span{background:var(--accion);color:var(--sobre-accion);border-radius:14px 14px 4px 14px}.ct-msg small{font-size:10px;color:var(--text2)}.ct-resp{display:grid;grid-template-columns:1fr auto;gap:6px;align-items:end}.ct-resp .ct-b.pri{width:auto}.ct-premio{display:grid;grid-template-columns:minmax(0,1fr) 84px 44px auto 40px;gap:6px;align-items:center;margin:4px 0}.ct-premio .ct-lbl{margin:0}.ct-pct{font-size:12px;color:var(--text2);text-align:right}.ct-copiar{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:9995;width:min(520px,calc(100vw - 24px));display:grid;gap:6px;padding:16px;border-radius:16px;background:var(--superficie);border:1px solid var(--borde-fuerte);box-shadow:var(--sombra)}.ct-copiar small{color:var(--text2)}.ct-card.ct-sobre{outline:3px dashed var(--accion);outline-offset:2px}.ct-card.ct-arrastra{opacity:.5}.ct-copia-busca{display:grid;gap:6px;margin:6px 0}.ct-pend{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.ct-pend .ct-b{flex:0 0 auto;margin:0}.ct-giro{display:grid;grid-template-columns:110px 1fr auto;gap:8px;font-size:13px;padding:6px 0;border-bottom:1px solid var(--borde)}.ct-giro b{font-family:ui-monospace,monospace}.ct-giro small{color:var(--text2);font-size:11px}@media (max-width:520px){.ct-premio{grid-template-columns:1fr 70px 40px}}@media (max-width:600px){.ct-tabs{display:flex;overflow-x:auto;scrollbar-width:none}.ct-tab{flex:0 0 68px}}.ct-pagos{border:1px solid var(--g5);border-radius:12px;padding:10px 12px;margin:10px 0}.ct-pagos summary{cursor:pointer;font-weight:700;min-height:32px;display:flex;align-items:center}.ct-fila3{display:grid;grid-template-columns:1fr 1fr 1.4fr;gap:8px}@media (max-width:560px){.ct-fila3{grid-template-columns:1fr}}.ct-err{color:var(--peligro-fuerte);font-size:12px}.ct-riesgo{margin:14px 0 6px;border:1px dashed var(--g6);border-radius:12px;padding:8px 12px}.ct-riesgo summary{cursor:pointer;color:var(--texto-2);font-size:13px;min-height:32px;display:flex;align-items:center}.ct-riesgo-c{display:grid;gap:8px;padding:6px 0}.ct-b.ct-peligro{color:var(--peligro-fuerte);border-color:var(--peligro-fuerte)}.ct-b[disabled]{opacity:.6;cursor:not-allowed}.ct-mas{margin:8px 0}.ct-mas summary{cursor:pointer;min-height:32px;display:flex;align-items:center;font-size:14px}';

  function _hoja(){
    var h = _el('ctHoja'); if(h) return h;
    if(!_el('ctEstilos')){ var st = global.document.createElement('style'); st.id = 'ctEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st); }
    h = global.document.createElement('div');
    h.id = 'ctHoja'; h.className = 'ct-hoja';
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Catálogo');
    h.innerHTML = '<div class="ct-cuerpo"><div class="ct-cab"><h3>🛒 Catálogo</h3><button type="button" class="ct-x" data-cerrar aria-label="Cerrar" title="Cerrar">✕</button></div>' +
      '<div class="ct-tabs" role="tablist"><button type="button" class="ct-tab" role="tab" data-tab="productos">📦<br>Productos</button><button type="button" class="ct-tab" role="tab" data-tab="excel">📤<br>Excel</button><button type="button" class="ct-tab" role="tab" data-tab="fotos">🖼️<br>Fotos</button><button type="button" class="ct-tab" role="tab" data-tab="fichas">📄<br>Fichas</button><button type="button" class="ct-tab" role="tab" data-tab="publicar">🔗<br>Publicar</button><button type="button" class="ct-tab" role="tab" data-tab="chats">💬<br>Chats</button><button type="button" class="ct-tab" role="tab" data-tab="juegos">🎡<br>Juegos</button></div>' +
      '<div id="ctCont"></div><div id="ctEd"></div></div>';
    global.document.body.appendChild(h);
    h.addEventListener('click', function(e){
      if(e.target === h) return cerrar();
      var b = e.target.closest('button'); if(!b) return;
      if(b.hasAttribute('data-cerrar')) return cerrar();
      if(b.hasAttribute('data-fi')) return _conFichas(function(){ global.Fichas.click(b); });
      if(b.hasAttribute('data-tab')){ _v.tab = b.getAttribute('data-tab'); _v.sel = -1; if(_v.tab === 'chats'){ cargarChats(); _vigilarChats(); } if(_v.tab === 'juegos') cargarJuegos(); if(_v.tab === 'fichas') _conFichas(pintar); return pintar(); }
      if(b.hasAttribute('data-agregarpremio')){ _v.juegos.premios = (_v.juegos.premios || []).concat([{t: '', peso: 10, sin: false}]); return pintar(); }
      if(b.hasAttribute('data-quitarpremio')){ _v.juegos.premios.splice(Number(b.getAttribute('data-quitarpremio')), 1); return pintar(); }
      if(b.hasAttribute('data-guardarjuegos')) return guardarJuegos();
      if(b.hasAttribute('data-chat')){ _v.chatSel = b.getAttribute('data-chat'); pintar(); var ms = _el('ctMsgs'); if(ms) ms.scrollTop = ms.scrollHeight; return; }
      if(b.hasAttribute('data-chatvolver')){ _v.chatSel = ''; return pintar(); }
      if(b.hasAttribute('data-rapida')){ var rr = _el('ctRespuesta'); if(rr){ rr.value = RESPUESTAS[Number(b.getAttribute('data-rapida'))] || ''; rr.focus(); } return; }
      if(b.hasAttribute('data-responder')) return responder((_el('ctRespuesta') || {}).value);
      if(b.hasAttribute('data-enviarlink')){ var cc = codigoDeTexto((_el('ctCodLink') || {}).value); if(!cc){ _toast('No encontré ese producto. Escribe su código o parte del nombre.'); return; } return responder('Mira este producto: ' + linkTienda(_v.meta.slug, cc)); }
      if(b.hasAttribute('data-copiar-que')) return ejecutarCopia(b.getAttribute('data-copiar-que'));
      if(b.hasAttribute('data-copiar-no')){ _v.copia = null; pintar(); return; }
      if(b.hasAttribute('data-copiar-buscar')){ _v.copiaBusca = true; pintarEditor(); setTimeout(function(){ var q = _el('ctCopiarQ'); if(q) q.focus(); }, 30); return; }
      if(b.hasAttribute('data-copiar-de')){ var it0 = _v.items[_v.sel]; if(it0){ _v.copia = {de: b.getAttribute('data-copiar-de'), a: it0.c}; _v.copiaBusca = false; pintar(); pintarEditor(); } return; }
      if(b.hasAttribute('data-filtro')){ _v.filtro = b.getAttribute('data-filtro'); _v.pag = 1; return pintar(); }
      if(b.hasAttribute('data-cat')){ _v.cat = b.getAttribute('data-cat'); _v.pag = 1; return pintar(); }
      if(b.hasAttribute('data-mas')){ _v.pag++; return pintar(); }
      if(b.hasAttribute('data-editar')){ _v.sel = Number(b.getAttribute('data-editar')); return pintarEditor(); }
      if(b.hasAttribute('data-cerrar-ed')){ _v.sel = -1; pintarEditor(); return pintar(); }
      if(b.hasAttribute('data-alt')){ var it = _v.items[_v.sel]; if(it){ var k = b.getAttribute('data-alt'); it[k] = it[k] ? 0 : 1; _marcar(); pintarEditor(); } return; }
      if(b.hasAttribute('data-sinmanual')){ var x = _v.items[_v.sel]; if(x){ x.ft = ''; x.fm = ''; _marcar(); pintarEditor(); } return; }
      if(riesgoPaso(b)) return;
      if(b.hasAttribute('data-parar')){ _v.parar = true; b.disabled = true; b.textContent = 'Deteniendo…'; return; }
      if(b.hasAttribute('data-publicar')) return publicar();
      if(b.hasAttribute('data-copiar')) return _copiar(b.getAttribute('data-copiar'));
    });
    h.addEventListener('dragstart', function(e){
      var c = e.target && e.target.closest ? e.target.closest('[data-c][draggable="true"]') : null;
      if(!c) return;
      _v.arrastra = c.getAttribute('data-c');
      try{ e.dataTransfer.setData('text/plain', _v.arrastra); e.dataTransfer.effectAllowed = 'copy'; }catch(er){}
      c.classList.add('ct-arrastra');
    });
    h.addEventListener('dragover', function(e){
      var c = e.target && e.target.closest ? e.target.closest('[data-c][draggable="true"]') : null;
      if(!c || !_v.arrastra || c.getAttribute('data-c') === _v.arrastra) return;
      e.preventDefault();
      try{ e.dataTransfer.dropEffect = 'copy'; }catch(er){}
      c.classList.add('ct-sobre');
    });
    h.addEventListener('dragleave', function(e){ var c = e.target && e.target.closest ? e.target.closest('.ct-sobre') : null; if(c) c.classList.remove('ct-sobre'); });
    h.addEventListener('drop', function(e){
      var c = e.target && e.target.closest ? e.target.closest('[data-c][draggable="true"]') : null;
      if(!c || !_v.arrastra) return;
      e.preventDefault();
      var a = c.getAttribute('data-c');
      if(a !== _v.arrastra){ _v.copia = {de: _v.arrastra, a: a}; pintar(); }
      _v.arrastra = '';
    });
    h.addEventListener('dragend', function(){ _v.arrastra = ''; Array.prototype.forEach.call(h.querySelectorAll('.ct-sobre, .ct-arrastra'), function(x){ x.classList.remove('ct-sobre'); x.classList.remove('ct-arrastra'); }); });
    h.addEventListener('input', function(e){
      var t = e.target;
      if(t.id === 'ctCodLink'){ var dl = _el('ctProdLista'); if(dl) dl.innerHTML = coincidencias(t.value, '', 12).map(function(it){ return '<option value="' + _esc(it.c + ' — ' + it.n) + '"></option>'; }).join(''); return; }
      if(t.id === 'ctCopiarQ'){ var it1 = _v.items[_v.sel], rs = _el('ctCopiarRes'); if(rs) rs.innerHTML = coincidencias(t.value, it1 && it1.c, 8).map(function(x){ return '<button type="button" class="ct-b" data-copiar-de="' + _esc(x.c) + '">' + _esc(x.c) + ' · ' + _esc(x.n) + '</button>'; }).join('') || '<small>Escribe al menos 2 letras del código o nombre</small>'; return; }
      if(e.target.id === 'ctFiQ' && global.Fichas){ global.Fichas.buscar(e.target.value); return; }
      if(e.target.id === 'ctQ'){ _v.q = e.target.value; _v.pag = 1; clearTimeout(_v.tq); _v.tq = setTimeout(function(){ pintar(); var q = _el('ctQ'); if(q){ q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 220); return; }
      if(e.target.hasAttribute && e.target.hasAttribute('data-premio') && _v.juegos){ var pi = _v.juegos.premios[Number(e.target.getAttribute('data-premio'))], cp = e.target.getAttribute('data-campop'); if(pi && cp !== 'sin') pi[cp] = cp === 'peso' ? (parseInt(e.target.value, 10) || 0) : _txt(e.target.value, 40); return; }
      var campo = e.target.getAttribute && e.target.getAttribute('data-campo');
      var it = _v.items[_v.sel];
      if(!campo || !it || campo === 'cat' || campo === 'st') return;
      it[campo] = campo === 'pr' ? precio(e.target.value) : _txt(e.target.value, campo === 'd' ? 600 : 120);
      _marcar();
    });
    h.addEventListener('change', function(e){
      if(e.target.id === 'ctArchivo' && e.target.files[0]) return subirExcel(e.target.files[0]);
      if(e.target.id === 'ctRulActiva' && _v.juegos){ _v.juegos.activa = e.target.checked; return; }
      if(e.target.getAttribute('data-campop') === 'sin' && _v.juegos){ var ps = _v.juegos.premios[Number(e.target.getAttribute('data-premio'))]; if(ps) ps.sin = e.target.checked; return; }
      if(e.target.hasAttribute('data-foto') && e.target.files[0]) return subirFoto(Number(e.target.getAttribute('data-foto')), e.target.files[0]);
      var campo = e.target.getAttribute('data-campo');
      var it = _v.items[_v.sel];
      if(!it) return;
      if(campo === 'st'){ it.st = Number(e.target.value) ? 1 : 0; _marcar(); }
      if(campo === 'cat'){
        var val = e.target.value;
        if(val === '__nueva'){ var nom = _txt(global.prompt('Nombre de la nueva categoría:') || '', 40); if(!nom){ pintarEditor(); return; } it.cat = idCat(nom); it.catN = nom; }
        else { it.cat = val; it.catN = ''; propiasDe(_v.items).forEach(function(p){ if(p.id === val) it.catN = p.n; }); }
        it.cm = 1; _marcar(); pintarEditor();
      }
    });
    h.addEventListener('keydown', function(e){ if(e.key === 'Escape'){ if(global.Fichas && global.Fichas.editando()){ global.Fichas.cerrar(); } else if(_v.sel >= 0){ _v.sel = -1; pintarEditor(); pintar(); } else cerrar(); } });
    return h;
  }

  function pintarEditor(){ var ed = _el('ctEd'); if(ed) ed.innerHTML = _v.sel >= 0 ? editorHtml() : ''; }
  function _conFichas(fn){
    if(global.Fichas) return fn();
    if(global.Shalom && global.Shalom.modulo) global.Shalom.modulo('fichas').then(fn, function(){ _toast('⚠️ Revisa tu conexión'); });
  }

  function sinPublicar(meta, fotos, fichas){
    var m = meta || {};
    if(!m.publicado) return false;
    var ult = Number(m.editado) || 0;
    Object.keys(fichas || {}).forEach(function(c){ var e = fichas[c]; ult = Math.max(ult, Number(e && (e.f || e.q)) || 0); });
    Object.keys(fotos || {}).forEach(function(c){ var e = fotos[c]; ult = Math.max(ult, Number(e && e.ts) || 0); });
    return ult > Number(m.publicado);
  }
  function pendienteHtml(){
    return sinPublicar(_v.meta, _v.fotos, _v.fichas) ? '<div class="ct-aviso info ct-pend" role="status">Tienes cambios sin publicar<button type="button" class="ct-b" data-publicar>🚀 Publicar ahora</button></div>' : '';
  }

  function pintar(){
    var h = _el('ctHoja'); if(!h) return;
    Array.prototype.forEach.call(h.querySelectorAll('[data-tab]'), function(b){ if(b.classList.contains('ct-tab')) b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === _v.tab)); });
    _el('ctCont').innerHTML = !_v.cargado ? '<div class="ct-vacio">⏳ Cargando catálogo…</div>' : pendienteHtml() + copiaHtml() + ( _v.tab === 'excel' ? excelHtml() : _v.tab === 'fotos' ? fotosHtml() : _v.tab === 'publicar' ? publicarHtml() : _v.tab === 'chats' ? chatsHtml() : _v.tab === 'juegos' ? juegosHtml() : _v.tab === 'fichas' ? (global.Fichas ? global.Fichas.tabHtml() : '<div class="ct-vacio">⏳ Cargando fichas…</div>') : productosHtml());
  }

  async function abrir(){
    _hoja().classList.add('on');
    pintar();
    if(!_v.cargado){
      try{ await cargar(); }catch(e){ _v.cargado = true; _toast('⚠️ No se pudo leer el catálogo de la nube'); }
    }
    pintar();
  }
  async function abrirChat(id){
    _v.tab = 'chats'; _v.chatSel = /^v_[A-Za-z0-9]{12,24}$/.test(String(id || '')) ? id : '';
    await abrir();
    await cargarChats();
    _vigilarChats();
  }
  function cerrar(){ clearInterval(_tChats); var h = _el('ctHoja'); if(h) h.classList.remove('on'); if(_v.sucio) guardar().catch(function(){}); }

  global.Catalogo = {calentar: calentar, riesgoHtml: riesgoHtml, repararFotos: repararFotos, cargarJuegos: cargarJuegos, guardarJuegos: guardarJuegos, abrir: abrir, abrirChat: abrirChat, chatsLista: chatsLista, chatResponder: chatResponder, cerrar: cerrar, leerExcel: leerExcel, categoria: categoria, idCat: idCat, fusionar: fusionar, aTexto: aTexto, deTexto: deTexto, publicable: publicable, filtrar: filtrar,
    sinPublicar: sinPublicar, coincidencias: coincidencias, codigoDeTexto: codigoDeTexto, copiaHtml: copiaHtml, ejecutarCopia: ejecutarCopia, slugValido: slugValido, telefono: telefono, precio: precio, stock: stock, fotoDe: fotoDe, linkTienda: linkTienda, propiasDe: propiasDe, CATS: CATS, cargar: cargar, guardar: guardar, publicar: publicar, pintar: pintar, pintarEditor: pintarEditor, traerFotos: traerFotos, borrarFotos: borrarFotos, _v: _v};
})(window);
