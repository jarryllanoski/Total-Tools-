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
        for(var i = 0; i < porFila && k < 140; i++){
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
    pj.position.set(c.largo / 2 - 0.1, 0, 1.25); pj.rotation.y = Math.PI; grupo.add(pj);
    var pc = h.fusionar([[0.55, 0.36, 0.04, c.largo / 2 + 0.95, 1.32, 0.7], [0.06, 0.28, 0.06, c.largo / 2 + 0.95, 1.06, 0.7], [0.4, 0.02, 0.16, c.largo / 2 + 0.95, 1.0, 0.45]], h.mat('g11'));
    grupo.add(pc);
    var brillo = new T.Mesh(new T.PlaneGeometry(0.5, 0.31), new T.MeshBasicMaterial({color: h.col('t3')}));
    brillo.position.set(c.largo / 2 + 0.95, 1.32, 0.723); grupo.add(brillo);
    var lector = h.fusionar([[0.3, 0.05, 0.22, c.largo / 2 - 0.85, 1.02, 0.4], [0.1, 0.16, 0.1, c.largo / 2 - 0.85, 1.12, 0.52]], h.mat('g9'));
    grupo.add(lector);
    var luz = new T.Mesh(new T.PlaneGeometry(0.26, 0.18), new T.MeshBasicMaterial({color: h.col('r9'), transparent: true, opacity: 0.85}));
    luz.rotation.x = -Math.PI / 2; luz.position.set(c.largo / 2 - 0.85, 1.05, 0.4); luz.visible = false; grupo.add(luz);
    luz.userData.pj = pj;
    return luz;
  }

  function fila(f, mp, h){
    var T = h.T, g = new T.Group(), cartas = [], alto = 1.1, largo = f.y1 - f.y0 + 1;
    var lados = [{x: f.izq, rot: Math.PI / 2, dx: 0.97}].concat(f.der < mp.W - 1 ? [{x: f.der, rot: -Math.PI / 2, dx: 0.03}] : []);
    var cajas = [], tapas = [];
    lados.forEach(function(l){ cajas.push([0.6, alto, largo - 0.1, l.x + 0.5, alto / 2, f.y0 + largo / 2]); tapas.push([0.66, 0.05, largo, l.x + 0.5, alto + 0.025, f.y0 + largo / 2]); });
    g.add(h.fusionar(cajas, h.mat('t8'))); g.add(h.fusionar(tapas, h.mat('arte-madera')));
    var cartel = h.etiqueta('ÚLTIMO MOMENTO', {fondo: h.token('t9'), fuente: 24, alto: 44, escala: 0.0045}); cartel.position.set(f.izq + 0.5, 1.75, f.y0 + largo / 2); g.add(cartel);
    var geo = new T.PlaneGeometry(0.34, 0.34), blanco = h.tarjetaMat(), k = 0;
    lados.forEach(function(l){
      for(var i = 0; i < largo * 2 && k < f.prods.length; i++){
        var c = new T.Mesh(geo, blanco);
        c.position.set(l.x + (l.rot > 0 ? 0.81 : 0.19), 0.82 - Math.floor(i / largo) * 0.4, f.y0 + 0.5 + (i % largo));
        c.rotation.y = l.rot;
        c.userData = {p: f.prods[k++], mostrador: true, cargada: false};
        g.add(c); cartas.push(c);
      }
    });
    g.userData = {cartas: cartas, mats: []};
    return g;
  }

  function ambiente(mp, h){
    var T = h.T, g = new T.Group(), esp = 2 + mp.LARGO + 1, fin = mp.muro - 8;
    _ofertas = {};
    g.add(h.fusionar([[1.6, 0.01, fin - 2, esp + 0.5, 0.012, 2 + (fin - 2) / 2], [mp.W - 2, 0.01, 1, mp.W / 2, 0.012, 1.7], [1, 0.01, mp.muro - 7, 0.9, 0.012, 1.2 + (mp.muro - 7) / 2], [1, 0.01, mp.muro - 7, mp.W - 0.9, 0.012, 1.2 + (mp.muro - 7) / 2]], h.mat('t2')));
    var vistos = {};
    mp.gondolas.forEach(function(gd){
      if(vistos[gd.cat]) return; vistos[gd.cat] = 1;
      var e = h.etiqueta(String(gd.n).toUpperCase(), {fondo: h.token('t9'), fuente: 34, alto: 60, escala: 0.0065});
      e.position.set(esp + 0.5, 3.9, gd.y + 0.5); g.add(e);
    });
    var rep = [], caj = [], azar = 7, rnd = function(){ azar = (azar * 16807) % 2147483647; return azar / 2147483647; };
    var tramo = function(x0, z0, x1, z1, fx, fz){
      var lx = Math.abs(x1 - x0), lz = Math.abs(z1 - z0), l = Math.max(lx, lz);
      rep.push([lx || 0.5, 0.05, lz || 0.5, (x0 + x1) / 2 + fx * 0.25, 2.72, (z0 + z1) / 2 + fz * 0.25]);
      rep.push([lx || 0.5, 0.05, lz || 0.5, (x0 + x1) / 2 + fx * 0.25, 3.42, (z0 + z1) / 2 + fz * 0.25]);
      for(var t = 0.5; t < l - 0.4; t += 0.75){
        [2.75, 3.45].forEach(function(y){
          var a = 0.45 + rnd() * 0.25, b = 0.3 + rnd() * 0.3, px = lx ? x0 + t : x0 + fx * 0.25, pz = lz ? z0 + t : z0 + fz * 0.25;
          caj.push([lx ? a : 0.42, b, lz ? a : 0.42, px, y + b / 2, pz]);
        });
      }
    };
    tramo(1, 0.05, mp.W - 1, 0.05, 0, 1);
    tramo(0.05, 1, 0.05, mp.muro - 4, 1, 0);
    tramo(mp.W - 0.05, 1, mp.W - 0.05, mp.muro - 4, -1, 0);
    g.add(h.fusionar(rep, h.mat('g7'))); g.add(h.fusionar(caj, h.mat('arte-madera')));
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
  var _son = null;
  function sonando(){ return !!_son; }
  function musica(on){
    try{ global.localStorage.setItem('td_musica', on ? '1' : '0'); }catch(e){}
    if(!on){ if(_son){ clearInterval(_son.t); try{ _son.ctx.close(); }catch(e){} _son = null; } return; }
    if(_son) return;
    var AC = global.AudioContext || global.webkitAudioContext; if(!AC) return;
    var ctx = new AC(), sal = ctx.createGain(); sal.gain.value = 0.035; sal.connect(ctx.destination);
    var acordes = [[261.6, 329.6, 392, 493.9], [220, 261.6, 329.6, 392], [174.6, 220, 261.6, 329.6], [196, 246.9, 293.7, 392]], k = 0;
    var toca = function(){
      var ahora = ctx.currentTime, ac = acordes[k++ % acordes.length];
      ac.forEach(function(f){
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f / 2;
        g.gain.setValueAtTime(0, ahora); g.gain.linearRampToValueAtTime(0.25, ahora + 1.2); g.gain.linearRampToValueAtTime(0, ahora + 3.9);
        o.connect(g); g.connect(sal); o.start(ahora); o.stop(ahora + 4);
      });
    };
    toca();
    _son = {ctx: ctx, t: setInterval(toca, 4000)};
  }

  var _ofertas = {};
  function oferta(r, g, h){
    if(_ofertas[g.cat]) return;
    _ofertas[g.cat] = 1;
    var p = (g.caras[0].slots.map(function(s){ return s.p; }).filter(function(x){ return x.de && x.t; })[0]) || (g.caras[0].slots[0] || {}).p;
    var cont = h.$('rcTienda'); if(!p || !cont) return;
    var viejo = h.$('t3Oferta'); if(viejo) viejo.remove();
    cont.insertAdjacentHTML('beforeend', '<div class="t3-oferta" id="t3Oferta" role="status"><small>En este pasillo</small><b>' + h.esc(p.n) + '</b><button type="button" class="td-pildora sec" data-ofer="' + h.esc(p.c) + '">Ver</button></div>');
    var e = h.$('t3Oferta');
    e.onclick = function(ev){ var b = ev.target.closest('[data-ofer]'); if(b && global.Recorrido.verProducto) global.Recorrido.verProducto(b.getAttribute('data-ofer')); e.remove(); };
    setTimeout(function(){ if(e.parentNode) e.remove(); }, 6000);
  }

  function pantallas(mp, productos, h, pinta){
    var T = h.T, g = new T.Group();
    var lista = (productos || []).filter(function(p){ return p.de && p.t; }).slice(0, 12);
    if(lista.length < 2) lista = (productos || []).filter(function(p){ return p.t; }).slice(0, 8);
    if(!lista.length) return g;
    var sitios = [{x: mp.W / 2, y: 2.9, z: 0.08, r: 0}, {x: mp.W - 0.08, y: 2.9, z: mp.muro - 12, r: -Math.PI / 2}, {x: 0.08, y: 2.9, z: mp.muro - 12, r: Math.PI / 2}];
    var pantallas = sitios.map(function(s, i){
      g.add(h.fusionar([[s.r ? 0.08 : 2.2, 1.35, s.r ? 2.2 : 0.08, s.x + (s.r > 0 ? 0.02 : s.r < 0 ? -0.02 : 0), s.y, s.z + (s.r ? 0 : 0.02)]], h.mat('g11')));
      var m = new T.Mesh(new T.PlaneGeometry(1.2, 1.2), new T.MeshBasicMaterial({color: h.col('blanco')}));
      m.position.set(s.x + (s.r > 0 ? 0.07 : s.r < 0 ? -0.07 : 0), s.y, s.z + (s.r ? 0 : 0.07)); m.rotation.y = s.r;
      g.add(m); return {m: m, k: i};
    });
    var cache = {}, l = new T.TextureLoader(); l.setCrossOrigin('anonymous');
    var poner = function(pn){
      var p = lista[pn.k % lista.length], u = (global.Tienda.foto && global.Tienda.foto(p.m || p.t, 512)) || p.t;
      var listo = function(tx){ pn.m.material.map = tx; pn.m.material.needsUpdate = true; pinta(); };
      if(cache[u]) listo(cache[u]); else l.load(u, function(tx){ cache[u] = tx; listo(tx); });
    };
    pantallas.forEach(poner);
    var t = setInterval(function(){ if(!global.Recorrido || !global.Recorrido.estado || !global.Recorrido.estado()){ clearInterval(t); return; } pantallas.forEach(function(pn){ pn.k += 3; poner(pn); }); }, 6000);
    return g;
  }

  function cobrar(_r, pinta){
    var Td = global.Tienda; if(!Td.abrirCarrito) return;
    if(!Td.carrito().length){ Td.toast('Tu carrito está vacío: agrega productos desde los estantes'); return; }
    _r.enCaja = true;
    Td.abrirCarrito({cobrar: true, alPaso: function(){
      var l = _r && _r.luzCaja; if(!l) return;
      l.visible = true; var pj = l.userData.pj; if(pj) pj.rotation.y = Math.PI - 0.5;
      pinta();
      setTimeout(function(){ l.visible = false; if(pj) pj.rotation.y = Math.PI; pinta(); }, 170);
    }});
  }
  function vigilaCaja(_r, mirarHacia, cobrar){
    var c = _r.mapa.caja, dx = _r.yo.x - (c.x + c.largo / 2), dy = _r.yo.y - (c.y - 0.5), d = Math.sqrt(dx * dx + dy * dy);
    if(d > 2.6) _r.enCaja = false;
    else if(d < 1.3 && !_r.enCaja && !_r.viendo && global.Tienda.carrito().length){ mirarHacia({x: c.x + 1, y: c.y + 1}); cobrar(); }
  }
  function pasillosHtml(mapa, esc){
    var vistos = {};
    return '<div class="rc-pas" role="menu"><button type="button" role="menuitemcheckbox" data-musica aria-checked="' + !!(sonando()) + '">Música ambiente<small>' + (sonando() ? 'Encendida' : 'Apagada') + '</small></button>' + mapa.gondolas.filter(function(g){ if(vistos[g.cat]) return false; vistos[g.cat] = 1; return true; }).map(function(g){ return '<button type="button" role="menuitem" data-pasillo="' + esc(g.cat) + '">' + esc(g.n) + '<small>' + g.total + '</small></button>'; }).join('') + '</div>';
  }
  function delfi(h){
    var T = h.T, mat = h.mat, etiqueta = h.etiqueta, token = h.token, sombra = h.sombra;
    var g = new T.Group();
    var azul = mat('arte-azul'), blanco = mat('blanco'), polo = mat('t9'), negro = mat('g12'), boca = mat('arte-rojo');
    var cuerpo = new T.Mesh(new T.CylinderGeometry(0.2, 0.24, 0.5, 14), polo); cuerpo.position.y = 0.55; g.add(cuerpo);
    var logo = etiqueta('TOTAL', {color: token('blanco'), fuente: 30, alto: 44, escala: 0.0028}); logo.position.set(0, 0.62, 0.23); g.add(logo);
    var cola = new T.Mesh(new T.ConeGeometry(0.12, 0.3, 10), azul); cola.position.set(0, 0.2, -0.05); cola.rotation.x = Math.PI; g.add(cola);
    var aleta = new T.Mesh(new T.ConeGeometry(0.16, 0.06, 3), azul); aleta.position.set(0, 0.08, -0.05); aleta.rotation.x = Math.PI / 2; g.add(aleta);
    var cabeza = new T.Mesh(new T.SphereGeometry(0.22, 18, 14), azul); cabeza.scale.set(1, 1.05, 1.1); cabeza.position.y = 1.0; g.add(cabeza);
    var hocico = new T.Mesh(new T.SphereGeometry(0.1, 14, 10), azul); hocico.scale.set(1.1, 0.75, 1.8); hocico.position.set(0, 0.93, 0.24); g.add(hocico);
    var panza = new T.Mesh(new T.SphereGeometry(0.11, 14, 10), blanco); panza.scale.set(1.15, 0.6, 1.6); panza.position.set(0, 0.88, 0.22); g.add(panza);
    var sonrisa = new T.Mesh(new T.TorusGeometry(0.075, 0.014, 6, 14, Math.PI), boca); sonrisa.rotation.set(Math.PI, 0, 0); sonrisa.position.set(0, 0.91, 0.36); g.add(sonrisa);
    [-1, 1].forEach(function(l){
      var ojo = new T.Mesh(new T.SphereGeometry(0.055, 12, 10), blanco); ojo.position.set(0.075 * l, 1.06, 0.18); g.add(ojo);
      var pupila = new T.Mesh(new T.SphereGeometry(0.028, 10, 8), negro); pupila.position.set(0.075 * l, 1.06, 0.225); g.add(pupila);
      var brazo = new T.Mesh(new T.SphereGeometry(0.07, 10, 8), azul); brazo.scale.set(0.7, 1.8, 0.8); brazo.position.set(0.25 * l, 0.6, 0.02); brazo.rotation.z = -0.4 * l; g.add(brazo);
      if(l > 0) g.userData.brazo = brazo;
      var cup = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.05, 12), negro); cup.rotation.z = Math.PI / 2; cup.position.set(0.215 * l, 1.0, 0); g.add(cup);
    });
    var arco = new T.Mesh(new T.TorusGeometry(0.225, 0.018, 6, 20, Math.PI), negro); arco.position.y = 1.0; g.add(arco);
    var micro = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, 0.2, 6), negro); micro.rotation.set(Math.PI / 2.4, 0, Math.PI / 6); micro.position.set(-0.17, 0.92, 0.12); g.add(micro);
    var gorra = new T.Mesh(new T.SphereGeometry(0.225, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), polo); gorra.position.y = 1.07; g.add(gorra);
    var visera = new T.Mesh(new T.CylinderGeometry(0.15, 0.15, 0.02, 16, 1, false, -Math.PI / 2, Math.PI), polo); visera.position.set(0, 1.08, 0.18); g.add(visera);
    g.add(sombra(0.34));
    g.userData.fase = 0;
    return g;
  }

  function paredes(m, nombre, h){
    var T = h.T, caja = h.caja, mat = h.mat, col = h.col, fusionar = h.fusionar, texto = h.texto, token = h.token;
    var grupo = new T.Group();
    var alto = 4.2, mp = mat('g6'), mf = mat('g7');
    var fondo = caja(m.W, alto, 0.2, mp); fondo.position.set(m.W / 2, alto / 2, -0.1); grupo.add(fondo);
    var izq = caja(0.2, alto, m.muro, mf); izq.position.set(-0.1, alto / 2, m.muro / 2); grupo.add(izq);
    var der = caja(0.2, alto, m.muro, mf); der.position.set(m.W + 0.1, alto / 2, m.muro / 2); grupo.add(der);
    var fachada = mat('g3');
    var dx = m.puerta.x + m.puerta.ancho;
    var frente = [[m.puerta.x, alto, m.puerta.x / 2, alto / 2], [m.W - dx, alto, dx + (m.W - dx) / 2, alto / 2], [m.puerta.ancho, alto - 2.6, m.puerta.x + m.puerta.ancho / 2, 2.6 + (alto - 2.6) / 2]];
    grupo.add(fusionar(frente.map(function(f){ return [f[0], f[1], 0.12, f[2], f[3], m.muro + 0.24]; }), fachada));
    grupo.add(fusionar(frente.map(function(f){ return [f[0], f[1], 0.18, f[2], f[3], m.muro + 0.09]; }), mp));
    var franja = caja(m.W + 0.4, 0.5, 0.34, mat('t9')); franja.position.set(m.W / 2, alto - 0.25, m.muro + 0.15); grupo.add(franja);
    var cartel = texto(String(nombre || 'TOTAL TOOLS').toUpperCase(), {fondo: token('t9'), color: token('blanco'), fuente: 72, alto: 120, pad: 80, radio: 4});
    var letrero = new T.Mesh(new T.PlaneGeometry(cartel.ancho / 120 * 1.1, 1.1), new T.MeshBasicMaterial({map: cartel.tex}));
    letrero.position.set(m.W / 2, alto + 0.75, m.muro + 0.31); grupo.add(letrero);
    var luz = caja(cartel.ancho / 120 * 1.1 + 0.3, 0.06, 0.1, new T.MeshBasicMaterial({color: col('t11')})); luz.position.set(m.W / 2, alto + 0.17, m.muro + 0.35); grupo.add(luz);
    var vitrinaM = new T.MeshLambertMaterial({color: col('t11'), transparent: true, opacity: 0.22});
    [[1, m.puerta.x - 2], [dx + 1, m.W - dx - 2]].forEach(function(v){
      if(v[1] < 1) return;
      var vit = new T.Mesh(new T.PlaneGeometry(v[1], 1.9), vitrinaM); vit.position.set(v[0] + v[1] / 2, 1.35, m.muro + 0.31); grupo.add(vit);
    });
    var marco = mat('g9');
    var mi = caja(0.08, 2.6, 0.1, marco); mi.position.set(m.puerta.x, 1.3, m.muro + 0.3); grupo.add(mi);
    var md = caja(0.08, 2.6, 0.1, marco); md.position.set(dx, 1.3, m.muro + 0.3); grupo.add(md);
    var vidrio = new T.MeshLambertMaterial({color: col('t12'), transparent: true, opacity: 0.32});
    var hojaI = new T.Group(), hojaD = new T.Group();
    var ancho = m.puerta.ancho / 2;
    [hojaI, hojaD].forEach(function(h, i){
      var v = new T.Mesh(new T.PlaneGeometry(ancho - 0.06, 2.5), vidrio); v.position.set(0, 1.25, 0); h.add(v);
      var mk = caja(ancho, 0.06, 0.06, marco); mk.position.set(0, 2.5, 0); h.add(mk);
      var mk2 = caja(ancho, 0.06, 0.06, marco); mk2.position.set(0, 0.03, 0); h.add(mk2);
      var tir = caja(0.03, 0.6, 0.04, marco); tir.position.set(i ? -ancho / 2 + 0.1 : ancho / 2 - 0.1, 1.1, 0.04); h.add(tir);
    });
    hojaI.position.set(m.puerta.x + ancho / 2, 0, m.muro + 0.2);
    hojaD.position.set(m.puerta.x + ancho * 1.5, 0, m.muro + 0.2);
    grupo.add(hojaI, hojaD);
    var focos = [];
    for(var z = 2; z < m.muro - 1; z += 3){
      for(var x = 3; x < m.W - 2; x += 6) focos.push([2.4, 0.04, 0.3, x, alto - 0.05, z]);
    }
    if(focos.length) grupo.add(fusionar(focos, new T.MeshBasicMaterial({color: col('blanco')})));
    return {grupo: grupo, hojas: [hojaI, hojaD], anchoHoja: ancho};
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

  global.Mundo3d = {colgados: colgados, COLGAR: COLGAR, entrada: entrada, isla: isla, bienvenida: bienvenida, cajero: cajero, sobreBlanco: sobreBlanco, fila: fila, ambiente: ambiente, musica: musica, sonando: sonando, cobrar: cobrar, vigilaCaja: vigilaCaja, pasillosHtml: pasillosHtml, delfi: delfi, paredes: paredes, oferta: oferta, pantallas: pantallas, delfiVida: delfiVida, caja3d: caja3d, llenarCarro: llenarCarro, informes3d: informes3d, OFRECE: OFRECE};
})(window);
