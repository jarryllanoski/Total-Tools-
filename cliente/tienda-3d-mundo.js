(function(global){
  'use strict';

  var COLGAR = ['manuales', 'accesorios', 'medicion', 'seguridad'], NOM_COLGAR = {manuales: 'MANUALES', accesorios: 'ACCESORIOS', medicion: 'MEDICIÓN', seguridad: 'SEGURIDAD'};
  var ZONA_COL = {taller: 'ficha-amarillo', electricidad: 'ficha-azul', soldadura: 'ficha-rojo', jardin: 'ficha-verde'}, ZONA_NOM = {taller: 'TALLER', electricidad: 'ELECTRICIDAD', soldadura: 'SOLDADURA', jardin: 'JARDÍN'};
  function tableroTex(h, ancho, alto){
    var T = h.T, token = h.token;
    var cv = global.document.createElement('canvas'); cv.width = 256; cv.height = 256;
    var cx = cv.getContext('2d');
    cx.fillStyle = token('g2'); cx.fillRect(0, 0, 256, 256);
    cx.fillStyle = token('g6');
    for(var y = 8; y < 256; y += 16) for(var x = 8; x < 256; x += 16){ cx.beginPath(); cx.arc(x, y, 2.2, 0, Math.PI * 2); cx.fill(); }
    cx.globalAlpha = 0.5; cx.fillStyle = token('g8');
    cx.fillRect(28, 40, 10, 80); cx.fillRect(14, 30, 38, 16);
    cx.fillRect(92, 36, 8, 70); cx.beginPath(); cx.arc(96, 36, 14, 0, Math.PI * 2); cx.arc(96, 112, 11, 0, Math.PI * 2); cx.fill();
    cx.fillRect(170, 60, 8, 56); cx.fillRect(166, 26, 16, 36);
    cx.fillRect(40, 160, 70, 10); cx.fillRect(40, 150, 14, 30);
    cx.beginPath(); cx.moveTo(150, 150); cx.lineTo(210, 150); cx.lineTo(220, 200); cx.lineTo(140, 200); cx.closePath(); cx.fill();
    cx.globalAlpha = 1;
    var tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(ancho / 1.6, alto / 1.6);
    return tx;
  }
  function colgados(m, productos, h){
    var T = h.T, token = h.token, mat = h.mat, fusionar = h.fusionar, tarjetaMat = h.tarjetaMat;
    var grupo = new T.Group(), cartas = [], ganchos = [];
    var lista = (productos || []).filter(function(p){ return p.t && COLGAR.indexOf(p.k) >= 0; });
    lista.sort(function(a, b){ return COLGAR.indexOf(a.k) - COLGAR.indexOf(b.k) || (b.de || 0) - (a.de || 0); });
    var nuevos = (productos || []).filter(function(p){ return p.t && p.de; });
    var fuente = [lista, lista, nuevos.length >= 6 ? nuevos : lista], usados = {};
    var blanco = tarjetaMat();
    var geo = new T.PlaneGeometry(0.46, 0.46);
    var hasta = (m.pasillo || m.W - 1.5) + 2;
    var paneles = [
      {x0: 1.5, x1: m.muro - 1.5, x: 0.02, rot: Math.PI / 2, n: 0, eje: 'z'},
      {x0: 1.5, x1: hasta, z: m.muro - 0.02, rot: Math.PI, n: 0, eje: 'x'},
      {x0: 1.5, x1: hasta, z: 0.02, rot: 0, n: 0, eje: 'x'}
    ];
    var k = 0;
    paneles.forEach(function(pn, ip){
      var src = fuente[ip], ks = 0;
      var largo = pn.x1 - pn.x0;
      if(largo < 2) return;
      var tablero = new T.Mesh(new T.PlaneGeometry(largo, 3.9), new T.MeshLambertMaterial({map: tableroTex(h, largo, 3.9)}));
      if(ip === 2 && src === nuevos){ var tit = h.etiqueta('NOVEDADES Y MÁS VENDIDOS', {fondo: h.token('t9'), fuente: 26, alto: 48, escala: 0.0055}); tit.position.set(pn.x1 - 3, 3.85, pn.z + 0.2); tit.rotation.y = pn.rot; grupo.add(tit); }
      var centro = pn.x0 + largo / 2;
      if(pn.eje === 'x') tablero.position.set(centro, 2.0, pn.z); else tablero.position.set(pn.x, 2.0, centro);
      tablero.rotation.y = pn.rot;
      grupo.add(tablero);
      var porFila = Math.floor(largo / 0.7);
      var ultima = '', desde = -9, kp = 0, lim = [60, 50, 50][ip];
      for(var i = 0; i < porFila && k < 160; i++){
        [3.4, 2.8, 2.2, 1.6, 1.0].forEach(function(y){
          while(ks < src.length && usados[src[ks].c]) ks++;
          var p = src[ks]; if(!p || k >= 160 || kp >= lim) return;
          ks++; usados[p.c] = 1; k++; kp++;
          var a = ip === 2 ? pn.x1 - 0.35 - i * (largo - 0.7) / Math.max(1, porFila - 1) : pn.x0 + 0.35 + i * (largo - 0.7) / Math.max(1, porFila - 1);
          var c = new T.Mesh(geo, blanco);
          var sep = 0.05;
          if(pn.eje === 'x'){ var sz = pn.rot ? -1 : 1; c.position.set(a, y - 0.05, pn.z + sep * sz); ganchos.push([0.02, 0.02, 0.1, a, y + 0.22, pn.z + 0.05 * sz]); }
          else { c.position.set(pn.x + (pn.rot > 0 ? sep : -sep), y - 0.05, a); ganchos.push([0.1, 0.02, 0.02, pn.x + (pn.rot > 0 ? 0.05 : -0.05), y + 0.22, a]); }
          c.rotation.y = pn.rot;
          c.userData = {p: p, colgado: true, cargada: false};
          grupo.add(c); cartas.push(c);
          if(ip < 2 && p.k !== ultima && i - desde >= 3 && NOM_COLGAR[p.k]){ ultima = p.k; desde = i; var e = h.etiqueta(NOM_COLGAR[p.k], {fondo: h.token('t9'), fuente: 24, alto: 44, escala: 0.0055}); if(pn.eje === 'x') e.position.set(a + 0.4, 3.85, pn.z + (pn.rot ? -0.2 : 0.2)); else e.position.set(pn.x + (pn.rot > 0 ? 0.2 : -0.2), 3.85, a + 0.4); grupo.add(e); }
        });
      }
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
    var T = h.T, grupo = new T.Group(), cartas = [], cx = m.x + 0.5, cz = m.y + 0.5;
    var ped = new T.Mesh(new T.CylinderGeometry(0.5, 0.56, 0.42, 28), h.mat('t8')); ped.position.set(0, 0.21, 0); grupo.add(ped);
    var tapa = new T.Mesh(new T.CylinderGeometry(0.52, 0.52, 0.03, 28), new T.MeshBasicMaterial({color: h.col('t3')})); tapa.position.set(0, 0.43, 0); grupo.add(tapa);
    var anillo = new T.Mesh(new T.RingGeometry(0.75, 0.86, 40), new T.MeshBasicMaterial({color: h.col('t3')})); anillo.rotation.x = -Math.PI / 2; anillo.position.y = 0.012; grupo.add(anillo);
    var cartel = h.etiqueta('DESTACADOS', {fondo: h.token('t9'), fuente: 28, alto: 52, escala: 0.005}); cartel.position.set(0, 2.55, 0); grupo.add(cartel);
    var orbita = new T.Group(); orbita.position.y = 1.55; grupo.add(orbita);
    var geo = new T.PlaneGeometry(0.62, 0.62), blanco = h.tarjetaMat(), n = Math.max(1, (m.prods || []).length);
    (m.prods || []).forEach(function(p, i){
      var c = new T.Mesh(geo, blanco), a = i / n * Math.PI * 2;
      c.position.set(Math.cos(a) * 0.95, Math.sin(i * 1.7) * 0.12, Math.sin(a) * 0.95);
      c.userData = {p: p, mostrador: true, cargada: false, a: a};
      orbita.add(c); cartas.push(c);
    });
    grupo.position.set(cx, 0, cz);
    grupo.userData = {cartas: cartas, mats: [], orbita: orbita, anillo: anillo};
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





  function ambiente(mp, h){
    var T = h.T, g = new T.Group(), esp = mp.esp || 2 + mp.LARGO + 1, pa = (mp.pasillo || mp.W - 4) + 2, fin = mp.muro - 1;
    _ofertas = {};
    if(mp.mx){
      var X = mp.mx, pz = mp.puerta.y, pa2 = mp.puerta.ancho, luzM = new T.MeshBasicMaterial({color: h.col('t3')});
      g.add(h.fusionar([[0.08, 2.9, 0.08, X - 0.35, 1.45, pz - 0.15], [0.08, 2.9, 0.08, X - 0.35, 1.45, pz + pa2 + 0.15], [0.08, 0.08, pa2 + 0.38, X - 0.35, 2.9, pz + pa2 / 2]], luzM));
      var nom = h.etiqueta(String(mp.nombre || 'BIENVENIDO').toUpperCase(), {fondo: h.token('t9'), fuente: 30, alto: 54, escala: 0.0058}); nom.position.set(X - 0.4, 3.35, pz + pa2 / 2); g.add(nom);
      var an = new T.Mesh(new T.RingGeometry(1.1, 1.3, 48), new T.MeshBasicMaterial({color: h.col('t3')})); an.rotation.x = -Math.PI / 2; an.position.set(mp.dentro.x + 0.5, 0.013, mp.dentro.y + 0.5); g.add(an);
      _entrada = {anillo: an, x: mp.dentro.x + 0.5, z: mp.dentro.y + 0.5, desde: mp.pasillo + 4, mx: X};
    }
    g.add(h.fusionar([[1.6, 0.01, fin - 2, esp + 0.5, 0.012, 1 + (fin - 2) / 2], [2.4, 0.01, fin - 1, pa, 0.012, 0.5 + (fin - 1) / 2], [1, 0.01, fin - 1, 0.9, 0.012, 0.5 + (fin - 1) / 2]], h.mat('t2')));
    var filas = {};
    mp.gondolas.forEach(function(gd){ if(!filas[gd.y] || gd.x > filas[gd.y].x) filas[gd.y] = gd; });
    Object.keys(filas).map(Number).sort(function(a, b){ return a - b; }).forEach(function(y, n){
      var gd = filas[y], e = h.etiqueta((n + 1) + ' · ' + String(gd.n).toUpperCase(), {fondo: h.token('t9'), fuente: 32, alto: 58, escala: 0.0062});
      e.position.set(gd.x + gd.largo + 0.6, 3.2, gd.y + 0.5); g.add(e);
    });
    var porZona = {}, zonaVista = {};
    mp.gondolas.forEach(function(gd){
      var z = gd.zona || 'taller';
      (porZona[z] = porZona[z] || []).push([gd.largo + 0.5, 0.01, 1.9, gd.x + gd.largo / 2, 0.009, gd.y + 0.5]);
      var clave = z + (gd.x < mp.W / 2 ? 'i' : 'd');
      if(zonaVista[clave]) return; zonaVista[clave] = 1;
      var e = h.etiqueta('ZONA ' + ZONA_NOM[z], {fondo: h.token('g12'), fuente: 30, alto: 54, escala: 0.0062});
      e.position.set(gd.x < mp.W / 2 ? gd.x - 1 : gd.x + gd.largo + 1, 3.5, gd.y + 0.5); g.add(e);
    });
    Object.keys(porZona).forEach(function(z){ g.add(h.fusionar(porZona[z], new T.MeshBasicMaterial({color: h.col(ZONA_COL[z]), transparent: true, opacity: 0.2, depthWrite: false}))); });
    var cv = global.document.createElement('canvas'); cv.width = cv.height = 64;
    var cx = cv.getContext('2d'); cx.fillStyle = h.token('t9'); cx.beginPath(); cx.moveTo(32, 6); cx.lineTo(58, 34); cx.lineTo(42, 34); cx.lineTo(42, 58); cx.lineTo(22, 58); cx.lineTo(22, 34); cx.lineTo(6, 34); cx.closePath(); cx.fill();
    var fm = new T.MeshBasicMaterial({map: new T.CanvasTexture(cv), transparent: true, depthWrite: false}), fg = new T.PlaneGeometry(0.7, 0.7);
    (mp.cajas || [mp.caja]).forEach(function(c){
      var fr = c.frente || {x: c.x + 1, y: c.y - 1}, ax = pa, az = fr.y + 0.5, bx = fr.x - 4.5, bz = fr.y + 0.5, ux = bx - ax, uz = bz - az, l = Math.sqrt(ux * ux + uz * uz) || 1;
      for(var t = 0.15; t < 0.95; t += 0.2){ var f = new T.Mesh(fg, fm); f.rotation.set(-Math.PI / 2, 0, Math.atan2(-ux / l, -uz / l)); f.position.set(ax + ux * t, 0.015, az + uz * t); g.add(f); }
    });
    var c0 = mp.caja, f0 = c0.frente || {x: c0.x + 1, y: c0.y - 1}, sc = h.etiqueta('CAJA  ›', {fondo: h.token('t9'), fuente: 34, alto: 62, escala: 0.0058}); sc.position.set(pa, 3.3, f0.y + 1); g.add(sc);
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
  var OFRECE = '¿Te llevo a algún pasillo?';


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
    var T = h.T, g = new T.Group();
    var base = new T.Mesh(new T.CylinderGeometry(0.42, 0.5, 0.08, 32), new T.MeshBasicMaterial({color: h.col('t9')})); base.position.set(0.6, 0.04, -0.35); g.add(base);
    var halo = new T.Mesh(new T.RingGeometry(0.52, 0.6, 40), new T.MeshBasicMaterial({color: h.col('t3')})); halo.rotation.x = -Math.PI / 2; halo.position.set(0.6, 0.02, -0.35); g.add(halo);
    var haz = new T.Mesh(new T.TorusGeometry(0.36, 0.025, 6, 32), new T.MeshBasicMaterial({color: h.col('t3')})); haz.rotation.x = Math.PI / 2; haz.position.set(0.6, 0.3, -0.35); g.add(haz);
    var cartel = h.etiqueta('DELFI · TE AYUDO', {fondo: h.token('t9'), fuente: 24, alto: 44, escala: 0.0045}); cartel.position.set(0.6, 2.25, -0.35); g.add(cartel);
    base.userData = {informes: true}; haz.userData = {informes: true};
    g.position.set(i.x, 0, i.y);
    g.userData = {halo: halo, haz: haz};
    return {grupo: g, tocables: [base, haz]};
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
    var esp = (mp.pasillo || mp.W - 4) + 2, fin = mp.muro - 1;
    var sitios = [{x: esp, z: 1 + (fin - 1) * 0.25, r: -Math.PI / 2, dos: true}, {x: esp, z: 1 + (fin - 1) * 0.75, r: -Math.PI / 2, dos: true}];
    var marco = [], varas = [];
    var pantallas = sitios.map(function(s, i){
      var y = s.y || 2.65;
      var ej = Math.abs(Math.sin(s.r)) > 0.5; marco.push(ej ? [0.1, 1.25, 1.4, s.x, y, s.z] : [1.4, 1.25, 0.1, s.x, y, s.z]); varas.push([0.04, 4.2 - y - 0.6, 0.04, s.x - (ej ? 0 : 0.4), (4.2 + y + 0.6) / 2, s.z - (ej ? 0.4 : 0)], [0.04, 4.2 - y - 0.6, 0.04, s.x + (ej ? 0 : 0.4), (4.2 + y + 0.6) / 2, s.z + (ej ? 0.4 : 0)]);
      var mt = new T.MeshBasicMaterial({color: h.col('blanco')}), m = new T.Mesh(new T.PlaneGeometry(1.1, 1.1), mt);
      m.position.set(s.x + Math.sin(s.r) * 0.06, y, s.z + Math.cos(s.r) * 0.06); m.rotation.y = s.r; g.add(m);
      if(s.dos){ var m2 = new T.Mesh(m.geometry, mt); m2.position.set(s.x - Math.sin(s.r) * 0.06, y, s.z - Math.cos(s.r) * 0.06); m2.rotation.y = s.r + Math.PI; g.add(m2); }
      return {m: m, k: i};
    });
    g.add(h.fusionar(marco, h.mat('g11'))); g.add(h.fusionar(varas, h.mat('g9')));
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





  var _entrada = null;
  var _mq = null;
  function quieto(){ if(_mq === null) _mq = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : false; return !!(_mq && _mq.matches); }
  function huellas(_r, dt){
    var e = _entrada, yo = _r.yo; if(!e) return false;
    var dentro = yo.x > e.desde && yo.x < e.mx, activo = false;
    if(e.anillo){ var da = Math.abs(yo.x - e.x) + Math.abs(yo.y - e.z); e.anillo.scale.setScalar(quieto() ? 1 : 1 + 0.06 * Math.sin(Date.now() / 450)); if(da < 10) activo = true; }
    if(!e.pasos){
      var T = _r.h.T; e.pasos = new T.InstancedMesh(new T.CircleGeometry(0.09, 12), new T.MeshBasicMaterial({color: _r.h.col('t5')}), 12);
      e.pasos.rotation.x = -Math.PI / 2; e.pasos.position.y = 0.014; e.vida = []; e.pos = [];
      for(var i = 0; i < 12; i++){ e.vida.push(0); e.pos.push({x: 0, z: 0, r: 0}); }
      e.m4 = new T.Matrix4(); e.q = new T.Quaternion(); e.v = new T.Vector3(); e.s = new T.Vector3(); e.eje = new T.Vector3(0, 0, 1);
      e.k = 0; e.ult = {x: yo.x, z: yo.y}; _r.escena.add(e.pasos); e.sucio = true;
    }
    if(dentro && _r.andando && !quieto()){
      var dx = yo.x - e.ult.x, dz = yo.y - e.ult.z;
      if(dx * dx + dz * dz > 0.36){
        var n = e.k % 12, lado = (e.k % 2 ? 1 : -1) * 0.1, rot = yo.rot;
        e.pos[n] = {x: yo.x + Math.cos(rot) * lado, z: yo.y - Math.sin(rot) * lado, r: rot}; e.vida[n] = 1;
        e.k++; e.ult = {x: yo.x, z: yo.y};
      }
    }
    var algo = false;
    for(var q = 0; q < 12; q++){
      if(e.vida[q] <= 0 && !e.sucio) continue;
      e.vida[q] = Math.max(0, e.vida[q] - dt / 1.6); var k2 = e.vida[q], p = e.pos[q];
      e.q.setFromAxisAngle(e.eje, -p.r); e.v.set(p.x, -p.z, 0); e.s.set(k2, k2 * 1.7, 1);
      e.pasos.setMatrixAt(q, e.m4.compose(e.v, e.q, e.s)); algo = true;
    }
    e.sucio = false;
    if(algo){ e.pasos.instanceMatrix.needsUpdate = true; activo = true; }
    return activo;
  }
  function orbitaVida(_r, t, dt){
    var most = _r.mostrador, o = most && most.userData.orbita; if(!o) return false;
    var yo = _r.yo, d = Math.abs(yo.x - most.position.x) + Math.abs(yo.y - most.position.z); if(d > 18) return false;
    var cerca = d < 3.5, cam = _r.camara.position;
    if(!quieto()) o.rotation.y += dt * (cerca ? 0.06 : 0.35);
    var mejor = null, md = 1e9;
    o.children.forEach(function(c){
      c.getWorldPosition(_vo); c.rotation.y = Math.atan2(cam.x - _vo.x, cam.z - _vo.z) - o.rotation.y;
      var dd = (cam.x - _vo.x) * (cam.x - _vo.x) + (cam.z - _vo.z) * (cam.z - _vo.z); if(dd < md){ md = dd; mejor = c; }
    });
    o.children.forEach(function(c){ var s = cerca && c === mejor ? 1.25 : 1; c.scale.setScalar(c.scale.x + (s - c.scale.x) * Math.min(1, dt * 6)); });
    if(most.userData.anillo && !quieto()) most.userData.anillo.scale.setScalar(1 + 0.05 * Math.sin(t * 2));
    return true;
  }
  var _vo = null;
  function caminoLuz(_r, t){
    var c = _r.luzCamino, r = _r.ruta;
    if(c && (!r.length || c.ruta !== r)){ c.flechas.forEach(function(f){ _r.escena.remove(f); }); _r.luzCamino = c = null; }
    if(!c && r.length >= 4){
      var T = _r.h.T, cv = global.document.createElement('canvas'); cv.width = cv.height = 64;
      var cx = cv.getContext('2d'); cx.fillStyle = _r.h.token('t9'); cx.beginPath(); cx.moveTo(32, 8); cx.lineTo(56, 40); cx.lineTo(40, 40); cx.lineTo(40, 56); cx.lineTo(24, 56); cx.lineTo(24, 40); cx.lineTo(8, 40); cx.closePath(); cx.fill();
      var tx = new T.CanvasTexture(cv), mats = [0, 1, 2].map(function(){ return new T.MeshBasicMaterial({map: tx, transparent: true, depthWrite: false}); }), geo = new T.PlaneGeometry(0.62, 0.62), fl = [];
      for(var i = 1; i < r.length; i += 2){
        var a = r[i - 1], b = r[i], f = new T.Mesh(geo, mats[fl.length % 3]);
        f.rotation.set(-Math.PI / 2, 0, Math.atan2(-(b.x - a.x), -(b.y - a.y))); f.position.set(b.x, 0.016, b.y); f.userData.i = i; _r.escena.add(f); fl.push(f);
      }
      c = _r.luzCamino = {ruta: r, flechas: fl, mats: mats, total: r.length};
    }
    if(!c) return false;
    var hechos = c.total - r.length;
    c.flechas.forEach(function(f){ f.visible = f.userData.i >= hechos; });
    c.mats.forEach(function(m, k){ m.opacity = quieto() ? 0.8 : 0.3 + 0.7 * Math.max(0, Math.sin(t * 6 - k * 2.1)); });
    return true;
  }
  function vida(_r, t, dt){
    if(!_vo) _vo = new _r.h.T.Vector3();
    var activo = !!(global.Mundo3d.vidaCaja && global.Mundo3d.vidaCaja(_r, t, dt)), yo = _r.yo;
    if(huellas(_r, dt)) activo = true;
    if(orbitaVida(_r, t, dt)) activo = true;
    if(caminoLuz(_r, t)) activo = true;
    var inf = _r.infG; if(inf && inf.userData.halo && !quieto()){ inf.userData.halo.scale.setScalar(1 + 0.08 * Math.sin(t * 2.4)); inf.userData.haz.position.y = 0.3 + 0.9 * ((t * 0.35) % 1); if(Math.abs(yo.x - inf.position.x) + Math.abs(yo.y - inf.position.z) < 10) activo = true; }
    var kg = _r.kioskoG;
    if(kg){
      var cam = _r.camara.position, kx = kg.position.x, kz = kg.position.z, dk = Math.abs(yo.x - kx) + Math.abs(yo.y - kz);
      if(dk < 16){
        var meta = Math.atan2(cam.x - kx, cam.z - kz), df = Math.atan2(Math.sin(meta - kg.rotation.y), Math.cos(meta - kg.rotation.y));
        kg.rotation.y += df * Math.min(1, dt * 3);
        if(kg.userData.disco) kg.userData.disco.rotation.z += dt * 0.4;
        (kg.userData.luces || []).forEach(function(m, i){ m.visible = ((Math.floor(t * 3) + i) % 2) === 0; });
        activo = true;
      }
    }
    return activo;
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
    var alto = 4.2, mp = mat('g6'), mf = mat('g7'), X = m.mx, Z = m.muro;
    var fondo = caja(0.2, alto, Z, mp); fondo.position.set(-0.1, alto / 2, Z / 2); grupo.add(fondo);
    var izq = caja(X, alto, 0.2, mf); izq.position.set(X / 2, alto / 2, -0.1); grupo.add(izq);
    var der = caja(X, alto, 0.2, mf); der.position.set(X / 2, alto / 2, Z + 0.1); grupo.add(der);
    var fachada = mat('g3');
    var pz = m.puerta.y, dz = pz + m.puerta.ancho;
    var frente = [[pz, alto, pz / 2, alto / 2], [Z - dz, alto, dz + (Z - dz) / 2, alto / 2], [m.puerta.ancho, alto - 2.6, pz + m.puerta.ancho / 2, 2.6 + (alto - 2.6) / 2]];
    grupo.add(fusionar(frente.map(function(f){ return [0.12, f[1], f[0], X + 0.24, f[3], f[2]]; }), fachada));
    grupo.add(fusionar(frente.map(function(f){ return [0.18, f[1], f[0], X + 0.09, f[3], f[2]]; }), mp));
    var franja = caja(0.34, 0.5, Z + 0.4, mat('t9')); franja.position.set(X + 0.15, alto - 0.25, Z / 2); grupo.add(franja);
    var cartel = texto(String(nombre || 'TOTAL TOOLS').toUpperCase(), {fondo: token('t9'), color: token('blanco'), fuente: 72, alto: 120, pad: 80, radio: 4});
    var letrero = new T.Mesh(new T.PlaneGeometry(cartel.ancho / 120 * 1.1, 1.1), new T.MeshBasicMaterial({map: cartel.tex}));
    letrero.position.set(X + 0.31, alto + 0.75, Z / 2); letrero.rotation.y = Math.PI / 2; grupo.add(letrero);
    var luz = caja(0.1, 0.06, cartel.ancho / 120 * 1.1 + 0.3, new T.MeshBasicMaterial({color: col('t11')})); luz.position.set(X + 0.35, alto + 0.17, Z / 2); grupo.add(luz);
    var vitrinaM = new T.MeshLambertMaterial({color: col('t11'), transparent: true, opacity: 0.22});
    [[1, pz - 2], [dz + 1, Z - dz - 2]].forEach(function(v){
      if(v[1] < 1) return;
      var vit = new T.Mesh(new T.PlaneGeometry(v[1], 1.9), vitrinaM); vit.position.set(X + 0.31, 1.35, v[0] + v[1] / 2); vit.rotation.y = Math.PI / 2; grupo.add(vit);
    });
    var marco = mat('g9');
    var mi = caja(0.1, 2.6, 0.08, marco); mi.position.set(X + 0.3, 1.3, pz); grupo.add(mi);
    var md = caja(0.1, 2.6, 0.08, marco); md.position.set(X + 0.3, 1.3, dz); grupo.add(md);
    var vidrio = new T.MeshLambertMaterial({color: col('t12'), transparent: true, opacity: 0.32});
    var hojaI = new T.Group(), hojaD = new T.Group();
    var ancho = m.puerta.ancho / 2;
    [hojaI, hojaD].forEach(function(hj, i){
      var v = new T.Mesh(new T.PlaneGeometry(ancho - 0.06, 2.5), vidrio); v.position.set(0, 1.25, 0); v.rotation.y = Math.PI / 2; hj.add(v);
      var mk = caja(0.06, 0.06, ancho, marco); mk.position.set(0, 2.5, 0); hj.add(mk);
      var mk2 = caja(0.06, 0.06, ancho, marco); mk2.position.set(0, 0.03, 0); hj.add(mk2);
      var tir = caja(0.04, 0.6, 0.03, marco); tir.position.set(0.04, 1.1, i ? -ancho / 2 + 0.1 : ancho / 2 - 0.1); hj.add(tir);
    });
    hojaI.position.set(X + 0.2, 0, pz + ancho / 2);
    hojaD.position.set(X + 0.2, 0, pz + ancho * 1.5);
    grupo.add(hojaI, hojaD);
    var focos = [];
    for(var z = 2; z < m.muro - 1; z += 3){
      for(var x = 3; x < m.mx - 2; x += 6) focos.push([2.4, 0.04, 0.3, x, alto - 0.05, z]);
    }
    if(focos.length) grupo.add(fusionar(focos, new T.MeshBasicMaterial({color: col('blanco')})));
    return {grupo: grupo, hojas: [hojaI, hojaD], anchoHoja: ancho};
  }
  function flotante(_r){
    var T = _r.h.T, cam = _r.camara, pan = global.document.querySelector('.t3-vista'), lien = _r.lienzo.getBoundingClientRect();
    var der = Math.min(pan ? pan.getBoundingClientRect().left - lien.left - 24 : lien.width * 0.7, lien.width * 0.5 - 70), izq = 24, alto = lien.height;
    if(der - izq < 160) return null;
    var nx = ((izq + der) / 2) / lien.width * 2 - 1, ny = 0.06, D = 1.6;
    var p = new T.Vector3(nx, ny, 0.5).unproject(cam).sub(cam.position).normalize().multiplyScalar(D).add(cam.position);
    var visH = 2 * D * Math.tan(cam.fov * Math.PI / 360), anchoMundo = visH * (der - izq) / alto;
    return {pos: p, esc: Math.min(visH * 0.4, anchoMundo * 0.8)};
  }



  function tiraPC(fila, quieto){
    var c = fila.parentNode, fl = c.querySelectorAll('.t3-desp');
    var ver = function(){ var max = fila.scrollWidth - fila.clientWidth - 16, ini = fila.scrollLeft <= 16, fin = fila.scrollLeft >= max; if(fl[0]) fl[0].hidden = ini; if(fl[1]) fl[1].hidden = fin; c.classList.toggle('t3-ini', ini); c.classList.toggle('t3-fin', fin); };
    fila.addEventListener('scroll', ver, {passive: true}); ver();
    fila.addEventListener('wheel', function(e){ if(Math.abs(e.deltaY) <= Math.abs(e.deltaX) || fila.scrollWidth <= fila.clientWidth) return; e.preventDefault(); fila.scrollLeft += e.deltaY; }, {passive: false});
    var arr = null;
    fila.addEventListener('dragstart', function(e){ e.preventDefault(); });
    fila.addEventListener('pointerdown', function(e){ if(e.pointerType !== 'mouse' || e.button !== 0) return; arr = {x: e.clientX, s: fila.scrollLeft, mov: false, id: e.pointerId}; });
    fila.addEventListener('pointermove', function(e){ if(!arr) return; var dx = e.clientX - arr.x; if(Math.abs(dx) > 6 && !arr.mov){ arr.mov = true; fila.classList.add('t3-arrastra'); try{ fila.setPointerCapture(arr.id); }catch(er){} } if(arr.mov) fila.scrollLeft = arr.s - dx; });
    var fin = function(){ if(arr && arr.mov) fila.dataset.arr = '1'; arr = null; fila.classList.remove('t3-arrastra'); };
    fila.addEventListener('pointerup', fin); fila.addEventListener('pointercancel', fin);
    fila.addEventListener('click', function(e){ if(fila.dataset.arr){ delete fila.dataset.arr; e.preventDefault(); e.stopPropagation(); } }, true);
    return quieto;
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

  global.Mundo3d = {colgados: colgados, COLGAR: COLGAR, entrada: entrada, isla: isla, bienvenida: bienvenida, sobreBlanco: sobreBlanco, ambiente: ambiente, musica: musica, sonando: sonando, pasillosHtml: pasillosHtml, delfi: delfi, paredes: paredes, tiraPC: tiraPC, vida: vida, flotante: flotante, oferta: oferta, pantallas: pantallas, delfiVida: delfiVida, llenarCarro: llenarCarro, informes3d: informes3d, OFRECE: OFRECE};
})(window);
