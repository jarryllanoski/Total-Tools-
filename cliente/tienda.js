(function(global){
  'use strict';

  var STORAGE = 'https://firebasestorage.googleapis.com/v0/b/total-tools-24ce8.firebasestorage.app/o/';
  var POR_PAG = 40;
  var SINONIMOS = [
    ['taladro', 'perforador', 'perforadora', 'rotomartillo'],
    ['amoladora', 'esmeril', 'esmeriladora', 'pulidora', 'radial'],
    ['wincha', 'flexometro', 'cinta metrica', 'metro'],
    ['desarmador', 'destornillador', 'atornillador'],
    ['alicate', 'pinza', 'tenaza'],
    ['inalambrico', 'inalambrica', 'bateria', 'recargable', 'sin cable'],
    ['sierra', 'serrucho', 'caladora', 'circular'],
    ['llave', 'llaves', 'dado', 'dados', 'ratchet', 'rachet'],
    ['manguera', 'riego', 'jardin'],
    ['soldadora', 'soldar', 'soldadura'],
    ['guante', 'guantes', 'proteccion', 'seguridad'],
    ['lijadora', 'lija', 'lijar'],
    ['compresor', 'aire', 'inflador'],
    ['hidrolavadora', 'lavadora a presion', 'karcher']
  ];

  function norm(t){ return String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function clave(t){ return String(t == null ? '' : t).toUpperCase().replace(/[^A-Z0-9]/g, ''); }
  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function escU(u){ var s = String(u || ''); return /^https:\/\/firebasestorage\.googleapis\.com\//.test(s) ? esc(s) : ''; }
  function soles(n){ return 'S/ ' + Number(n || 0).toLocaleString('es-PE', {minimumFractionDigits: 2, maximumFractionDigits: 2}); }
  function slugDe(s){ var v = String(s || '').toLowerCase(); return /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/.test(v) ? v : 'total'; }

  function expandir(palabra){
    var out = [palabra];
    SINONIMOS.forEach(function(g){ if(g.indexOf(palabra) >= 0) g.forEach(function(x){ if(out.indexOf(x) < 0) out.push(x); }); });
    return out;
  }

  function buscar(productos, q, max){
    var t = norm(q), k = clave(q);
    if(!t && !k) return [];
    var palabras = t.split(' ').filter(function(w){ return w.length > 1 && ['de', 'la', 'el', 'para', 'con', 'una', 'un', 'los', 'las', 'tienen', 'hay', 'quiero', 'busco'].indexOf(w) < 0; });
    var out = [];
    (productos || []).forEach(function(p){
      var kc = clave(p.c), pts = 0;
      if(k.length >= 3 && kc === k) pts = 100;
      else if(k.length >= 4 && kc.indexOf(k) === 0) pts = 70;
      else if(k.length >= 5 && kc.indexOf(k) >= 0) pts = 50;
      if(!pts && palabras.length){
        var nn = ' ' + norm(p.n) + ' ' + norm(p.d || '').slice(0, 200) + ' ' + (p.x ? norm(String(p.x).replace(/\|/g, ' ')) + ' ' + norm(String(p.x).replace(/ /g, '').replace(/\|/g, ' ')) + ' ' : '');
        var hits = 0;
        palabras.forEach(function(w){ if(expandir(w).concat(w.length > 4 ? [w.replace(/e?s$/, '')] : []).some(function(x){ return nn.indexOf(' ' + x) >= 0; })) hits++; });
        if(hits) pts = 10 + Math.round(30 * hits / palabras.length) + (hits === palabras.length ? 10 : 0);
      }
      if(pts){ if(p.t) pts += 1; out.push({p: p, s: pts}); }
    });
    out.sort(function(a, b){ return b.s - a.s; });
    return out.slice(0, max || 60).map(function(x){ return x.p; });
  }

  function deCategoria(productos, cat){ return cat ? (productos || []).filter(function(p){ return p.k === cat; }) : (productos || []).slice(); }
  function relacionados(productos, p, max){ return (productos || []).filter(function(x){ return x.k === p.k && x.c !== p.c; }).slice(0, max || 10); }
  function porCodigo(productos, c){ var k = clave(c); return (productos || []).filter(function(p){ return clave(p.c) === k; })[0] || null; }

  function agregar(carrito, c, n){
    var l = (carrito || []).slice(), cant = Math.max(1, Math.min(999, parseInt(n, 10) || 1));
    var i = l.findIndex ? l.findIndex(function(x){ return x.c === c; }) : -1;
    if(i >= 0) l[i] = {c: c, n: Math.min(999, l[i].n + cant)}; else l.push({c: c, n: cant});
    return l;
  }
  function agregarCodigo(c, n){
    if(!_c || !porCodigo(_c.p, c)) return false;
    _v.carrito = agregar(_v.carrito, c, n || 1);
    _guardarCarrito();
    toast('Agregado: ' + (n || 1) + ' × ' + c);
    if(global.Recorrido && global.Recorrido.alCarrito) global.Recorrido.alCarrito(_v.carrito);
    return true;
  }
  function quitar(carrito, c){ return (carrito || []).filter(function(x){ return x.c !== c; }); }
  function totalCarrito(carrito, productos){
    var t = 0, sinPrecio = 0, unidades = 0;
    (carrito || []).forEach(function(x){ var p = porCodigo(productos, x.c); unidades += x.n; if(p && p.p) t += p.p * x.n; else sinPrecio++; });
    return {total: Math.round(t * 100) / 100, sinPrecio: sinPrecio, unidades: unidades};
  }

  var IMG = 'https://total-tools-24ce8.web.app/img/', ANCHOS = [256, 384, 512, 640];
  function foto(u, ancho, fmt){
    if(String(u || '').indexOf('https://firebasestorage.googleapis.com/v0/b/') !== 0) return '';
    var m = /\/o\/catalogo%2Fimg%2F([A-Z0-9][A-Za-z0-9._-]{1,60})(?:\?[^#]*?[?&]v=([a-z0-9]{1,12}))?/.exec(String(u || '')) || /\/o\/catalogo%2Fimg%2F([A-Z0-9][A-Za-z0-9._-]{1,60})\?alt=media&v=([a-z0-9]{1,12})/.exec(String(u || ''));
    if(!m || !/^[A-Z0-9][A-Z0-9._-]{1,39}-[tm](-[a-z0-9]{1,12})?\.(jpg|png|webp)$/.test(m[1])) return '';
    return IMG + ancho + '/' + (fmt || 'webp') + '/' + m[1] + (m[2] ? '?v=' + m[2] : '');
  }
  function fuente(p){ return (p && (p.m || p.t)) || ''; }
  function imgHtml(p, cls, tam, extra, alt, anchos){
    var u = fuente(p), orig = escU(p.t || p.m), lista = anchos || ANCHOS;
    if(!orig) return '';
    var ws = function(fmt){ return lista.map(function(w){ return foto(u, w, fmt) + ' ' + w + 'w'; }).join(', '); };
    var a = ' alt="' + esc(alt || '') + '" ';
    if(!foto(u, 384)) return '<img class="' + cls + '" src="' + orig + '"' + a + (extra || '') + '>';
    return '<picture class="td-pic"><source type="image/avif" srcset="' + esc(ws('avif')) + '" sizes="' + tam + '"><img class="' + cls + '" src="' + esc(foto(u, 384)) + '" srcset="' + esc(ws('webp')) + '" sizes="' + tam + '" data-orig="' + orig + '"' + a + (extra || '') + '></picture>';
  }
  function miniHtml(p, ancho, cls){
    var orig = escU(p.t || p.m); if(!orig) return '';
    var f = foto(fuente(p), ancho || 128);
    return '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + esc(f || orig) + '"' + (f ? ' data-orig="' + orig + '"' : '') + ' alt="" loading="lazy" decoding="async">';
  }
  if(global.document && global.document.addEventListener) global.document.addEventListener('error', function(e){
    var i = e.target;
    if(!i || i.tagName !== 'IMG' || !i.getAttribute('data-orig')) return;
    if(i.getAttribute('data-respaldo')){ i.classList.add('td-sinfoto'); i.removeAttribute('src'); return; }
    i.setAttribute('data-respaldo', '1');
    var pic = i.parentNode;
    if(pic && pic.tagName === 'PICTURE') Array.prototype.slice.call(pic.querySelectorAll('source')).forEach(function(x){ x.remove(); });
    i.removeAttribute('srcset');
    i.src = i.getAttribute('data-orig');
  }, true);

  var _fichas = {};
  function urlFicha(p){
    var c = String(p && p.c || ''), v = String(p && p.f || '');
    if(!/^[A-Z0-9][A-Z0-9._-]{1,39}$/.test(c) || !/^[a-z0-9]{1,12}$/.test(v)) return '';
    return STORAGE + encodeURIComponent('catalogo/fichas/' + c + '.json') + '?alt=media&v=' + v;
  }
  function leerFicha(p){
    var u = urlFicha(p);
    if(!u) return Promise.resolve(null);
    if(!_fichas[u]) _fichas[u] = global.fetch(u).then(function(r){ return r.ok ? r.json() : null; }).then(function(f){ return f && Array.isArray(f.e) ? f : null; }).catch(function(){ delete _fichas[u]; return null; });
    return _fichas[u];
  }
  function datosClave(f, p){
    if(p && p.x) return String(p.x).split('|').filter(Boolean).slice(0, 3);
    if(global.FichaVista) return global.FichaVista.claves(f);
    return ((f && f.e) || []).filter(function(x){ return x && /\d/.test(x[1]) && String(x[1]).length <= 16; }).slice(0, 3).map(function(x){ return x[1]; });
  }
  var FICHA = 'cliente/tienda-ficha.js?v=2';
  var _cargaFi = null;
  function cargarFichaVista(){
    if(global.FichaVista) return Promise.resolve(global.FichaVista);
    if(!_cargaFi) _cargaFi = _script(FICHA).then(function(){ return global.FichaVista; }, function(e){ _cargaFi = null; throw e; });
    return _cargaFi;
  }
  function fichaCompleta(p){
    return Promise.all([leerFicha(p), cargarFichaVista()]).then(function(r){ return r[0] ? {f: r[0], V: r[1]} : null; });
  }
  function _lista(l){ return '<ul class="tf-chips">' + l.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; }
  function fichaHtml(f, p, chico){
    return f && global.FichaVista ? global.FichaVista.html(f, {productos: _c ? _c.p : [], codigo: p ? p.c : f.c, nombre: p ? p.n : f.n}).replace(/^<div class="tf"/, chico ? '<div class="tf tf-chico"' : '<div class="tf"') : '';
  }
  function chipsHtml(p){ var cl = datosClave(null, p); return cl.length ? _lista(cl) : ''; }
  function opinionesHtml(){
    var o = _c && _c.op;
    if(!o || !(o.n > 0) || !(o.pr > 0) || o.pr > 5) return '';
    var pr = (Math.round(o.pr * 10) / 10).toFixed(1);
    return '<div class="td-op" aria-label="Clientes de la tienda: ' + pr + ' de 5 en ' + o.n + ' opiniones"><b aria-hidden="true">★ ' + pr + '</b> <span aria-hidden="true">· ' + o.n + (o.n === 1 ? ' cliente calificó' : ' clientes calificaron') + ' la tienda</span></div>';
  }
  function sinFichaHtml(t){ return '<div class="td-sinficha"><p>' + esc(t) + '</p><button type="button" class="td-pildora sec" data-preguntar>Pregúntanos lo que necesites</button></div>'; }
  function _pintarFicha(p){
    if(!p.f) return;
    var falla = function(){ if(_v.prod !== p) return; var c = $('tdFichaC'); if(c) c.innerHTML = sinFichaHtml('No pudimos cargar la ficha técnica ahora. Revisa tu conexión o pregúntanos.'); };
    fichaCompleta(p).then(function(r){
      if(_v.prod !== p) return;
      if(!r) return falla();
      _v.ficha = r.f;
      var caja = $('tdFichaC'), ch = $('tdChips');
      if(caja) caja.innerHTML = fichaHtml(r.f, p);
      var ni = $('tdNoInc'), txt = r.V.noIncluye(r.f);
      if(ni && txt){ ni.innerHTML = esc(txt) + (caja && caja.querySelector('.tf > .tf-b[id]') ? ' · <button type="button" class="td-lnk" data-vercompat>ver compatibles</button>' : ''); ni.hidden = false; }
      if(ch && ch.hidden){ var h = _lista(datosClave(r.f)); if(datosClave(r.f).length){ ch.innerHTML = h; ch.hidden = false; } }
      if(r.V.alinear) r.V.alinear($('tdProducto'));
    }, falla);
  }

  function premioDeHoy(){
    try{ var p = JSON.parse(_ls('td_premio') || 'null'); var hoy = new Date(Date.now() - 5 * 3600000).toISOString().slice(0, 10); return p && p.dia === hoy && p.cod ? p : null; }catch(e){ return null; }
  }
  function mensajeWA(carrito, productos, nombreTienda, premio){
    var lineas = (carrito || []).map(function(x, i){
      var p = porCodigo(productos, x.c);
      return (i + 1) + '°.- *' + x.c + '* ...... ' + x.n + ' und' + (p ? '\n      ' + p.n + (p.p ? ' · ' + soles(p.p) : '') : '');
    });
    var tot = totalCarrito(carrito, productos);
    return 'Hola ' + (nombreTienda || 'Total Tools') + ', quiero pedir:\n\n' + lineas.join('\n') + '\n\n' +
      (tot.total ? 'Total referencial: *' + soles(tot.total) + '*' + (tot.sinPrecio ? ' (+' + tot.sinPrecio + ' por consultar)' : '') + '\n' : '') +
      (premio && premio.cod ? 'Premio de la ruleta: ' + premio.t + ' (código ' + premio.cod + ')\n' : '') +
      '¿Me confirman disponibilidad y el envío?';
  }

  function textoPago(t, n){ return String(t == null ? '' : t).replace(/[<>"'`\\\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim().slice(0, n); }
  function pagosLimpios(pg){
    if(!pg || typeof pg !== 'object') return null;
    var cel = function(v){ var d = String(v == null ? '' : v).replace(/\D/g, ''); return /^9\d{8}$/.test(d) ? d : ''; };
    var o = {}, y = cel(pg.y), pl = cel(pg.pl);
    if(y) o.y = y;
    if(pl) o.pl = pl;
    var b = (Array.isArray(pg.b) ? pg.b : []).slice(0, 3).map(function(x){
      x = x || {};
      var c = String(x.c == null ? '' : x.c).replace(/[^\d-]/g, '').slice(0, 24), i = String(x.i == null ? '' : x.i).replace(/\D/g, '');
      return {n: textoPago(x.n, 20), c: c.replace(/\D/g, '').length >= 6 ? c : '', i: i.length === 20 ? i : ''};
    }).filter(function(x){ return x.n && (x.c || x.i); });
    if(b.length) o.b = b;
    var ti = textoPago(pg.ti, 60);
    if(ti) o.ti = ti;
    if(pg.ce) o.ce = 1;
    return (o.y || o.pl || o.b || o.ce) ? o : null;
  }
  function pagaAntes(pg){ return !!(pg && (pg.y || pg.pl || pg.b)); }
  var SVG_COP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" style="fill:none;stroke:currentColor;stroke-width:2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" style="fill:none;stroke:currentColor;stroke-width:2"/></svg>';
  function pagosHtml(pg){
    if(!pg) return '';
    var fila = function(n, v, etq, ver){ return '<div class="td-pago"><span><b>' + esc(n) + '</b><small class="td-mono">' + esc(ver || v) + '</small></span><button type="button" class="td-ico" data-copiar-pago="' + esc(v) + '" aria-label="Copiar ' + esc(etq) + '" title="Copiar">' + SVG_COP + '</button></div>'; };
    var cel = function(d){ return d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6); };
    var h = (pg.y ? fila('Yape', pg.y, 'número de Yape', cel(pg.y)) : '') + (pg.pl ? fila('Plin', pg.pl, 'número de Plin', cel(pg.pl)) : '') +
      (pg.b || []).map(function(b){ return (b.c ? fila(b.n + ' · Cuenta', b.c, 'cuenta ' + b.n) : '') + (b.i ? fila(b.n + ' · CCI', b.i, 'CCI ' + b.n) : ''); }).join('') +
      (pg.ce ? '<div class="td-pago"><span><b>Contra entrega</b><small>Pagas al recibir, según la zona</small></span></div>' : '');
    return '<section class="td-pagos" aria-label="Cómo pagar"><b>Cómo pagar</b>' + (pg.ti ? '<div class="td-nota">Titular: <b>' + esc(pg.ti) + '</b>. Revisa que el nombre coincida antes de pagar.</div>' : '') + h + '</section>';
  }
  function mensajePague(carrito, productos, nombre, premio){
    return mensajeWA(carrito, productos, nombre, premio).replace(/¿Me confirman disponibilidad y el envío\?$/, 'Ya hice el pago. Te envío la captura del comprobante en este chat.');
  }

  function linkWA(tel, texto){ var d = String(tel || '').replace(/\D/g, ''); return 'https://wa.me/' + (d ? '51' + d : '') + '?text=' + encodeURIComponent(texto); }
  var FN_CATALOGO = 'https://us-central1-total-tools-24ce8.cloudfunctions.net/catalogoPublico?c=';
  function urlPublica(slug){ return FN_CATALOGO + encodeURIComponent(slugDe(slug)); }
  async function leerCatalogo(slug){
    var urls = [urlPublica(slug), urlCatalogo(slug)];
    for(var i = 0; i < urls.length; i++){
      try{ var r = await global.fetch(urls[i]); if(r.ok){ var j = await r.json(); if(j && Array.isArray(j.p)){ _v.guardado = !!(r.headers && r.headers.get && r.headers.get('x-tt-guardado')); return j; } } }catch(e){}
    }
    throw new Error('catalogo');
  }
  function urlCatalogo(slug){ return STORAGE + encodeURIComponent('catalogo/' + slugDe(slug) + '.json') + '?alt=media'; }

  var _c = null, _v = {cat: '', q: '', pag: 1, carrito: [], prod: null, cant: 1, slug: 'total'};
  function $(id){ return global.document.getElementById(id); }
  function _ls(k, v){ try{ if(v === undefined) return global.localStorage.getItem(k); global.localStorage.setItem(k, v); }catch(e){} return null; }
  function _guardarCarrito(){ _ls('td_carrito_' + _v.slug, JSON.stringify(_v.carrito)); _pintarCuenta(); }
  function _leerCarrito(){ try{ var l = JSON.parse(_ls('td_carrito_' + _v.slug) || '[]'); return Array.isArray(l) ? l.filter(function(x){ return x && typeof x.c === 'string' && x.n > 0; }).slice(0, 100) : []; }catch(e){ return []; } }
  function _reducido(){ try{ return global.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } }

  var _tt = 0;
  var _busY = 0;
  function alternarBusca(){
    var bx = $('tdBusca'), cab = global.document.querySelector('.td-cab'); if(!bx) return;
    bx.hidden = !bx.hidden;
    var btn = $('tdBuscarBtn'); if(btn) btn.setAttribute('aria-expanded', String(!bx.hidden));
    if(bx.hidden) return;
    bx.style.top = (cab ? cab.offsetHeight : 0) + 'px';
    _busY = global.scrollY || 0;
    try{ $('tdQ').focus({preventScroll: true}); }catch(e){}
  }
  function buscaAlBajar(){
    var bx = $('tdBusca'); if(!bx || bx.hidden) return;
    var y = global.scrollY || 0;
    if(y > _busY + 60){ bx.hidden = true; var btn = $('tdBuscarBtn'); if(btn) btn.setAttribute('aria-expanded', 'false'); var q = $('tdQ'); if(q && global.document.activeElement === q) q.blur(); }
    else if(y < _busY) _busY = y;
  }
  function toast(t, ms){ var e = $('tdToast'); if(!e) return; e.textContent = t; e.classList.add('on'); clearTimeout(_tt); _tt = setTimeout(function(){ e.classList.remove('on'); }, ms || 2200); }

  var SVG_I = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="6.5" r="1.8"/><path d="M9.5 10h3.6v8h1.9v2H9.5v-2h1.7v-6H9.5z"/></svg>';
  var SVG_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var SVG_ATRAS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7"/></svg>';
  var SVG_COMPARTIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v5h14v-5"/></svg>';

  function celda(p, i){
    var cl = p.x ? String(p.x).split('|')[0] : '';
    var img = p.t ? imgHtml(p, 'td-img', '(min-width:1000px) 20vw, (min-width:640px) 33vw, 50vw', (i < 6 && !_v.prod ? 'fetchpriority="' + (i < 2 ? 'high' : 'auto') + '"' : 'loading="lazy"') + ' decoding="async" width="400" height="400"') : '<span class="td-sinfoto td-mono">' + esc(p.c) + '</span>';
    return '<a class="td-celda' + (p.s === 0 ? ' agot' : '') + '" href="?c=' + encodeURIComponent(_v.slug) + '&p=' + encodeURIComponent(p.c) + '" data-p="' + esc(p.c) + '" aria-label="' + esc(p.n + (p.p ? ', ' + soles(p.p) : '') + (p.s === 0 ? ', consultar disponibilidad' : '')) + '">' +
      '<span class="td-halo" aria-hidden="true"></span>' + img + (cl ? '<span class="td-clave td-mono" aria-hidden="true">' + esc(cl) + '</span>' : '') +
      (p.s === 0 ? '<span class="td-agot" aria-hidden="true"></span>' : '') +
      '<span class="td-etq td-mono" aria-hidden="true">' + esc(p.c) + (p.p ? ' · ' + esc(soles(p.p)) : '') + '</span></a>';
  }

  function pintarCats(){
    var n = $('tdCats'); if(!n || !_c) return;
    n.innerHTML = '<button type="button" class="td-cat" data-cat="" aria-pressed="' + (!_v.cat && !_v.q) + '">Todo</button>' +
      _c.cats.map(function(c){ return '<button type="button" class="td-cat" data-cat="' + esc(c.id) + '" aria-pressed="' + (_v.cat === c.id && !_v.q) + '">' + esc(c.n) + '</button>'; }).join('');
  }

  function pintarGrilla(){
    var m = $('tdMain'); if(!m || !_c) return;
    var lista = _v.q ? buscar(_c.p, _v.q, 200) : deCategoria(_c.p, _v.cat);
    if(!lista.length){ m.innerHTML = '<div class="td-vacio">' + (_v.q ? 'No encontramos «' + esc(_v.q) + '». Prueba con otra palabra o escríbenos.' : 'Pronto habrá productos aquí.') + '</div>'; return; }
    var vis = lista.slice(0, _v.pag * POR_PAG);
    m.innerHTML = invitacionHtml() + '<div class="td-grilla">' + vis.map(celda).join('') + '</div>' + (lista.length > vis.length ? '<button type="button" class="td-mas" data-mas>Ver más</button>' : '');
    _observarMas();
  }

  function invitacionHtml(){
    if(_v.q || _v.cat || _ls('td_modo') === 'tienda' || _ls('td_inv') === 'no' || !puedeInvitar()) return '';
    return '<div class="td-inv" role="region" aria-label="Tienda 3D"><button type="button" class="td-inv-b" data-entrar3d><b>Recorre la tienda en 3D</b><span>Camina por los pasillos y mira los productos en su estante</span></button><button type="button" class="td-ico td-inv-x" data-inv-no aria-label="Ocultar invitación" title="Ocultar">' + SVG_X.replace('<path', '<path style="fill:none;stroke:currentColor;stroke-width:2"') + '</button></div>';
  }
  function puedeInvitar(){
    var n = global.navigator || {};
    return !((n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2) || (n.connection && n.connection.saveData) || _ls('td_3d') === 'no');
  }

  var _obs = null;
  function _observarMas(){
    var b = global.document.querySelector('[data-mas]');
    if(!b || typeof global.IntersectionObserver !== 'function') return;
    if(_obs) _obs.disconnect();
    _obs = new global.IntersectionObserver(function(e){ if(e[0] && e[0].isIntersecting){ _obs.disconnect(); _v.pag++; pintarGrilla(); } }, {rootMargin: '600px'});
    _obs.observe(b);
  }

  var RECORRIDO = 'cliente/tienda-recorrido.js?v=1';
  var PLANO = 'cliente/tienda-plano.js?v=1';
  var TIENDA3D = 'cliente/tienda-3d.js?v=7';
  var _cargaRec = null;
  function _script(src){
    return new Promise(function(ok, mal){
      var s = global.document.createElement('script');
      s.src = src; s.async = true;
      s.onload = ok; s.onerror = function(){ mal(new Error(src)); };
      global.document.head.appendChild(s);
    });
  }
  var EXTRA = 'cliente/tienda-extra.css?v=1';
  var _cargaEx = null;
  function cargarEstilos(){
    if(_cargaEx) return _cargaEx;
    _cargaEx = new Promise(function(ok){
      var l = global.document.createElement('link');
      l.rel = 'stylesheet'; l.href = EXTRA;
      l.onload = function(){ ok(); }; l.onerror = function(){ _cargaEx = null; ok(); };
      global.document.head.appendChild(l);
    });
    return _cargaEx;
  }
  function puede3d(){
    var n = global.navigator || {};
    if((n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2) || _ls('td_3d') === 'no') return false;
    try{ var c = global.document.createElement('canvas'); return !!(global.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); }catch(e){ return false; }
  }
  function cargarRecorrido(){
    if(global.Recorrido) return Promise.resolve(global.Recorrido);
    if(_cargaRec) return _cargaRec;
    var p = cargarEstilos().then(function(){ return puede3d() ? _script(PLANO).then(function(){ return _script(TIENDA3D); }).then(function(){ return global.Recorrido.preparar(); }).catch(function(){ global.Recorrido = null; return _script(RECORRIDO); }) : _script(RECORRIDO); });
    _cargaRec = p.then(function(){ if(!global.Recorrido) throw new Error('recorrido'); return global.Recorrido; });
    _cargaRec.catch(function(){ _cargaRec = null; });
    return _cargaRec;
  }
  var ASESOR = 'cliente/tienda-asesor.js?v=3';
  var _cargaAs = null;
  function cargarAsesor(){
    if(global.Asesor) return Promise.resolve(global.Asesor);
    if(_cargaAs) return _cargaAs;
    _cargaAs = cargarEstilos().then(function(){ return new Promise(function(ok, mal){
      var s = global.document.createElement('script');
      s.src = ASESOR; s.async = true;
      s.onload = function(){ global.Asesor ? ok(global.Asesor) : mal(new Error('asesor')); };
      s.onerror = function(){ _cargaAs = null; mal(new Error('asesor')); };
      global.document.head.appendChild(s);
    }); });
    return _cargaAs;
  }
  function registrarGuardado(){
    var n = global.navigator || {};
    if(!n.serviceWorker || n.webdriver || !/^https:$/.test(global.location.protocol)) return;
    try{ n.serviceWorker.register('cliente/tienda-sw.js', {scope: 'tienda'}).catch(function(){}); }catch(e){}
  }
  function precargarAsesor(){
    var bt = $('tdAsesorBtn'), n = global.navigator || {};
    var ya = function(){ cargarAsesor().catch(function(){}); };
    if(bt) ['pointerenter', 'focus', 'touchstart'].forEach(function(ev){ bt.addEventListener(ev, ya, {once: true, passive: true}); });
    if(n.connection && n.connection.saveData) return;
    var ocio = global.requestIdleCallback || function(f){ return setTimeout(f, 1); };
    setTimeout(function(){ ocio(ya); }, 4000);
  }
  function abrirAsesor(prod){
    if(!_c) return;
    cargarAsesor().then(function(A){ A.abrir(prod || null); }, function(){ global.open(linkWA(_c.tel, prod ? 'Hola, tengo una consulta sobre ' + prod.n + ' (' + prod.c + ')' : 'Hola, tengo una consulta'), '_blank', 'noopener'); });
  }
  function entrarTienda(){ cargarRecorrido().then(function(R){ R.entrada(); }, function(){ toast('No se pudo abrir la tienda. Revisa tu conexión.'); }); }
  function debeEntrar(ruta){
    if(ruta.p || !_c || !_c.p.length) return false;
    if(_ls('td_modo') !== 'tienda') return false;
    var n = global.navigator || {};
    if((n.deviceMemory && n.deviceMemory <= 2) || (n.connection && n.connection.saveData)) return false;
    return true;
  }

  function _pintarCuenta(){
    var b = $('tdCuenta'); if(!b) return;
    var n = _v.carrito.reduce(function(a, x){ return a + x.n; }, 0);
    b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n);
  }

  function entrada(texto){
    var e = $('tdEntrada');
    if(!e || _reducido()) return;
    e.innerHTML = '<span>' + esc(texto) + '</span>';
    e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
    setTimeout(function(){ e.classList.remove('on'); }, 950);
  }

  function vistaProducto(p){
    var rel = relacionados(_c.p, p, 10);
    var precio = p.p ? '<div class="td-precio td-mono">' + esc(soles(p.p)) + '</div>' : '<div class="td-precio td-mono">Precio a consultar</div>';
    var foto = p.m || p.t ? '<div class="td-foto"><span class="td-halo" aria-hidden="true"></span>' + imgHtml(p, '', '(min-width:1000px) 45vw, 100vw', 'decoding="async" fetchpriority="high" width="640" height="640"', p.n, [384, 512, 640, 1024]) + '</div>' : '<div class="td-foto"><span class="td-sinfoto td-mono">' + esc(p.c) + '</span></div>';
    return '<div class="td-prod-cab"><button type="button" class="td-ico" data-volver aria-label="Volver al catálogo" title="Volver">' + SVG_ATRAS.replace('<path', '<path style="fill:none;stroke:currentColor;stroke-width:2"') + '</button>' +
      '<span class="td-marca">' + esc(_c.nombre) + '</span><button type="button" class="td-ico" data-compartir aria-label="Compartir producto" title="Compartir">' + SVG_COMPARTIR.replace('<path', '<path style="fill:none;stroke:currentColor;stroke-width:1.8"') + '</button></div>' +
      '<div class="td-prod-g">' + (p.f ? '<button type="button" class="td-info-btn" data-info aria-label="Ir a la ficha técnica" title="Ficha técnica">' + SVG_I + '</button>' : '<span class="td-info-btn td-info-vacio" aria-hidden="true"></span>') +
      '<div class="td-galeria">' + foto + '</div>' +
      '<section class="td-compra" aria-label="Comprar"><h1 class="td-nom">' + esc(p.n) + '</h1><div class="td-cod td-mono">' + esc(p.c) + '</div><div id="tdChips" class="td-chips"' + (p.x ? '>' + chipsHtml(p) : ' hidden>') + '</div><p id="tdNoInc" class="td-noinc" hidden></p>' + precio +
      '<div class="td-disp">' + (p.s === 0 ? 'Agotado por ahora' : 'Disponible') + '</div>' + (p.s === 0 ? '<button type="button" class="td-pildora sec" data-avisame>Avísame cuando llegue</button>' : '') + opinionesHtml() +
      '<div class="td-cant" role="group" aria-label="Cantidad"><button type="button" data-cant="-1" aria-label="Menos" title="Menos">−</button><output id="tdCant">' + _v.cant + '</output><button type="button" data-cant="1" aria-label="Más" title="Más">+</button></div>' +
      '<div class="td-barra">' + precio.replace('td-precio', 'td-precio td-solo-cel') + '<button type="button" class="td-pildora" data-agregar>Agregar</button></div>' +
      '<button type="button" class="td-pildora sec" data-preguntar>Preguntar a un asesor</button>' +
      (p.f || p.d ? '<button type="button" class="td-pildora sec td-solo-cel" data-info>' + (p.f ? 'Ver ficha técnica' : 'Ver descripción') + '</button>' : '') +
      (p.d ? '<div class="td-texto td-solo-pc">' + esc(p.d) + '</div>' : '') + '</section>' +
      '<section id="tdFicha" class="td-ficha" aria-labelledby="tdFichaT" tabindex="-1"><h2 id="tdFichaT" class="td-sec">' + (p.f ? 'Ficha técnica' : 'Detalles') + '</h2>' + (p.d ? '<p class="td-texto td-solo-cel">' + esc(p.d) + '</p>' : '') + '<div id="tdFichaC">' + (p.f ? '<p class="td-cargando" role="status">Cargando ficha técnica…</p>' : sinFichaHtml('Pronto agregaremos la ficha técnica de este producto.')) + '</div></section></div>' +
      (rel.length ? '<div class="td-rel"><div class="td-sec">También te puede servir</div><div class="td-grilla">' + rel.map(celda).join('') + '</div></div>' : '');
  }

  function abrirProducto(c, empujar){
    var p = porCodigo(_c.p, c);
    var caja = $('tdProducto');
    if(!p || !caja){ cerrarProducto(false); return; }
    _v.prod = p; _v.cant = 1; _v.ficha = null;
    caja.innerHTML = vistaProducto(p);
    caja.hidden = false; caja.scrollTop = 0;
    global.document.body.style.overflow = 'hidden';
    global.document.title = p.n + ' · ' + _c.nombre;
    if(empujar) try{ global.history.pushState({p: p.c}, '', '?c=' + encodeURIComponent(_v.slug) + '&p=' + encodeURIComponent(p.c)); }catch(e){}
    entrada(p.c);
    _pintarFicha(p);
    var b = caja.querySelector('.td-compra [data-agregar]'); if(b) setTimeout(function(){ try{ b.focus({preventScroll: true}); }catch(e){} }, 50);
  }

  function cerrarProducto(empujar){
    var caja = $('tdProducto');
    if(caja){ caja.hidden = true; caja.innerHTML = ''; }
    _v.prod = null;
    global.document.body.style.overflow = '';
    if(_c) global.document.title = _c.nombre + ' · Catálogo';
    if(empujar) try{ global.history.pushState({}, '', '?c=' + encodeURIComponent(_v.slug)); }catch(e){}
  }

  function verCategoria(id){
    if(!_c) return;
    _v.cat = _c.cats.some(function(c){ return c.id === id; }) ? id : ''; _v.q = ''; _v.pag = 1;
    var q = $('tdQ'); if(q) q.value = '';
    if(_v.prod) cerrarProducto(true);
    pintarCats(); pintarGrilla(); global.scrollTo({top: 0});
  }
  function irAFicha(){
    var el = $('tdFicha'); if(!el) return;
    try{ el.scrollIntoView({behavior: _reducido() ? 'auto' : 'smooth', block: 'start'}); }catch(e){ el.scrollIntoView(); }
    try{ el.focus({preventScroll: true}); }catch(e){}
    el.classList.remove('td-resalta'); void el.offsetWidth; el.classList.add('td-resalta');
    setTimeout(function(){ el.classList.remove('td-resalta'); }, 1200);
  }

  function pintarCarrito(){
    var d = $('tdCarrito'); if(!d) return;
    var tot = totalCarrito(_v.carrito, _c.p);
    var lineas = _v.carrito.map(function(x){
      var p = porCodigo(_c.p, x.c) || {c: x.c, n: x.c};
      return '<div class="td-linea">' + (p.t ? miniHtml(p, 128) : '<span class="td-mini"></span>') + '<div><b>' + esc(p.n) + '</b><small class="td-mono">' + esc(p.c) + ' · ' + x.n + ' und' + (p.p ? ' · ' + esc(soles(p.p * x.n)) : '') + '</small></div><button type="button" class="td-quitar" data-quitar="' + esc(x.c) + '">Quitar</button></div>';
    }).join('');
    d.innerHTML = '<div class="td-carrito-c"><div class="td-carrito-cab"><b>Tu pedido</b><button type="button" class="td-ico" data-cerrar-carrito aria-label="Cerrar" title="Cerrar">' + SVG_X.replace('<path', '<path style="fill:none;stroke:currentColor;stroke-width:2"') + '</button></div>' +
      '<div class="td-carrito-l">' + (lineas || '<div class="td-vacio">Todavía no agregaste productos.</div>') + '</div>' +
      (_v.carrito.length ? '<div class="td-carrito-pie"><div class="td-total"><span>Total referencial</span><span class="td-mono">' + esc(tot.total ? soles(tot.total) : 'A consultar') + '</span></div>' + (tot.sinPrecio ? '<div class="td-nota">' + tot.sinPrecio + ' producto(s) con precio por consultar.</div>' : '') +
        (global.Recorrido && global.Recorrido.irCaja && global.Recorrido.estado && global.Recorrido.estado() ? '<button type="button" class="td-pildora td-sec" data-ircaja>Ir a la caja de la tienda</button>' : '') +
        (function(){ var pg = pagosLimpios(_c.pg); return pagosHtml(pg) + (pagaAntes(pg) ? '<button type="button" class="td-pildora" data-pague>Ya pagué: enviar comprobante</button><button type="button" class="td-pildora td-sec" data-pedir>Concretar por WhatsApp</button>' : '<button type="button" class="td-pildora" data-pedir>Pedir por WhatsApp</button>'); })() + '<div class="td-nota">Te confirmamos stock y el costo de envío. Luego te enviamos tu link para registrar el pedido.</div></div>' : '') + '</div>';
  }
  function abrirCarrito(op){
    var d = $('tdCarrito'); if(!d) return;
    pintarCarrito(); d.hidden = false; d.classList.toggle('td-en-caja', !!(op && op.cobrar));
    var x = d.querySelector('[data-cerrar-carrito]'); if(x) x.focus();
    var ic = op && op.cobrar && d.querySelector('[data-ircaja]'); if(ic) ic.remove();
    if(op && op.cobrar && _v.carrito.length) cobrarEnCarrito(d, op);
  }
  function cobrarEnCarrito(d, op){
    var lineas = Array.prototype.slice.call(d.querySelectorAll('.td-linea')), pie = d.querySelector('.td-carrito-pie'), tot = d.querySelector('.td-total .td-mono');
    var t = totalCarrito(_v.carrito, _c.p), paso = _reducido() ? 0 : Math.min(260, Math.round(1600 / Math.max(1, lineas.length))), suma = 0, i = 0;
    var cab = d.querySelector('.td-carrito-cab b'); if(cab) cab.textContent = 'Caja · pasando tus productos';
    if(pie) pie.classList.add('td-espera');
    lineas.forEach(function(l){ l.classList.add('td-porpasar'); });
    if(tot && t.total && paso) tot.textContent = soles(0);
    var sig = function(){
      if(d.hidden) return;
      if(i >= lineas.length){
        if(tot) tot.textContent = t.total ? soles(t.total) : 'A consultar';
        if(cab) cab.textContent = 'Tu pedido';
        if(pie){ pie.classList.remove('td-espera'); pie.classList.add('td-listo'); }
        if(op.alTerminar) try{ op.alTerminar(d); }catch(e){}
        var pg = d.querySelector('.td-pagos'); if(pg) try{ pg.scrollIntoView({block: 'nearest', behavior: _reducido() ? 'auto' : 'smooth'}); }catch(e){}
        return;
      }
      var l = lineas[i], x = _v.carrito[i] || {}, p = porCodigo(_c.p, x.c) || {};
      l.classList.remove('td-porpasar'); l.classList.add('td-pasado');
      suma += (p.p || 0) * (x.n || 0);
      if(tot) tot.textContent = t.total ? soles(suma) : 'A consultar';
      try{ l.scrollIntoView({block: 'nearest'}); }catch(e){}
      try{ if(global.navigator.vibrate && !_reducido()) global.navigator.vibrate(15); }catch(e){}
      if(op.alPaso) try{ op.alPaso(i); }catch(e){}
      i++;
      setTimeout(sig, paso);
    };
    setTimeout(sig, paso ? 350 : 0);
  }
  function cerrarCarrito(){ var d = $('tdCarrito'); if(d){ d.hidden = true; d.innerHTML = ''; } }

  function _compartir(){
    var p = _v.prod; if(!p) return;
    var url = global.location.origin + global.location.pathname + '?c=' + encodeURIComponent(_v.slug) + '&p=' + encodeURIComponent(p.c);
    if(global.navigator.share){ global.navigator.share({title: p.n, url: url}).catch(function(){}); return; }
    try{ global.navigator.clipboard.writeText(url).then(function(){ toast('Link copiado'); }); }catch(e){ global.prompt('Copia el link:', url); }
  }

  function _click(e){
    var a = e.target.closest('a.td-celda');
    if(a && !e.ctrlKey && !e.metaKey && e.button === 0){ e.preventDefault(); abrirProducto(a.getAttribute('data-p'), true); return; }
    var b = e.target.closest('button'); if(!b) return;
    if(b.hasAttribute('data-cat')) return verCategoria(b.getAttribute('data-cat'));
    if(b.hasAttribute('data-mas')){ _v.pag++; pintarGrilla(); return; }
    if(b.hasAttribute('data-volver')){ if(global.history.state && global.history.state.p) global.history.back(); else cerrarProducto(true); return; }
    if(b.hasAttribute('data-info')) return irAFicha();
    if(b.hasAttribute('data-vercompat')){ var cc = global.document.querySelector('#tdFichaC .tf > .tf-b[id]'); if(cc) cc.scrollIntoView({behavior: _reducido() ? 'auto' : 'smooth', block: 'start'}); return; }
    if(b.hasAttribute('data-compartir')) return _compartir();
    if(b.hasAttribute('data-cant')){ _v.cant = Math.max(1, Math.min(999, _v.cant + Number(b.getAttribute('data-cant')))); var o = $('tdCant'); if(o) o.textContent = _v.cant; return; }
    if(b.hasAttribute('data-agregar') && _v.prod){ agregarCodigo(_v.prod.c, _v.cant); return; }
    if(b.hasAttribute('data-preguntar') && _v.prod){ abrirAsesor(_v.prod); return; }
    if(b.hasAttribute('data-quitar')){ _v.carrito = quitar(_v.carrito, b.getAttribute('data-quitar')); _guardarCarrito(); pintarCarrito(); return; }
    if(b.hasAttribute('data-cerrar-carrito')) return cerrarCarrito();
    if(b.hasAttribute('data-ircaja')){ cerrarCarrito(); if(global.Recorrido && global.Recorrido.irCaja) global.Recorrido.irCaja(); return; }
    if(b.hasAttribute('data-copiar-pago')){ var cv = b.getAttribute('data-copiar-pago'); var ok = function(){ toast('Copiado: ' + cv); }; try{ global.navigator.clipboard.writeText(cv).then(ok, function(){ toast('Mantén presionado el número para copiarlo'); }); }catch(e){ toast('Mantén presionado el número para copiarlo'); } return; }
    if(b.hasAttribute('data-avisame') && _v.prod){ global.open(linkWA(_c.tel, 'Hola ' + (_c.nombre || 'Total Tools') + ', avísenme cuando llegue *' + _v.prod.c + '* ' + _v.prod.n + '. Gracias.'), '_blank', 'noopener'); return; }
    if(b.hasAttribute('data-pague')){ global.open(linkWA(_c.tel, mensajePague(_v.carrito, _c.p, _c.nombre, premioDeHoy())), '_blank', 'noopener'); return; }
    if(b.hasAttribute('data-pedir')){ global.open(linkWA(_c.tel, mensajeWA(_v.carrito, _c.p, _c.nombre, premioDeHoy())), '_blank', 'noopener'); return; }
    if(b.id === 'tdCarritoBtn') return abrirCarrito();
    if(b.id === 'tdEntrarBtn' || b.hasAttribute('data-entrar3d')) return entrarTienda();
    if(b.hasAttribute('data-inv-no')){ _ls('td_inv', 'no'); var iv = b.closest('.td-inv'); if(iv) iv.remove(); return; }
    if(b.id === 'tdAsesorBtn') return abrirAsesor(null);
    if(b.id === 'tdBuscarBtn') return alternarBusca();
  }

  function _rutaActual(){
    var sp = new global.URLSearchParams(global.location.search);
    return {slug: slugDe(sp.get('c')), p: sp.get('p') || ''};
  }

  async function iniciar(){
    var r = _rutaActual();
    _v.slug = r.slug;
    _v.carrito = _leerCarrito();
    _pintarCuenta();
    global.document.addEventListener('click', _click);
    global.document.addEventListener('keydown', function(e){
      if(e.key !== 'Escape') return;
      if(!$('tdCarrito').hidden) return cerrarCarrito();
      if(_v.prod) return cerrarProducto(true);
      var bx = $('tdBusca'); if(bx && !bx.hidden){ alternarBusca(); var bb = $('tdBuscarBtn'); if(bb) bb.focus(); }
    });
    global.addEventListener('scroll', buscaAlBajar, {passive: true});
    var q = $('tdQ'), tq = 0;
    if(q) q.addEventListener('input', function(){ clearTimeout(tq); tq = setTimeout(function(){ _v.q = q.value; _v.pag = 1; pintarCats(); pintarGrilla(); }, 160); });
    $('tdCarrito').addEventListener('click', function(e){ if(e.target === e.currentTarget) cerrarCarrito(); });
    global.addEventListener('popstate', function(){ var rr = _rutaActual(); if(rr.p) abrirProducto(rr.p, false); else cerrarProducto(false); });
    try{
      _c = await leerCatalogo(_v.slug);
      _c.cats = Array.isArray(_c.cats) ? _c.cats : [];
    }catch(e){
      $('tdMain').innerHTML = '<div class="td-vacio">Este catálogo no está disponible por ahora. Vuelve a intentarlo en unos minutos.</div>';
      return;
    }
    global.document.title = _c.nombre + ' · Catálogo';
    $('tdMarca').textContent = _c.nombre;
    $('tdMarca').setAttribute('href', '?c=' + encodeURIComponent(_v.slug));
    if(_c.aviso){ var av = $('tdAviso'); av.textContent = _c.aviso; av.hidden = false; }
    pintarCats();
    pintarGrilla();
    if(r.p) abrirProducto(r.p, false);
    else if(debeEntrar(r)) entrarTienda();
    precargarAsesor();
    if(_v.guardado) toast('Sin conexión: estás viendo el catálogo guardado. Se actualiza solo al volver la señal.', 7000);
    registrarGuardado();
  }

  global.Tienda = {buscar: buscar, expandir: expandir, deCategoria: deCategoria, relacionados: relacionados, porCodigo: porCodigo, agregar: agregar, quitar: quitar, totalCarrito: totalCarrito,
    mensajeWA: mensajeWA, mensajePague: mensajePague, pagosLimpios: pagosLimpios, pagaAntes: pagaAntes, linkWA: linkWA, abrirCarrito: abrirCarrito, entrarTienda: entrarTienda, abrirAsesor: abrirAsesor, agregarCodigo: agregarCodigo, carrito: function(){ return _v.carrito.slice(); }, toast: toast, urlCatalogo: urlCatalogo, urlPublica: urlPublica, leerCatalogo: leerCatalogo, slugDe: slugDe, norm: norm, abrirProducto: abrirProducto, cerrarProducto: cerrarProducto, urlFicha: urlFicha, leerFicha: leerFicha, fichaHtml: fichaHtml, datosClave: datosClave, fichaCompleta: fichaCompleta, foto: foto, imgHtml: imgHtml, miniHtml: miniHtml, verCategoria: verCategoria, cargarFichaVista: cargarFichaVista, opinionesHtml: opinionesHtml, chipsHtml: chipsHtml, producto: function(){ return _v.prod; }, _v: _v, datos: function(){ return _c; }};
  if(global.document && global.document.getElementById('tdMain')){
    if(global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  }
})(window);
