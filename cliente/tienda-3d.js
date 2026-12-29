(function(global){
  'use strict';

  var THREE_URL = 'vendor/three.min.js?v=1';
  var GLTF_URL = 'vendor/GLTFLoader.js?v=1';
  var SALA_URL = 'cliente/tienda-sala.js?v=2';
  var DELFI_GLB = 'marca/delfi.glb';
  var VEL = 2.6, VEL_RAPIDO = 5.2, RADIO = 0.28, CERCA_TEX = 11;

  var T = null, _r = null;
  function $(id){ return global.document.getElementById(id); }
  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function escU(u){ var s = String(u || ''); return /^https:\/\/firebasestorage\.googleapis\.com\//.test(s) ? s : ''; }
  function _ls(k, v){ try{ if(v === undefined) return global.localStorage.getItem(k); global.localStorage.setItem(k, v); }catch(e){} return null; }
  function _reducido(){ try{ return global.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } }
  function _tactil(){ try{ return global.matchMedia('(pointer: coarse)').matches; }catch(e){ return false; } }
  function P(){ return global.Plano; }

  var _col = {};
  function token(nombre){
    if(_col[nombre]) return _col[nombre];
    var v = '';
    try{ v = global.getComputedStyle(global.document.documentElement).getPropertyValue('--' + nombre).trim(); }catch(e){}
    _col[nombre] = v || 'gray';
    return _col[nombre];
  }
  function col(nombre){ return new T.Color(token(nombre)); }

  function cargarScript(src){
    return new Promise(function(ok, mal){
      var s = global.document.createElement('script');
      s.src = src; s.async = true;
      s.onload = ok; s.onerror = function(){ mal(new Error(src)); };
      global.document.head.appendChild(s);
    });
  }

  function soportaWebGL(){
    try{ var c = global.document.createElement('canvas'); return !!(global.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl'))); }catch(e){ return false; }
  }

  function mundo(x, y){ return {x: x + 0.5, z: y + 0.5}; }

  function texto(txt, opc){
    var o = opc || {};
    var cv = global.document.createElement('canvas');
    var alto = o.alto || 64, fuente = o.fuente || 34;
    var cx = cv.getContext('2d');
    cx.font = (o.peso || 800) + ' ' + fuente + 'px system-ui,sans-serif';
    var ancho = Math.min(1024, Math.ceil(cx.measureText(txt).width + (o.pad || 28)));
    cv.width = ancho; cv.height = alto;
    cx = cv.getContext('2d');
    if(o.fondo){ cx.fillStyle = o.fondo; if(cx.roundRect){ cx.beginPath(); cx.roundRect(0, 0, ancho, alto, o.radio || 10); cx.fill(); } else cx.fillRect(0, 0, ancho, alto); }
    cx.font = (o.peso || 800) + ' ' + fuente + 'px system-ui,sans-serif';
    cx.fillStyle = o.color || token('blanco');
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(txt, ancho / 2, alto / 2 + 2);
    var tx = new T.CanvasTexture(cv);
    tx.anisotropy = 4;
    return {tex: tx, ancho: ancho, alto: alto};
  }

  function etiqueta(txt, opc){
    var t = texto(txt, opc);
    var m = new T.SpriteMaterial({map: t.tex, depthTest: (opc && opc.siempre) ? false : true, transparent: true});
    var s = new T.Sprite(m);
    var esc2 = (opc && opc.escala) || 0.0055;
    s.scale.set(t.ancho * esc2, t.alto * esc2, 1);
    if(opc && opc.siempre) s.renderOrder = 10;
    return s;
  }

  function mat(nombre, extra){ return new T.MeshLambertMaterial(Object.assign({color: col(nombre)}, extra || {})); }
  function caja(w, h, d, material){ return new T.Mesh(new T.BoxGeometry(w, h, d), material); }

  function sombraTex(){
    var cv = global.document.createElement('canvas'); cv.width = cv.height = 64;
    var cx = cv.getContext('2d');
    var g = cx.createRadialGradient(32, 32, 2, 32, 32, 32);
    g.addColorStop(0, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, 64, 64);
    return new T.CanvasTexture(cv);
  }
  var _sombra = null;
  function sombra(r){
    _sombra = _sombra || new T.MeshBasicMaterial({map: sombraTex(), transparent: true, depthWrite: false});
    var m = new T.Mesh(new T.PlaneGeometry(r * 2, r * 2), _sombra);
    m.rotation.x = -Math.PI / 2; m.position.y = 0.01;
    return m;
  }

  function personaje(look){
    var g = new T.Group();
    var ropa = {chaleco: 'arte-chaleco', azul: 'arte-azul', madera: 'arte-madera', teal: 't9', verde: 'arte-verde', gris: 'arte-gris'}[look.ropa] || 't9';
    var piel = mat('arte-' + look.piel), tela = mat(ropa), pant = mat('g11');
    var pierna = new T.CylinderGeometry(0.07, 0.065, 0.42, 8);
    var pi = new T.Mesh(pierna, pant), pd = new T.Mesh(pierna, pant);
    pi.position.set(-0.08, 0.21, 0); pd.position.set(0.08, 0.21, 0);
    var cuerpo = new T.Mesh(new T.CylinderGeometry(0.17, 0.19, 0.5, 12), tela);
    cuerpo.position.y = 0.66;
    if(look.ropa === 'chaleco'){ var banda = new T.Mesh(new T.CylinderGeometry(0.195, 0.195, 0.05, 12), mat('arte-casco')); banda.position.y = 0.62; g.add(banda); }
    var brazo = new T.CylinderGeometry(0.05, 0.045, 0.42, 8);
    var bi = new T.Mesh(brazo, tela), bd = new T.Mesh(brazo, tela);
    bi.position.set(-0.23, 0.68, 0); bd.position.set(0.23, 0.68, 0);
    var cabeza = new T.Mesh(new T.SphereGeometry(0.15, 16, 12), piel);
    cabeza.position.y = 1.06;
    var ojoM = mat('g12');
    var oi = new T.Mesh(new T.SphereGeometry(0.018, 6, 6), ojoM), od = oi.clone();
    oi.position.set(-0.05, 1.08, 0.135); od.position.set(0.05, 1.08, 0.135);
    g.add(pi, pd, cuerpo, bi, bd, cabeza, oi, od);
    if(look.pelo){ var pelo = new T.Mesh(new T.SphereGeometry(0.155, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('arte-pelo')); pelo.position.set(0, 1.07, -0.03); pelo.rotation.x = -0.4; g.add(pelo); }
    var gorro = look.gorro, h;
    if(gorro === 'casco' || gorro === 'cascoBlanco'){
      h = new T.Mesh(new T.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(gorro === 'casco' ? 'arte-casco' : 'blanco'));
      h.position.y = 1.1; var ala = new T.Mesh(new T.CylinderGeometry(0.21, 0.21, 0.02, 16), h.material); ala.position.y = 1.1; g.add(ala);
    } else if(gorro === 'gorra'){
      h = new T.Mesh(new T.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('arte-azul')); h.position.y = 1.11;
      var vis = caja(0.18, 0.02, 0.14, h.material); vis.position.set(0, 1.12, 0.17); g.add(vis);
    } else if(gorro === 'panuelo'){
      h = new T.Mesh(new T.SphereGeometry(0.158, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('arte-rojo')); h.position.y = 1.1;
    } else if(gorro === 'sombrero'){
      h = new T.Mesh(new T.CylinderGeometry(0.13, 0.15, 0.14, 14), mat('arte-verde')); h.position.y = 1.24;
      var al2 = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 0.02, 18), h.material); al2.position.y = 1.18; g.add(al2);
    } else if(gorro === 'careta'){
      h = caja(0.26, 0.3, 0.06, mat('g8')); h.position.set(0, 1.08, 0.15);
      var vid = caja(0.14, 0.05, 0.01, mat('g12')); vid.position.set(0, 1.1, 0.185); g.add(vid);
    } else if(gorro === 'polo'){
      h = new T.Mesh(new T.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('t9')); h.position.y = 1.11;
    }
    if(h) g.add(h);
    g.add(sombra(0.38));
    g.userData = {pi: pi, pd: pd, bi: bi, bd: bd, cuerpo: cuerpo, fase: 0};
    return g;
  }

  function animarPersonaje(g, andando, dt, rapido){
    var u = g.userData;
    if(andando){ u.fase += dt * (rapido ? 14 : 9); } else { u.fase *= 0.85; }
    var a = Math.sin(u.fase) * (andando ? 0.6 : 0);
    u.pi.rotation.x = a; u.pd.rotation.x = -a; u.bi.rotation.x = -a * 0.8; u.bd.rotation.x = a * 0.8;
    u.cuerpo.position.y = 0.66 + (andando ? Math.abs(Math.sin(u.fase)) * 0.03 : 0);
  }

  function tarjetaMat(){ return new T.MeshBasicMaterial({color: col('blanco')}); }

  function gondola3d(g, r){
    var grupo = new T.Group();
    var L = g.largo, base = mat('g10'), estante = mat('g7'), panel = mat('g8'), borde = mat('t9');
    var mats = [base, estante, panel];
    var cuerpo = caja(L, 0.12, 0.92, base); cuerpo.position.set(L / 2, 0.06, 0.5); grupo.add(cuerpo);
    var fondo = caja(L, 1.85, 0.06, panel); fondo.position.set(L / 2, 0.98, 0.5); grupo.add(fondo);
    [0.32, 0.82, 1.32].forEach(function(h){
      var e1 = caja(L, 0.035, 0.42, estante); e1.position.set(L / 2, h, 0.76); grupo.add(e1);
      var e2 = caja(L, 0.035, 0.42, estante); e2.position.set(L / 2, h, 0.24); grupo.add(e2);
    });
    [0, L].forEach(function(px){ var lado = caja(0.05, 1.9, 0.92, panel); lado.position.set(px, 0.95, 0.5); grupo.add(lado); });
    var placa1 = caja(L - 0.1, 0.1, 0.02, borde); placa1.position.set(L / 2, 0.2, 0.975); grupo.add(placa1);
    var placa2 = caja(L - 0.1, 0.1, 0.02, borde); placa2.position.set(L / 2, 0.2, 0.025); grupo.add(placa2);
    var nombre = g.n.toUpperCase() + (g.partes > 1 ? ' ' + g.parte + '/' + g.partes : '');
    var cartel = etiqueta(nombre, {fondo: token('t9'), fuente: 30, alto: 56, escala: 0.006});
    cartel.position.set(L / 2, 2.35, 0.5);
    grupo.add(cartel);
    grupo.position.set(g.x, 0, g.y);
    var cartas = [];
    var geo = new T.PlaneGeometry(0.4, 0.4);
    g.caras.forEach(function(cara){
      cara.slots.forEach(function(sl){
        var m = new T.Mesh(geo, tarjetaMat());
        var hz = cara.lado === 's' ? 0.99 : 0.01;
        m.position.set(sl.k + 0.5, 0.36 + sl.estante * 0.5 + 0.2, hz);
        if(cara.lado === 'n') m.rotation.y = Math.PI;
        m.userData = {p: sl.p, g: g, lado: cara.lado, k: sl.k, cargada: false};
        grupo.add(m);
        cartas.push(m);
      });
    });
    grupo.userData = {g: g, mats: mats, cartas: cartas, transparente: false};
    return grupo;
  }

  function mostrador3d(m){
    var grupo = new T.Group();
    var cuerpo = caja(m.largo, 0.95, 0.8, mat('t8')); cuerpo.position.set(m.largo / 2, 0.475, 0.5); grupo.add(cuerpo);
    var tapa = caja(m.largo + 0.1, 0.06, 0.9, mat('arte-madera')); tapa.position.set(m.largo / 2, 0.98, 0.5); grupo.add(tapa);
    var cartel = etiqueta('DESTACADOS', {fondo: token('t9'), fuente: 30, alto: 56, escala: 0.006}); cartel.position.set(m.largo / 2, 1.9, 0.5); grupo.add(cartel);
    grupo.position.set(m.x, 0, m.y);
    var cartas = [];
    var geo = new T.PlaneGeometry(0.42, 0.42);
    m.prods.forEach(function(p, i){
      var c = new T.Mesh(geo, tarjetaMat());
      c.position.set(0.3 + (i % 4) * (m.largo - 0.4) / 3.5, 1.24, i < 4 ? 0.7 : 0.35);
      c.rotation.x = -0.25;
      c.userData = {p: p, mostrador: true, cargada: false};
      grupo.add(c); cartas.push(c);
    });
    grupo.userData = {cartas: cartas, mats: []};
    return grupo;
  }

  function caja3d(c){
    var grupo = new T.Group();
    var cuerpo = caja(c.largo, 0.95, 0.8, mat('g10')); cuerpo.position.set(c.largo / 2, 0.475, 0.5); grupo.add(cuerpo);
    var tapa = caja(c.largo + 0.1, 0.05, 0.9, mat('g12')); tapa.position.set(c.largo / 2, 0.97, 0.5); grupo.add(tapa);
    var pantalla = caja(0.5, 0.35, 0.04, mat('g12')); pantalla.position.set(c.largo / 2, 1.25, 0.4); grupo.add(pantalla);
    var cartel = etiqueta('CAJA', {fondo: token('g12'), fuente: 30, alto: 56, escala: 0.006}); cartel.position.set(c.largo / 2, 1.9, 0.5); grupo.add(cartel);
    grupo.position.set(c.x, 0, c.y);
    cuerpo.userData = {caja: true}; tapa.userData = {caja: true};
    grupo.userData = {mats: []};
    return grupo;
  }

  function piso(m){
    var cv = global.document.createElement('canvas'); cv.width = cv.height = 128;
    var cx = cv.getContext('2d');
    cx.fillStyle = token('g4'); cx.fillRect(0, 0, 128, 128);
    cx.fillStyle = token('g6'); cx.fillRect(0, 0, 64, 64); cx.fillRect(64, 64, 64, 64);
    var tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(m.W / 2, m.muro / 2);
    tx.anisotropy = 4;
    var interior = new T.Mesh(new T.PlaneGeometry(m.W, m.muro), new T.MeshLambertMaterial({map: tx}));
    interior.rotation.x = -Math.PI / 2; interior.position.set(m.W / 2, 0, m.muro / 2);
    interior.userData = {piso: true};
    var vereda = new T.Mesh(new T.PlaneGeometry(m.W + 20, 3), mat('g7'));
    vereda.rotation.x = -Math.PI / 2; vereda.position.set(m.W / 2, 0, m.muro + 2.5); vereda.userData = {piso: true};
    var pista = new T.Mesh(new T.PlaneGeometry(m.W + 40, 30), mat('g10'));
    pista.rotation.x = -Math.PI / 2; pista.position.set(m.W / 2, -0.02, m.muro + 19);
    var alfombra = new T.Mesh(new T.PlaneGeometry(3, 1.4), mat('t9'));
    alfombra.rotation.x = -Math.PI / 2; alfombra.position.set(m.puerta.x + 1.5, 0.012, m.muro + 1.4);
    return [interior, vereda, pista, alfombra];
  }

  function paredes(m, nombre){
    var grupo = new T.Group();
    var alto = 4.2, mp = mat('g6'), mf = mat('g7');
    var fondo = caja(m.W, alto, 0.2, mp); fondo.position.set(m.W / 2, alto / 2, -0.1); grupo.add(fondo);
    var izq = caja(0.2, alto, m.muro, mf); izq.position.set(-0.1, alto / 2, m.muro / 2); grupo.add(izq);
    var der = caja(0.2, alto, m.muro, mf); der.position.set(m.W + 0.1, alto / 2, m.muro / 2); grupo.add(der);
    var fachada = mat('g12');
    var izqF = caja(m.puerta.x, alto, 0.3, fachada); izqF.position.set(m.puerta.x / 2, alto / 2, m.muro + 0.15); grupo.add(izqF);
    var dx = m.puerta.x + m.puerta.ancho;
    var derF = caja(m.W - dx, alto, 0.3, fachada); derF.position.set(dx + (m.W - dx) / 2, alto / 2, m.muro + 0.15); grupo.add(derF);
    var dintel = caja(m.puerta.ancho, alto - 2.6, 0.3, fachada); dintel.position.set(m.puerta.x + m.puerta.ancho / 2, 2.6 + (alto - 2.6) / 2, m.muro + 0.15); grupo.add(dintel);
    var franja = caja(m.W + 0.4, 0.5, 0.34, mat('t9')); franja.position.set(m.W / 2, alto - 0.25, m.muro + 0.15); grupo.add(franja);
    var cartel = texto(String(nombre || 'TOTAL TOOLS').toUpperCase(), {fondo: token('g12'), color: token('blanco'), fuente: 72, alto: 120, pad: 80, radio: 4});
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
    var luces = new T.MeshBasicMaterial({color: col('blanco')});
    for(var z = 2; z < m.muro - 1; z += 3){
      for(var x = 3; x < m.W - 2; x += 6){ var l = caja(2.4, 0.04, 0.3, luces); l.position.set(x, alto - 0.05, z); grupo.add(l); }
    }
    return {grupo: grupo, hojas: [hojaI, hojaD], anchoHoja: ancho};
  }

  function cargarTextura(carta){
    var u = carta.userData;
    if(u.cargada) return;
    u.cargada = true;
    var url = escU(u.p.t);
    if(!url){
      var t = texto(u.p.c, {fondo: token('blanco'), color: token('g9'), fuente: 26, alto: 128, pad: 20});
      carta.material.map = t.tex; carta.material.needsUpdate = true;
      return;
    }
    var l = new T.TextureLoader();
    l.setCrossOrigin('anonymous');
    l.load(url, function(tx){ tx.anisotropy = 4; carta.material.map = tx; carta.material.needsUpdate = true; }, undefined, function(){
      var t2 = texto(u.p.c, {fondo: token('blanco'), color: token('g9'), fuente: 26, alto: 128, pad: 20});
      carta.material.map = t2.tex; carta.material.needsUpdate = true;
    });
  }

  function texturasCercanas(){
    var yo = _r.yo;
    _r.estantes.forEach(function(gr){
      var g = gr.userData.g;
      var dx = Math.max(g.x - yo.x, 0, yo.x - (g.x + g.largo)), dz = Math.abs(g.y + 0.5 - yo.y);
      if(Math.sqrt(dx * dx + dz * dz) < CERCA_TEX) gr.userData.cartas.forEach(cargarTextura);
    });
    if(_r.mostrador) _r.mostrador.userData.cartas.forEach(cargarTextura);
  }

  function libreEn(x, y){
    var m = _r.mapa;
    var pts = [[x - RADIO, y - RADIO], [x + RADIO, y - RADIO], [x - RADIO, y + RADIO], [x + RADIO, y + RADIO]];
    return pts.every(function(p){ return P().libre(m, Math.floor(p[0]), Math.floor(p[1])); });
  }

  function moverLibre(dx, dy){
    var yo = _r.yo;
    if(libreEn(yo.x + dx, yo.y)) yo.x += dx;
    if(libreEn(yo.x, yo.y + dy)) yo.y += dy;
  }

  function irA(x, y, alLlegar){
    var desde = {x: Math.floor(_r.yo.x), y: Math.floor(_r.yo.y)};
    var r = P().camino(_r.mapa, desde, {x: x, y: y});
    if(!r) return false;
    _r.ruta = r.map(function(p){ return {x: p.x + 0.5, y: p.y + 0.5}; });
    _r.alLlegar = alLlegar || null;
    if(!_r.ruta.length) llegar();
    return true;
  }
  function llegar(){ var f = _r.alLlegar; _r.alLlegar = null; if(typeof f === 'function') f(); }

  function irAProducto(codigo, abrir){
    var d = P().dondeEsta(_r.mapa, codigo);
    if(!d) return false;
    _r.foco = codigo;
    return irA(d.x, d.y, function(){ mirarHacia(d); if(abrir !== false) setTimeout(function(){ abrirProducto(codigo); }, _reducido() ? 0 : 200); });
  }

  function irAGondola(cat){
    var g = _r.mapa.gondolas.filter(function(x){ return x.cat === cat; })[0];
    if(!g) return false;
    return irA(g.x + 3, g.y + 1, function(){ mirarHacia({lado: 's', g: g}); });
  }

  function mirarHacia(d){
    if(!d || !d.g) return;
    _r.yo.rot = d.lado === 's' ? Math.PI : 0;
  }

  function abrirProducto(codigo){
    if(global.Recorrido.verProducto) return global.Recorrido.verProducto(codigo);
    global.Tienda.abrirProducto(codigo, true);
  }

  function mover(dt){
    var yo = _r.yo, vel = _r.rapido ? VEL_RAPIDO : VEL, andando = false;
    var jx = _r.joy.x, jy = _r.joy.y;
    var k = _r.teclas;
    var kx = (k.d || k.ArrowRight ? 1 : 0) - (k.a || k.ArrowLeft ? 1 : 0);
    var ky = (k.s || k.ArrowDown ? 1 : 0) - (k.w || k.ArrowUp ? 1 : 0);
    var ix = jx || kx, iy = jy || ky;
    if(ix || iy){
      _r.ruta = []; _r.alLlegar = null;
      var len = Math.min(1, Math.sqrt(ix * ix + iy * iy)) || 1;
      var n = Math.sqrt(ix * ix + iy * iy) || 1;
      var cos = Math.cos(_r.cam.yaw), sin = Math.sin(_r.cam.yaw);
      var dx = (ix / n * cos + iy / n * sin) * len, dy = (-ix / n * sin + iy / n * cos) * len;
      var sp = vel * (k.Shift ? 1.8 : 1) * dt;
      moverLibre(dx * sp, dy * sp);
      yo.rot = Math.atan2(dx, dy);
      andando = true;
    } else if(_r.ruta.length){
      var s = _r.ruta[0], ddx = s.x - yo.x, ddy = s.y - yo.y, dist = Math.sqrt(ddx * ddx + ddy * ddy), paso = vel * dt;
      if(_reducido()){ var fin = _r.ruta[_r.ruta.length - 1]; yo.x = fin.x; yo.y = fin.y; _r.ruta = []; llegar(); }
      else if(dist <= paso){ yo.x = s.x; yo.y = s.y; _r.ruta.shift(); if(!_r.ruta.length) llegar(); }
      else { yo.x += ddx / dist * paso; yo.y += ddy / dist * paso; yo.rot = Math.atan2(ddx, ddy); }
      andando = true;
    }
    _r.andando = andando;
    if(andando && global.Recorrido.alMoverme) global.Recorrido.alMoverme(yo);
    _r.estado.yo.x = yo.x - 0.5; _r.estado.yo.y = yo.y - 0.5; _r.estado.yo.dir = Math.sin(yo.rot) >= 0 ? 1 : -1;
    _r.estado.ruta = andando ? [1] : [];
  }

  function actualizarPuertas(dt){
    var m = _r.mapa, yo = _r.yo;
    var cx = m.puerta.x + m.puerta.ancho / 2, cz = m.muro + 0.5;
    var cerca = Math.abs(yo.x - cx) < 2.2 && Math.abs(yo.y - cz) < 3;
    (_r.otros3d || []).forEach(function(o){ if(Math.abs(o.x - cx) < 2 && Math.abs(o.z - cz) < 2.5) cerca = true; });
    var meta = cerca ? 1 : 0;
    _r.puertaA += (meta - _r.puertaA) * Math.min(1, dt * (_reducido() ? 60 : 5));
    var a = _r.anchoHoja * _r.puertaA * 0.95;
    _r.hojas[0].position.x = m.puerta.x + _r.anchoHoja / 2 - a;
    _r.hojas[1].position.x = m.puerta.x + _r.anchoHoja * 1.5 + a;
  }

  function camara(dt){
    var c = _r.cam, yo = _r.yo;
    var obj = _r.planta ? {x: _r.mapa.W / 2, y: _r.mapa.muro / 2 + 1, d: Math.max(_r.mapa.W, _r.mapa.muro) * 1.05, pitch: 1.35} : {x: yo.x, y: yo.y, d: c.d, pitch: c.pitch};
    if(_r.cerca && !_r.planta && !_r.andando){ obj.d = Math.min(obj.d, 4.2); obj.pitch = 0.5; }
    var f = _reducido() ? 1 : Math.min(1, dt * 4);
    c.tx += (obj.x - c.tx) * f; c.ty += (obj.y - c.ty) * f;
    c.dd += (obj.d - c.dd) * f; c.pp += (obj.pitch - c.pp) * f;
    if(_r.cerca && !_r.planta && !_r.andando){
      var metaYaw = _r.cerca.lado === 's' ? 0 : Math.PI;
      var dif = Math.atan2(Math.sin(metaYaw - c.yaw), Math.cos(metaYaw - c.yaw));
      c.yaw += dif * Math.min(1, dt * 2.5);
    }
    var h = Math.sin(c.pp) * c.dd, r = Math.cos(c.pp) * c.dd;
    var px = c.tx + Math.sin(c.yaw) * r, pz = c.ty + Math.cos(c.yaw) * r, py = h + 0.9;
    var m = _r.mapa;
    if(!_r.planta && yo.y < m.muro){
      var lim = [0.25, m.W - 0.25, 0.25, m.muro - 0.25];
      var k = 1;
      if(px < lim[0]) k = Math.min(k, (c.tx - lim[0]) / (c.tx - px));
      if(px > lim[1]) k = Math.min(k, (lim[1] - c.tx) / (px - c.tx));
      if(pz < lim[2]) k = Math.min(k, (c.ty - lim[2]) / (c.ty - pz));
      if(pz > lim[3]) k = Math.min(k, (lim[3] - c.ty) / (pz - c.ty));
      if(k < 1){ k = Math.max(0.15, k); px = c.tx + (px - c.tx) * k; pz = c.ty + (pz - c.ty) * k; py = 0.9 + (py - 0.9) * Math.max(k, 0.6); }
    }
    _r.camara.position.set(px, Math.min(py, _r.planta ? 99 : 3.9), pz);
    _r.camara.lookAt(c.tx, _r.planta ? 0 : 0.95, c.ty);
  }

  function transparencias(){
    var yo = _r.yo, cam = _r.camara.position;
    _r.estantes.forEach(function(gr){
      var g = gr.userData.g;
      var entreZ = (g.y + 0.5 - yo.y) * (cam.z - yo.y) > 0 && Math.abs(g.y + 0.5 - yo.y) < 4 && Math.abs(g.y + 0.5 - yo.y) < Math.abs(cam.z - yo.y);
      var entreX = yo.x > g.x - 1 && yo.x < g.x + g.largo + 1;
      var tapa = !_r.planta && entreZ && entreX;
      if(tapa !== gr.userData.transparente){
        gr.userData.transparente = tapa;
        gr.userData.mats.forEach(function(m){ m.transparent = tapa; m.opacity = tapa ? 0.18 : 1; m.depthWrite = !tapa; m.needsUpdate = true; });
        gr.userData.cartas.forEach(function(c){ c.material.transparent = tapa; c.material.opacity = tapa ? 0.25 : 1; });
      }
    });
  }

  function cerca(){
    var c = P().gondolaCerca(_r.mapa, _r.yo.x - 0.5, _r.yo.y - 0.5);
    var clave = c ? c.g.i + c.lado : '';
    if(clave !== _r.cercaClave){
      _r.cercaClave = clave; _r.cerca = c;
      if(global.Recorrido.alEstante) global.Recorrido.alEstante(c);
    }
  }

  var _ult = 0, _quieto = 0;
  function cuadro(ts){
    if(!_r) return;
    _r.cuadro = global.requestAnimationFrame(cuadro);
    var t = ts / 1000, dt = Math.min(0.05, _ult ? t - _ult : 0.016);
    if(global.document.hidden) return;
    var ocupado = _r.andando || _r.ruta.length || _r.joy.x || _r.joy.y || Object.keys(_r.teclas).some(function(k){ return _r.teclas[k]; }) || (_r.estado.otros || []).length || _r.animando > 0;
    _quieto = ocupado ? 0 : _quieto + dt;
    if(_quieto > 2 && t - _ult < 0.1) return;
    _ult = t;
    mover(dt);
    if(global.Recorrido.alCuadro) global.Recorrido.alCuadro(dt);
    if(global.Recorrido.alCuadro3d) global.Recorrido.alCuadro3d(dt, t);
    var yo = _r.yo, pj = _r.pj;
    pj.position.set(yo.x, 0, yo.y);
    var dif = Math.atan2(Math.sin(yo.rot - pj.rotation.y), Math.cos(yo.rot - pj.rotation.y));
    pj.rotation.y += dif * Math.min(1, dt * 12);
    animarPersonaje(pj, _r.andando, dt, _r.rapido);
    actualizarPuertas(dt);
    cerca();
    camara(dt);
    transparencias();
    if(Math.floor(t * 2) !== _r.tTex){ _r.tTex = Math.floor(t * 2); texturasCercanas(); }
    _r.render.render(_r.escena, _r.camara);
  }

  function ajustar(){
    if(!_r) return;
    var w = global.innerWidth, h = global.innerHeight;
    _r.render.setPixelRatio(Math.min(_tactil() ? 1.5 : 2, global.devicePixelRatio || 1));
    _r.render.setSize(w, h);
    _r.camara.aspect = w / h;
    _r.camara.fov = w < h ? 62 : 50;
    _r.camara.updateProjectionMatrix();
  }

  function rayo(e){
    var r = _r.lienzo.getBoundingClientRect();
    var v = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    var ray = new T.Raycaster();
    ray.setFromCamera(v, _r.camara);
    return ray;
  }

  function tocar(e){
    var ray = rayo(e);
    var hits = ray.intersectObjects(_r.tocables, true);
    for(var i = 0; i < hits.length; i++){
      var o = hits[i].object, u = o.userData || {};
      if(u.p){ irAProducto(u.p.c); return; }
      if(u.caja){ var c = _r.mapa.caja; irA(c.x + 1, c.y + 1, function(){ if(global.Tienda.abrirCarrito) global.Tienda.abrirCarrito(); }); return; }
      if(u.informes){ if(global.Tienda.abrirAsesor) global.Tienda.abrirAsesor(null); return; }
      if(u.kiosko){ if(global.Recorrido.abrirRuleta) global.Recorrido.abrirRuleta(); return; }
      if(u.piso){
        var x = Math.floor(hits[i].point.x), y = Math.floor(hits[i].point.z);
        if(P().libre(_r.mapa, x, y)){ _r.foco = ''; irA(x, y); _marca(hits[i].point); }
        return;
      }
    }
  }

  function _marca(p){
    if(!_r.marca){ _r.marca = new T.Mesh(new T.RingGeometry(0.15, 0.24, 24), new T.MeshBasicMaterial({color: col('t9'), transparent: true, opacity: 0.8})); _r.marca.rotation.x = -Math.PI / 2; _r.escena.add(_r.marca); }
    _r.marca.position.set(Math.floor(p.x) + 0.5, 0.02, Math.floor(p.z) + 0.5);
    _r.marca.visible = true;
    clearTimeout(_r.tMarca); _r.tMarca = setTimeout(function(){ if(_r && _r.marca) _r.marca.visible = false; }, 1200);
  }

  function controles(){
    var cv = _r.lienzo, punteros = {}, arr = null, pinch = 0;
    cv.addEventListener('pointerdown', function(e){
      punteros[e.pointerId] = {x: e.clientX, y: e.clientY};
      try{ cv.setPointerCapture(e.pointerId); }catch(er){}
      var ids = Object.keys(punteros);
      if(ids.length === 2){ var a = punteros[ids[0]], b = punteros[ids[1]]; pinch = Math.hypot(a.x - b.x, a.y - b.y); arr = null; return; }
      arr = {x: e.clientX, y: e.clientY, yaw: _r.cam.yaw, pitch: _r.cam.pitch, mov: false, t: Date.now()};
    });
    cv.addEventListener('pointermove', function(e){
      if(!punteros[e.pointerId]) return;
      punteros[e.pointerId] = {x: e.clientX, y: e.clientY};
      var ids = Object.keys(punteros);
      if(ids.length === 2 && pinch){ var a = punteros[ids[0]], b = punteros[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y); zoom((pinch - d) * 0.02); pinch = d; return; }
      if(!arr) return;
      var dx = e.clientX - arr.x, dy = e.clientY - arr.y;
      if(Math.abs(dx) + Math.abs(dy) > 8) arr.mov = true;
      if(arr.mov){ _r.cam.yaw = arr.yaw - dx * 0.006; _r.cam.pitch = Math.max(0.35, Math.min(1.3, arr.pitch + dy * 0.004)); _quieto = 0; }
    });
    var fin = function(e){
      var a = arr; delete punteros[e.pointerId];
      if(Object.keys(punteros).length < 2) pinch = 0;
      arr = null;
      if(a && !a.mov && Date.now() - a.t < 500) tocar(e);
      _quieto = 0;
    };
    cv.addEventListener('pointerup', fin);
    cv.addEventListener('pointercancel', function(e){ delete punteros[e.pointerId]; arr = null; pinch = 0; });
    cv.addEventListener('wheel', function(e){ e.preventDefault(); zoom(e.deltaY > 0 ? 0.8 : -0.8); }, {passive: false});
    _r.onKey = function(e){
      if(!_r) return;
      if(e.target && /input|textarea|select/i.test(e.target.tagName)) return;
      var prod = $('tdProducto'); if(prod && !prod.hidden) return;
      var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if(['w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Shift'].indexOf(k) < 0) return;
      e.preventDefault();
      _r.teclas[k] = e.type === 'keydown';
      _quieto = 0;
    };
    global.document.addEventListener('keydown', _r.onKey);
    global.document.addEventListener('keyup', _r.onKey);
    _r.onResize = ajustar;
    global.addEventListener('resize', ajustar);
    var joy = $('t3Joy');
    if(joy){
      var bola = joy.querySelector('i'), centro = null;
      joy.addEventListener('pointerdown', function(e){ var rr = joy.getBoundingClientRect(); centro = {x: rr.left + rr.width / 2, y: rr.top + rr.height / 2, r: rr.width / 2}; try{ joy.setPointerCapture(e.pointerId); }catch(er){} mueveJoy(e); });
      var mueveJoy = function(e){ if(!centro) return; var dx = e.clientX - centro.x, dy = e.clientY - centro.y, d = Math.hypot(dx, dy), m = Math.min(1, d / centro.r); var nx = d ? dx / d * m : 0, ny = d ? dy / d * m : 0; _r.joy.x = nx; _r.joy.y = ny; bola.style.transform = 'translate(' + (nx * centro.r * 0.6) + 'px,' + (ny * centro.r * 0.6) + 'px)'; _quieto = 0; };
      joy.addEventListener('pointermove', mueveJoy);
      var suelta = function(){ centro = null; _r.joy.x = 0; _r.joy.y = 0; bola.style.transform = ''; };
      joy.addEventListener('pointerup', suelta); joy.addEventListener('pointercancel', suelta);
    }
  }

  function zoom(d){ _r.cam.d = Math.max(2.6, Math.min(16, _r.cam.d + d)); _quieto = 0; }

  function pasillosHtml(){
    var vistos = {};
    return '<div class="rc-pas" role="menu">' + _r.mapa.gondolas.filter(function(g){ if(vistos[g.cat]) return false; vistos[g.cat] = 1; return true; }).map(function(g){ return '<button type="button" role="menuitem" data-pasillo="' + esc(g.cat) + '">' + esc(g.n) + '<small>' + g.total + '</small></button>'; }).join('') + '</div>';
  }

  var ICO = {
    grid: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></svg>',
    carro: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11h11.2L21 7H6.2"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/></svg>',
    mapa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/></svg>',
    lista: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    chat: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>',
    vel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 3 6 13h5l-1 8 7-10h-5z"/></svg>'
  };

  function hud(){
    return '<div class="rc-hud t3-hud"><button type="button" class="rc-b" data-salir aria-label="Ver como catálogo" title="Ver como catálogo">' + ICO.grid + '</button>' +
      '<button type="button" class="rc-b rc-largo" data-pasillos aria-expanded="false" aria-label="Pasillos" title="Pasillos">' + ICO.lista + '<b>Pasillos</b></button><button type="button" class="rc-b rc-largo" data-asesor aria-label="Preguntar a Delfi" title="Preguntar a Delfi">' + ICO.chat + '<b>Preguntar</b></button><span class="rc-esp"></span>' +
      '<button type="button" class="rc-b" data-planta aria-pressed="false" aria-label="Vista de planta" title="Vista de planta">' + ICO.mapa + '</button>' +
      '<button type="button" class="rc-b rc-largo" data-rapido aria-pressed="false" aria-label="Velocidad: lento" title="Cambiar velocidad">' + ICO.vel + '<b>Lento</b></button>' +
      '<button type="button" class="rc-b" data-carrito aria-label="Carrito" title="Carrito">' + ICO.carro + '<span class="t3-n" id="t3CarN" hidden>0</span></button></div>' +
      '<div id="rcPas" class="rc-pas-c" hidden></div>' +
      (_tactil() ? '<div class="t3-joy" id="t3Joy" role="application" aria-label="Mover"><i></i></div>' : '<div class="t3-ayuda">Flechas o WASD para caminar · Shift corre · arrastra para girar</div>') +
      '<div id="t3Estante"></div><div id="t3Capa"></div><div id="rcExtra"></div>';
  }

  function clickHud(e){
    var b = e.target.closest('button'); if(!b || !_r) return;
    if(b.hasAttribute('data-salir')) return salir();
    if(b.hasAttribute('data-carrito')){ if(global.Tienda.abrirCarrito) global.Tienda.abrirCarrito(); return; }
    if(b.hasAttribute('data-asesor')){ if(global.Tienda.abrirAsesor) global.Tienda.abrirAsesor(null); return; }
    if(b.hasAttribute('data-planta')){ _r.planta = !_r.planta; b.setAttribute('aria-pressed', String(_r.planta)); _quieto = 0; return; }
    if(b.hasAttribute('data-rapido')){ _r.rapido = !_r.rapido; b.setAttribute('aria-pressed', String(_r.rapido)); b.setAttribute('aria-label', 'Velocidad: ' + (_r.rapido ? 'rápido' : 'lento')); b.querySelector('b').textContent = _r.rapido ? 'Rápido' : 'Lento'; return; }
    if(b.hasAttribute('data-pasillos')){ var p = $('rcPas'); p.innerHTML = pasillosHtml(); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); return; }
    if(b.hasAttribute('data-pasillo')){ $('rcPas').hidden = true; if(_r.planta){ _r.planta = false; } irAGondola(b.getAttribute('data-pasillo')); return; }
  }

  async function montar(look, apodo){
    var d = global.Tienda.datos();
    if(!d) return;
    var cont = $('rcTienda');
    if(!cont){ cont = global.document.createElement('div'); cont.id = 'rcTienda'; cont.className = 'rc-tienda t3'; global.document.body.appendChild(cont); }
    cont.innerHTML = '<canvas id="rcLienzo" class="rc-lienzo" role="img" aria-label="Tienda en 3D: toca un producto para ir hasta él"></canvas>' + hud();
    cont.hidden = false;
    global.document.body.classList.add('rc-dentro');
    var mapa = P().armarPlano(d.cats, d.p);
    var lienzo = $('rcLienzo');
    var render = new T.WebGLRenderer({canvas: lienzo, antialias: !_tactil(), powerPreference: 'high-performance'});
    var escena = new T.Scene();
    escena.background = col('g1');
    escena.fog = new T.Fog(col('g1'), 16, 40);
    escena.add(new T.HemisphereLight(col('blanco'), col('g8'), 0.72));
    var sol = new T.DirectionalLight(col('blanco'), 0.42); sol.position.set(6, 12, 9); escena.add(sol);
    var camara3 = new T.PerspectiveCamera(50, 1, 0.1, 120);
    var tocables = [];
    piso(mapa).forEach(function(p){ escena.add(p); if(p.userData.piso) tocables.push(p); });
    var pared = paredes(mapa, d.nombre);
    escena.add(pared.grupo);
    var estantes = mapa.gondolas.map(function(g){ var gr = gondola3d(g); escena.add(gr); tocables.push.apply(tocables, gr.userData.cartas); return gr; });
    var most = mostrador3d(mapa.mostrador); escena.add(most); tocables.push.apply(tocables, most.userData.cartas);
    var cj = caja3d(mapa.caja); escena.add(cj); cj.children.forEach(function(c){ if(c.userData && c.userData.caja) tocables.push(c); });
    var pj = personaje(look);
    escena.add(pj);
    var ini = mapa.inicio;
    _r = {mapa: mapa, render: render, escena: escena, camara: camara3, lienzo: lienzo, tocables: tocables, estantes: estantes, mostrador: most, hojas: pared.hojas, anchoHoja: pared.anchoHoja, puertaA: 0,
      pj: pj, look: look, apodo: apodo, yo: {x: ini.x + 0.5, y: ini.y + 0.5, rot: Math.PI}, ruta: [], joy: {x: 0, y: 0}, teclas: {}, rapido: false, planta: false, andando: false, animando: 0,
      cam: {yaw: 0, pitch: 0.6, d: _tactil() ? 6 : 6.5, tx: ini.x + 0.5, ty: ini.y + 0.5 - 3, dd: 14, pp: 0.6}, cerca: null, cercaClave: '', tTex: -1, foco: '', T: T, otros3d: [],
      estado: {yo: {x: ini.x, y: ini.y, dir: 1}, ruta: [], look: look, apodo: apodo, otros: [], mapa: mapa}};
    _r.estado.r3 = _r;
    ajustar();
    controles();
    cont.addEventListener('click', clickHud);
    if(global.Recorrido.alMontar) global.Recorrido.alMontar(_r);
    texturasCercanas();
    _ult = 0; _quieto = 0;
    _r.cuadro = global.requestAnimationFrame(cuadro);
    setTimeout(function(){ if(_r) irA(mapa.dentro.x, mapa.dentro.y); }, _reducido() ? 0 : 500);
    cargarSala();
  }

  function cargarSala(){
    if(global.Sala){ global.Sala.iniciar(); return; }
    var s = global.document.createElement('script');
    s.src = SALA_URL; s.async = true;
    s.onload = function(){ if(global.Sala && _r) global.Sala.iniciar(); };
    global.document.head.appendChild(s);
  }

  function salir(){
    _ls('td_modo', 'catalogo');
    if(!_r) return;
    global.cancelAnimationFrame(_r.cuadro);
    global.document.removeEventListener('keydown', _r.onKey);
    global.document.removeEventListener('keyup', _r.onKey);
    global.removeEventListener('resize', _r.onResize);
    if(global.Recorrido.alSalir) global.Recorrido.alSalir();
    try{ _r.render.dispose(); }catch(e){}
    var c = $('rcTienda'); if(c){ c.hidden = true; c.innerHTML = ''; }
    global.document.body.classList.remove('rc-dentro');
    _r = null;
  }

  function miniaturas(){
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

  function entrada(){
    var d = global.Tienda.datos();
    if(!d) return;
    var guardado = _ls('td_pj') || '', apodo = _ls('td_apodo') || '';
    var imgs = {};
    try{ imgs = miniaturas(); }catch(e){}
    var e = $('rcPuerta');
    if(!e){ e = global.document.createElement('div'); e.id = 'rcPuerta'; e.className = 'rc-puerta t3-puerta'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'Entrada a la tienda'); global.document.body.appendChild(e); }
    e.innerHTML = '<div class="rc-elige"><div class="rc-letrero">' + esc(d.nombre) + '</div><p class="rc-sub">Elige tu personaje y entra a la tienda</p>' +
      '<div class="rc-pjs" role="radiogroup" aria-label="Personaje">' + P().PERSONAJES.map(function(p){ return '<button type="button" class="rc-pj" role="radio" data-pj="' + p.id + '" aria-checked="' + (p.id === (guardado || 'maestro')) + '" aria-label="' + esc(p.n) + '">' + (imgs[p.id] ? '<img src="' + imgs[p.id] + '" alt="">' : '') + '<span>' + esc(p.n) + '</span></button>'; }).join('') + '</div>' +
      '<label class="rc-apodo">Tu apodo (opcional)<input id="rcApodo" maxlength="16" autocomplete="off" value="' + esc(apodo) + '" placeholder="Ej. Maestro Juan"></label>' +
      '<button type="button" class="td-pildora" data-entrar>Entrar</button><button type="button" class="rc-solo" data-catalogo>Prefiero ver el catálogo</button></div>';
    e.hidden = false;
    var sel = guardado || 'maestro';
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

  async function preparar(){
    if(!global.THREE) await cargarScript(THREE_URL);
    T = global.THREE;
    return true;
  }

  global.Recorrido = {
    es3d: true, soportaWebGL: soportaWebGL, preparar: preparar, entrada: entrada, montar: montar, salir: salir, irA: irA, irAProducto: irAProducto, irAGondola: irAGondola,
    estado: function(){ return _r ? _r.estado : null; }, interno: function(){ return _r; }, pedirCuadro: function(){ _quieto = 0; },
    guiar: function(codigo){ return irAProducto(codigo); }, PERSONAJES: global.Plano ? global.Plano.PERSONAJES : [], lookDe: function(id){ return P().lookDe(id); },
    personaje: function(look){ return personaje(look); }, animarPersonaje: animarPersonaje, etiqueta: function(t, o){ return etiqueta(t, o); }, texto: function(t, o){ return texto(t, o); },
    sombra: function(r){ return sombra(r); }, mat: function(n, x){ return mat(n, x); }, col: function(n){ return col(n); }, caja: function(w, h, d, m){ return caja(w, h, d, m); }, cargarScript: cargarScript, GLTF_URL: GLTF_URL, DELFI_GLB: DELFI_GLB
  };
})(window);
