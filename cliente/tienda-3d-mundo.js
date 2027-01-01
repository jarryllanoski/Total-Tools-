(function(global){
  'use strict';

  var COLGAR = ['manuales', 'accesorios', 'medicion', 'seguridad'];
  function tableroTex(h, ancho, alto){
    var T = h.T, token = h.token;
    var cv = global.document.createElement('canvas'); cv.width = cv.height = 64;
    var cx = cv.getContext('2d');
    cx.fillStyle = token('g2'); cx.fillRect(0, 0, 64, 64);
    cx.fillStyle = token('g6');
    for(var y = 8; y < 64; y += 16) for(var x = 8; x < 64; x += 16){ cx.beginPath(); cx.arc(x, y, 2.2, 0, Math.PI * 2); cx.fill(); }
    var tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(ancho * 2.5, alto * 2.5);
    return tx;
  }
  function colgados(m, productos, h){
    var T = h.T, token = h.token, mat = h.mat, fusionar = h.fusionar, tarjetaMat = h.tarjetaMat;
    var grupo = new T.Group(), cartas = [], ganchos = [];
    var lista = (productos || []).filter(function(p){ return p.t && COLGAR.indexOf(p.k) >= 0; });
    lista.sort(function(a, b){ return (b.de || 0) - (a.de || 0); });
    var nuevos = (productos || []).filter(function(p){ return p.t && p.de; });
    var fuente = [lista, lista, nuevos.length >= 6 ? nuevos : lista], usados = {};
    var blanco = tarjetaMat();
    var geo = new T.PlaneGeometry(0.46, 0.46);
    var paneles = [
      {x0: 1.5, x1: m.W - 1.5, z: 0.02, rot: 0, n: 0, eje: 'x'},
      {x0: 1.5, x1: m.muro - 4, x: 0.02, rot: Math.PI / 2, n: 0, eje: 'z'},
      {x0: 1.5, x1: m.muro - 4, x: m.W - 0.02, rot: -Math.PI / 2, n: 0, eje: 'z'}
    ];
    var k = 0;
    paneles.forEach(function(pn, ip){
      var src = fuente[ip], ks = 0;
      var largo = pn.x1 - pn.x0;
      if(largo < 2) return;
      var tablero = new T.Mesh(new T.PlaneGeometry(largo, 1.9), new T.MeshLambertMaterial({map: tableroTex(h, largo, 1.9)}));
      if(ip === 2 && src === nuevos){ var tit = h.etiqueta('NOVEDADES Y MÁS VENDIDOS', {fondo: h.token('t9'), fuente: 26, alto: 48, escala: 0.0055}); tit.position.set(pn.x - 0.1, 2.85, pn.x1 - 3); tit.rotation.y = pn.rot; grupo.add(tit); }
      var centro = pn.x0 + largo / 2;
      if(pn.eje === 'x') tablero.position.set(centro, 1.65, pn.z); else tablero.position.set(pn.x, 1.65, centro);
      tablero.rotation.y = pn.rot;
      grupo.add(tablero);
      var porFila = Math.floor(largo / 0.7);
      [2.25, 1.6, 1.0].forEach(function(y){
        for(var i = 0; i < porFila && k < 90; i++){
          while(ks < src.length && usados[src[ks].c]) ks++;
          var p = src[ks++]; if(!p) break;
          usados[p.c] = 1; k++;
          var a = ip === 2 ? pn.x1 - 0.35 - i * (largo - 0.7) / Math.max(1, porFila - 1) : pn.x0 + 0.35 + i * (largo - 0.7) / Math.max(1, porFila - 1);
          var c = new T.Mesh(geo, blanco);
          var sep = 0.05;
          if(pn.eje === 'x'){ c.position.set(a, y - 0.05, pn.z + sep); ganchos.push([0.02, 0.02, 0.1, a, y + 0.22, pn.z + 0.05]); }
          else { c.position.set(pn.x + (pn.rot > 0 ? sep : -sep), y - 0.05, a); ganchos.push([0.1, 0.02, 0.02, pn.x + (pn.rot > 0 ? 0.05 : -0.05), y + 0.22, a]); }
          c.rotation.y = pn.rot;
          c.userData = {p: p, colgado: true, cargada: false};
          grupo.add(c); cartas.push(c);
        }
      });
    });
    if(ganchos.length) grupo.add(fusionar(ganchos, mat('g9')));
    return {grupo: grupo, cartas: cartas};
  }


  function miniaturas(h){
    var T = h.T, col = h.col, P = h.P, personaje = h.personaje;
    var cv = global.document.createElement('canvas');
    var rd = new T.WebGLRenderer({canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true});
    rd.setSize(120, 150, false); rd.setPixelRatio(1);
    var es = new T.Scene();
    es.add(new T.HemisphereLight(col('blanco'), col('g7'), 1.1));
    var sl = new T.DirectionalLight(col('blanco'), 0.5); sl.position.set(2, 3, 4); es.add(sl);
    var cam = new T.PerspectiveCamera(30, 120 / 150, 0.1, 20); cam.position.set(0.9, 1.1, 2.6); cam.lookAt(0, 0.7, 0);
    var out = {};
    P().PERSONAJES.forEach(function(p){
      var m = personaje(p); m.rotation.y = 0.35; es.add(m);
      rd.render(es, cam);
      out[p.id] = cv.toDataURL('image/png');
      es.remove(m);
    });
    rd.dispose();
    return out;
  }

  function entrada(h){
    var P = h.P, _ls = h.ls, esc = h.esc, $ = h.$, montar = h.montar;
    var d = global.Tienda.datos();
    if(!d) return;
    var guardado = _ls('td_pj') || '', apodo = _ls('td_apodo') || '';
    if(guardado && P().PERSONAJES.some(function(p){ return p.id === guardado; })){ _ls('td_modo', 'tienda'); montar(P().lookDe(guardado), P().limpiarApodo(apodo)); return; }
    var imgs = {};
    try{ imgs = miniaturas(h); }catch(e){}
    var e = $('rcPuerta');
    if(!e){ e = global.document.createElement('div'); e.id = 'rcPuerta'; e.className = 'rc-puerta t3-puerta'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'Entrada a la tienda'); global.document.body.appendChild(e); }
    e.innerHTML = '<div class="rc-elige"><div class="rc-letrero">' + esc(d.nombre) + '</div><p class="rc-sub">Elige tu personaje y entra a la tienda</p>' +
      '<div class="rc-pjs" role="radiogroup" aria-label="Personaje">' + P().PERSONAJES.map(function(p){ return '<button type="button" class="rc-pj" role="radio" data-pj="' + p.id + '" aria-checked="' + (p.id === (guardado || 'maestro')) + '" aria-label="' + esc(p.n) + '">' + (imgs[p.id] ? '<img src="' + imgs[p.id] + '" alt="">' : '') + '<span>' + esc(p.n) + '</span></button>'; }).join('') + '</div>' +
      '<label class="rc-apodo">Tu apodo (opcional)<input id="rcApodo" maxlength="16" autocomplete="off" value="' + esc(apodo) + '" placeholder="Ej. Maestro Juan"></label>' +
      '<button type="button" class="td-pildora" data-entrar>Entrar</button><button type="button" class="rc-solo" data-catalogo>Prefiero ver el catálogo</button></div>';
    e.hidden = false;
    var sel = P().PERSONAJES[Math.floor(Math.random() * P().PERSONAJES.length)].id;
    Array.prototype.forEach.call(e.querySelectorAll('[data-pj]'), function(x){ x.setAttribute('aria-checked', String(x.getAttribute('data-pj') === sel)); });
    e.onclick = function(ev){
      var b = ev.target.closest('button'); if(!b) return;
      if(b.hasAttribute('data-pj')){ sel = b.getAttribute('data-pj'); Array.prototype.forEach.call(e.querySelectorAll('[data-pj]'), function(x){ x.setAttribute('aria-checked', String(x === b)); }); return; }
      if(b.hasAttribute('data-catalogo')){ _ls('td_modo', 'catalogo'); e.hidden = true; return; }
      if(b.hasAttribute('data-entrar')){
        var ap = P().limpiarApodo(($('rcApodo') || {}).value);
        _ls('td_pj', sel); _ls('td_apodo', ap); _ls('td_modo', 'tienda');
        e.hidden = true;
        montar(P().lookDe(sel), ap);
      }
    };
    var b0 = e.querySelector('[data-entrar]'); if(b0) b0.focus();
  }

  function isla(m, h){
    var T = h.T, grupo = new T.Group(), cartas = [];
    var L = m.largo, alto = 0.9;
    grupo.add(h.fusionar([[L, alto, 0.9, L / 2, alto / 2, 0.5]], h.mat('t8')));
    grupo.add(h.fusionar([[L + 0.12, 0.06, 1.02, L / 2, alto + 0.03, 0.5], [L + 0.04, 0.04, 0.04, L / 2, 0.02, 0.96], [L + 0.04, 0.04, 0.04, L / 2, 0.02, 0.04]], h.mat('arte-madera')));
    grupo.add(h.fusionar([[0.06, 1.2, 0.06, L / 2, alto + 0.6, 0.5]], h.mat('g9')));
    var cartel = h.etiqueta('DESTACADOS', {fondo: h.token('t9'), fuente: 30, alto: 56, escala: 0.006}); cartel.position.set(L / 2, alto + 1.45, 0.5); grupo.add(cartel);
    var geo = new T.PlaneGeometry(0.62, 0.62), blanco = h.tarjetaMat();
    var lugares = [];
    [0.5, L / 2, L - 0.5].forEach(function(x){ lugares.push({x: x, z: 0.97, r: 0}); });
    [0.5, L / 2, L - 0.5].forEach(function(x){ lugares.push({x: x, z: 0.03, r: Math.PI}); });
    lugares.push({x: -0.02, z: 0.5, r: -Math.PI / 2}, {x: L + 0.02, z: 0.5, r: Math.PI / 2});
    (m.prods || []).slice(0, lugares.length).forEach(function(p, i){
      var c = new T.Mesh(geo, blanco), l = lugares[i];
      c.position.set(l.x, alto + 0.38, l.z); c.rotation.y = l.r;
      c.userData = {p: p, mostrador: true, cargada: false};
      grupo.add(c); cartas.push(c);
    });
    grupo.position.set(m.x, 0, m.y);
    grupo.userData = {cartas: cartas, mats: []};
    return grupo;
  }

  function bienvenida(h){
    var cont = h.$('rcTienda'); if(!cont || h.$('t3Hola')) return;
    var cats = (h.cats || []).slice(0, 4);
    cont.insertAdjacentHTML('beforeend', '<section class="t3-hola" id="t3Hola" role="status"><b>Bienvenido a ' + h.esc(h.nombre || 'la tienda') + '</b><span>¿Qué buscas hoy?</span><div class="t3-hola-c">' +
      cats.map(function(c){ return '<button type="button" class="t3-fil" data-hola="' + h.esc(c.id) + '">' + h.esc(c.n) + '</button>'; }).join('') +
      '</div><button type="button" class="td-ico t3-hola-x" data-hola-x aria-label="Cerrar bienvenida" title="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" style="fill:none;stroke:currentColor;stroke-width:2"/></svg></button></section>');
    var e = h.$('t3Hola');
    var fuera = function(){ if(e && e.parentNode) e.remove(); };
    e.onclick = function(ev){ var b = ev.target.closest('button'); if(!b) return; if(b.hasAttribute('data-hola')) h.ir(b.getAttribute('data-hola')); fuera(); };
    setTimeout(fuera, 9000);
  }

  function cajero(grupo, c, h){
    var T = h.T;
    var pj = h.personaje(h.P().lookDe('electricista'));
    pj.position.set(c.largo / 2 - 0.1, 0, -0.25); grupo.add(pj);
    var pc = h.fusionar([[0.55, 0.36, 0.04, c.largo / 2 + 0.95, 1.32, 0.3], [0.06, 0.28, 0.06, c.largo / 2 + 0.95, 1.06, 0.3], [0.4, 0.02, 0.16, c.largo / 2 + 0.95, 1.0, 0.55]], h.mat('g11'));
    grupo.add(pc);
    var brillo = new T.Mesh(new T.PlaneGeometry(0.5, 0.31), new T.MeshBasicMaterial({color: h.col('t3')}));
    brillo.position.set(c.largo / 2 + 0.95, 1.32, 0.323); grupo.add(brillo);
    var lector = h.fusionar([[0.3, 0.05, 0.22, c.largo / 2 - 0.85, 1.02, 0.6], [0.1, 0.16, 0.1, c.largo / 2 - 0.85, 1.12, 0.48]], h.mat('g9'));
    grupo.add(lector);
    var luz = new T.Mesh(new T.PlaneGeometry(0.26, 0.18), new T.MeshBasicMaterial({color: h.col('r9'), transparent: true, opacity: 0.85}));
    luz.rotation.x = -Math.PI / 2; luz.position.set(c.largo / 2 - 0.85, 1.05, 0.6); luz.visible = false; grupo.add(luz);
    luz.userData.pj = pj;
    return luz;
  }

  function exhibidor(e, h){
    var T = h.T, g = new T.Group(), cartas = [];
    g.add(h.fusionar([[0.9, 1.1, 0.5, 0.5, 0.55, 0.5]], h.mat('t8')));
    g.add(h.fusionar([[0.06, 0.7, 0.06, 0.5, 1.45, 0.5]], h.mat('g9')));
    var cartel = h.etiqueta('ÚLTIMO MOMENTO', {fondo: h.token('t9'), fuente: 24, alto: 44, escala: 0.0045}); cartel.position.set(0.5, 1.95, 0.5); g.add(cartel);
    var geo = new T.PlaneGeometry(0.36, 0.36), blanco = h.tarjetaMat();
    e.prods.forEach(function(p, i){
      var c = new T.Mesh(geo, blanco);
      c.position.set(0.28 + (i % 2) * 0.44, 1.35 - Math.floor(i / 2) * 0.42, 0.76);
      c.userData = {p: p, mostrador: true, cargada: false};
      g.add(c); cartas.push(c);
    });
    g.position.set(e.x, 0, e.y);
    g.userData = {cartas: cartas, mats: []};
    return g;
  }

  function delfiVida(r, dm, t, dt){
    var yo = r.yo, dx = yo.x - dm.position.x, dz = yo.y - dm.position.z, d = Math.sqrt(dx * dx + dz * dz), ahora = Date.now();
    var br = dm.userData.brazo, quieto = !r.andando && !r.ruta.length;
    if(r.delfiSenala){
      if(ahora > r.delfiSenala.hasta) r.delfiSenala = null;
      else {
        var ang = Math.atan2(r.delfiSenala.x - dm.position.x, r.delfiSenala.y - dm.position.z), dif = Math.atan2(Math.sin(ang - dm.rotation.y), Math.cos(ang - dm.rotation.y));
        dm.rotation.y += dif * Math.min(1, dt * 5);
        if(br) br.rotation.z = -2.3;
        return;
      }
    }
    if(d < 4 && !r.delfiVio){ r.delfiVio = true; r.delfiOla = ahora + 1800; }
    if(d > 6){ r.delfiVio = false; r.delfiCerca = 0; if(r.delfiMsg === OFRECE) r.delfiMsg = ''; }
    if(r.delfiOla){
      if(ahora > r.delfiOla) r.delfiOla = 0;
      else if(br) br.rotation.z = -2.2 + Math.sin(t * 12) * 0.45;
    }
    var yaUso = false;
    try{ yaUso = global.localStorage.getItem('td_delfi') === '1'; }catch(e){}
    if(d < 2.6 && quieto && !yaUso && !r.viendo){
      r.delfiCerca = (r.delfiCerca || 0) + dt;
      if(r.delfiCerca > 2.5 && !r.delfiMsg) r.delfiMsg = OFRECE;
    } else if(!quieto){ r.delfiCerca = 0; if(r.delfiMsg === OFRECE && d > 3.5) r.delfiMsg = ''; }
  }
  var OFRECE = '¿Te ayudo a encontrar algo?';

  function caja3d(c, h){
    var T = h.T, caja = h.caja, mat = h.mat, etiqueta = h.etiqueta, token = h.token;
    var grupo = new T.Group();
    var cuerpo = caja(c.largo, 0.95, 0.8, mat('t8')); cuerpo.position.set(c.largo / 2, 0.475, 0.5); grupo.add(cuerpo);
    var tapa = caja(c.largo + 0.1, 0.05, 0.9, mat('arte-madera')); tapa.position.set(c.largo / 2, 0.97, 0.5); grupo.add(tapa);
    var cartel = etiqueta('CAJA', {fondo: token('t9'), fuente: 30, alto: 56, escala: 0.006}); cartel.position.set(c.largo / 2, 1.9, 0.5); grupo.add(cartel);
    grupo.position.set(c.x, 0, c.y);
    cuerpo.userData = {caja: true}; tapa.userData = {caja: true};
    grupo.userData = {mats: []};
    return grupo;
  }
  function llenarCarro(_r, lista, h){
    var T = h.T, col = h.col, escU = h.escU, etiqueta = h.etiqueta, token = h.token, $ = h.$;
    var cont = _r.carro3d.userData.contenido;
    while(cont.children.length) cont.remove(cont.children[0]);
    var d = global.Tienda.datos() || {p: []};
    var total = 0;
    (lista || []).forEach(function(x, i){
      total += x.n;
      if(i >= 6) return;
      var p = d.p.filter(function(q){ return q.c === x.c; })[0];
      var m = new T.Mesh(new T.PlaneGeometry(0.17, 0.17), new T.MeshBasicMaterial({color: col('blanco')}));
      m.position.set(-0.15 + (i % 3) * 0.15, 0.56 + Math.floor(i / 3) * 0.12, Math.floor(i / 3) ? -0.06 : 0.06);
      m.userData.foto = true;
      var url = p && ((global.Tienda.foto && global.Tienda.foto(p.m || p.t, 256)) || escU(p.t));
      if(url){ var l = new T.TextureLoader(); l.setCrossOrigin('anonymous'); l.load(url, function(tx){ m.material.map = tx; m.material.needsUpdate = true; }); }
      cont.add(m);
    });
    if(total){ var e = etiqueta(String(total), {fondo: token('t9'), fuente: 30, alto: 48, escala: 0.005}); e.position.set(0, 1.0, 0); cont.add(e); }
    var n = $('t3CarN'); if(n){ n.hidden = !total; n.textContent = total > 99 ? '99+' : String(total); }
  }
  function informes3d(i, h){
    var T = h.T, caja = h.caja, mat = h.mat, etiqueta = h.etiqueta, token = h.token;
    var g = new T.Group();
    var mesa = caja(1.2, 0.9, 0.6, mat('g10')); mesa.position.set(0.6, 0.45, 0.3); g.add(mesa);
    var cartel = etiqueta('INFORMES', {fondo: token('t9'), fuente: 28, alto: 52, escala: 0.0055}); cartel.position.set(0.6, 2.2, 0.3); g.add(cartel);
    mesa.userData = {informes: true};
    g.position.set(i.x, 0, i.y);
    return {grupo: g, tocables: [mesa]};
  }
  function sobreBlanco(h, url, lado, ok, mal){
    var T = h.T, token = h.token;
    if(!url){ mal(); return; }
    var img = new global.Image();
    img.crossOrigin = 'anonymous';
    img.onload = function(){
      var cv = global.document.createElement('canvas'); cv.width = cv.height = lado;
      var cx = cv.getContext('2d');
      cx.fillStyle = token('blanco'); cx.fillRect(0, 0, lado, lado);
      var e = Math.min(lado / img.width, lado / img.height) * 0.94, w = img.width * e, h = img.height * e;
      cx.drawImage(img, (lado - w) / 2, (lado - h) / 2, w, h);
      ok(new T.CanvasTexture(cv));
    };
    img.onerror = mal;
    img.src = url;
  }

  global.Mundo3d = {colgados: colgados, COLGAR: COLGAR, entrada: entrada, isla: isla, bienvenida: bienvenida, cajero: cajero, sobreBlanco: sobreBlanco, exhibidor: exhibidor, delfiVida: delfiVida, caja3d: caja3d, llenarCarro: llenarCarro, informes3d: informes3d, OFRECE: OFRECE};
})(window);
