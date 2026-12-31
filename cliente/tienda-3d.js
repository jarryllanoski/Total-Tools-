(function(global){
  'use strict';

  var THREE_URL = 'vendor/three.min.js?v=1';
  var GLTF_URL = 'vendor/GLTFLoader.js?v=1';
  var SALA_URL = 'cliente/tienda-sala.js?v=2';
  var GENTE_URL = 'cliente/tienda-3d-gente.js?v=1';
  var JUEGOS_URL = 'cliente/tienda-juegos.js?v=1';
  var DELFI_GLB = 'marca/delfi.glb';
  var VEL = 2.6, VEL_RAPIDO = 5.2, RADIO = 0.28, CERCA_TEX = 11;
  var PITCH_MIN = 0.28, PITCH_MAX = 0.72, DIST_MIN = 3, DIST_MAX = 8, CERCA_ALTA = 3.2, MAX_ALTA = 12;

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
  var _geos = {};
  function geoCaja(w, h, d){ var k = w + ',' + h + ',' + d; return _geos[k] || (_geos[k] = new T.BoxGeometry(w, h, d)); }
  function caja(w, h, d, material){ return new T.Mesh(geoCaja(w, h, d), material); }
  function fusionar(piezas, material){
    var pos = [], nor = [], uv = [], idx = [], base = 0;
    piezas.forEach(function(q){
      var g = geoCaja(q[0], q[1], q[2]);
      var P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, I = g.index.array;
      for(var i = 0; i < P.length; i += 3){ pos.push(P[i] + q[3], P[i + 1] + q[4], P[i + 2] + q[5]); nor.push(N[i], N[i + 1], N[i + 2]); }
      for(var j = 0; j < U.length; j++) uv.push(U[j]);
      for(var k = 0; k < I.length; k++) idx.push(I[k] + base);
      base += P.length / 3;
    });
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    return new T.Mesh(geo, material);
  }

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
    m.userData.sinOpacidad = true;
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

  function delfi(){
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

  function cargarDelfiFiel(){
    global.fetch(DELFI_GLB, {method: 'HEAD'}).then(function(r){
      if(!r.ok || !_r) return;
      var ok2 = global.THREE.GLTFLoader ? Promise.resolve() : cargarScript(GLTF_URL);
      ok2.then(function(){
        new global.THREE.GLTFLoader().load(DELFI_GLB, function(gl){
          if(!_r || !_r.delfi) return;
          var modelo = gl.scene;
          var caja2 = new T.Box3().setFromObject(modelo), tam = new T.Vector3(); caja2.getSize(tam);
          var k = 1.15 / (tam.y || 1); modelo.scale.setScalar(k);
          modelo.position.y = -caja2.min.y * k;
          var viejo = _r.delfi;
          var nuevo = new T.Group(); nuevo.add(modelo); nuevo.add(sombra(0.34)); nuevo.userData = {fase: 0, fiel: true};
          nuevo.position.copy(viejo.position); _r.escena.remove(viejo); _r.escena.add(nuevo); _r.delfi = nuevo;
        });
      });
    }).catch(function(){});
  }

  function carro(){
    var g = new T.Group();
    var metal = mat('g9'), rojo = mat('t9');
    var fondo = caja(0.5, 0.03, 0.36, metal); fondo.position.y = 0.32; g.add(fondo);
    [[0, 0.45, 0.18, 0.5, 0.28, 0.02], [0, 0.45, -0.18, 0.5, 0.28, 0.02], [0.25, 0.45, 0, 0.02, 0.28, 0.36], [-0.25, 0.45, 0, 0.02, 0.28, 0.36]].forEach(function(c){ var m = caja(c[3], c[4], c[5], metal); m.position.set(c[0], c[1], c[2]); g.add(m); });
    var asa = caja(0.04, 0.04, 0.42, rojo); asa.position.set(-0.34, 0.7, 0); g.add(asa);
    var poste = caja(0.03, 0.4, 0.03, metal); poste.position.set(-0.3, 0.5, 0); g.add(poste);
    [[0.2, 0.15], [0.2, -0.15], [-0.2, 0.15], [-0.2, -0.15]].forEach(function(w){ var r2 = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 0.03, 10), mat('g12')); r2.rotation.x = Math.PI / 2; r2.position.set(w[0], 0.05, w[1]); g.add(r2); });
    var patas = caja(0.46, 0.25, 0.02, metal); patas.position.set(0, 0.18, 0); g.add(patas);
    var contenido = new T.Group(); g.add(contenido);
    g.add(sombra(0.4));
    g.userData = {contenido: contenido};
    return g;
  }

  function llenarCarro(lista){
    if(!_r || !_r.carro3d) return;
    var cont = _r.carro3d.userData.contenido;
    while(cont.children.length) cont.remove(cont.children[0]);
    var d = global.Tienda.datos() || {p: []};
    var total = 0;
    (lista || []).forEach(function(x, i){
      total += x.n;
      if(i >= 6) return;
      var p = d.p.filter(function(q){ return q.c === x.c; })[0];
      var m = new T.Mesh(new T.PlaneGeometry(0.18, 0.18), new T.MeshBasicMaterial({color: col('blanco'), side: T.DoubleSide}));
      m.position.set(-0.14 + (i % 3) * 0.14, 0.52 + Math.floor(i / 3) * 0.1, (i % 2 ? 0.05 : -0.05));
      m.rotation.y = Math.PI / 2;
      var url = p && escU(p.t);
      if(url){ var l = new T.TextureLoader(); l.setCrossOrigin('anonymous'); l.load(url, function(tx){ m.material.map = tx; m.material.needsUpdate = true; }); }
      cont.add(m);
    });
    if(total){ var e = etiqueta(String(total), {fondo: token('t9'), fuente: 30, alto: 48, escala: 0.005}); e.position.set(0, 1.0, 0); cont.add(e); }
    var n = $('t3CarN'); if(n){ n.hidden = !total; n.textContent = total > 99 ? '99+' : String(total); }
  }

  function seguir(obj, metaX, metaZ, dt, vel){
    var dx = metaX - obj.position.x, dz = metaZ - obj.position.z, d = Math.sqrt(dx * dx + dz * dz);
    if(d < 0.02) return false;
    var paso = Math.min(d, (vel || 3) * dt * Math.max(1, d));
    obj.position.x += dx / d * paso; obj.position.z += dz / d * paso;
    var rot = Math.atan2(dx, dz), dif = Math.atan2(Math.sin(rot - obj.rotation.y), Math.cos(rot - obj.rotation.y));
    obj.rotation.y += dif * Math.min(1, dt * 8);
    return d > 0.15;
  }

  function acompanantes(dt, t){
    var yo = _r.yo, rot = yo.rot;
    var atrasX = -Math.sin(rot), atrasZ = -Math.cos(rot), ladoX = Math.cos(rot), ladoZ = -Math.sin(rot);
    if(_r.carro3d){
      var cx = yo.x + atrasX * 0.75, cz = yo.y + atrasZ * 0.75;
      seguir(_r.carro3d, cx, cz, dt, 4);
      _r.carro3d.rotation.y = rot + Math.PI / 2;
    }
    if(_r.delfi){
      var dm = _r.delfi, meta;
      meta = _r.delfiCasa || {x: dm.position.x, z: dm.position.z};
      var anda = seguir(dm, meta.x, meta.z, dt, 3.2);
      _r.acomp = anda || !!_r.delfiMsg;
      dm.userData.fase += dt * (anda ? 8 : 2);
      dm.position.y = Math.abs(Math.sin(dm.userData.fase)) * (anda ? 0.08 : 0.03);
      if(!dm.userData.fiel && dm.userData.brazo) dm.userData.brazo.rotation.z = -0.4 - (anda ? 0.2 : Math.max(0, Math.sin(t * 2)) * 0.6);
      if(!anda){ var mira = Math.atan2(yo.x - dm.position.x, yo.y - dm.position.z), dif = Math.atan2(Math.sin(mira - dm.rotation.y), Math.cos(mira - dm.rotation.y)); dm.rotation.y += dif * Math.min(1, dt * 4); }
      if(_r.delfiMsg){
        if(!_r.delfiEtq || _r.delfiEtq.userData.t !== _r.delfiMsg){ if(_r.delfiEtq) dm.remove(_r.delfiEtq); _r.delfiEtq = etiqueta(_r.delfiMsg, {fondo: token('blanco'), color: token('g12'), fuente: 28, alto: 52, escala: 0.0042}); _r.delfiEtq.userData.t = _r.delfiMsg; _r.delfiEtq.position.y = 1.55; dm.add(_r.delfiEtq); }
      } else if(_r.delfiEtq){ dm.remove(_r.delfiEtq); _r.delfiEtq = null; }
    }
    if(_r.toby) _r.toby.position.y = 0.95 + Math.sin(t * 2) * 0.03;
  }

  function guiar(codigo){
    if(!_r) return false;
    var d = P().dondeEsta(_r.mapa, codigo);
    if(!d) return false;
    _r.guia = true;
    if(global.Tienda.toast) global.Tienda.toast('Te llevo hasta el producto');
    if(_r.viendo) cerrarVista(true);
    var ok = irA(d.x, d.y, function(){
      _r.guia = false;
      mirarHacia(d);
      setTimeout(function(){ if(_r) verProducto(codigo); }, _reducido() ? 0 : 350);
    });
    if(!ok) _r.guia = false;
    return ok;
  }

  function informes3d(i){
    var g = new T.Group();
    var mesa = caja(1.2, 0.9, 0.6, mat('g10')); mesa.position.set(0.6, 0.45, 0.3); g.add(mesa);
    var cartel = etiqueta('INFORMES', {fondo: token('g12'), fuente: 28, alto: 52, escala: 0.0055}); cartel.position.set(0.6, 2.2, 0.3); g.add(cartel);
    var tx = new T.TextureLoader().load('narrador/toby.webp?v=1');
    var sp = new T.Sprite(new T.SpriteMaterial({map: tx}));
    sp.scale.set(0.9, 0.9, 1); sp.position.set(0.6, 0.95, -0.15); sp.userData = {informes: true};
    g.add(sp);
    mesa.userData = {informes: true};
    g.position.set(i.x, 0, i.y);
    return {grupo: g, toby: sp, tocables: [mesa, sp]};
  }

  function tarjetaMat(){ return new T.MeshBasicMaterial({color: col('g4')}); }

  function gondola3d(g, r){
    var grupo = new T.Group();
    var L = g.largo, base = mat('g10'), estante = mat('g7'), panel = mat('g8'), borde = mat('t9');
    var blanco = tarjetaMat();
    var mats = [base, estante, panel, blanco];
    grupo.add(fusionar([[L, 0.12, 0.92, L / 2, 0.06, 0.5]], base));
    grupo.add(fusionar([[L, 1.85, 0.06, L / 2, 0.98, 0.5], [0.05, 1.9, 0.92, 0, 0.95, 0.5], [0.05, 1.9, 0.92, L, 0.95, 0.5]], panel));
    var tablas = [];
    [0.32, 0.82, 1.32].forEach(function(h){ tablas.push([L, 0.035, 0.42, L / 2, h, 0.76], [L, 0.035, 0.42, L / 2, h, 0.24]); });
    grupo.add(fusionar(tablas, estante));
    var franjas = [[L - 0.1, 0.1, 0.02, L / 2, 0.2, 0.975], [L - 0.1, 0.1, 0.02, L / 2, 0.2, 0.025]];
    [0.32, 0.82, 1.32].forEach(function(h){ franjas.push([L - 0.02, 0.05, 0.015, L / 2, h + 0.01, 0.975], [L - 0.02, 0.05, 0.015, L / 2, h + 0.01, 0.025]); });
    [-0.04, L + 0.04].forEach(function(px){ franjas.push([0.03, 0.3, 0.92, px, 1.78, 0.5]); });
    grupo.add(fusionar(franjas, borde));
    var nombre = g.n.toUpperCase() + (g.partes > 1 ? ' ' + g.parte + '/' + g.partes : '');
    var cartel = etiqueta(nombre, {fondo: token('t9'), fuente: 30, alto: 56, escala: 0.006});
    cartel.position.set(L / 2, 2.35, 0.5);
    grupo.add(cartel);
    grupo.position.set(g.x, 0, g.y);
    grupo.userData.cartel = cartel;
    var cartas = [];
    var geo = new T.PlaneGeometry(0.4, 0.4);
    g.caras.forEach(function(cara){
      cara.slots.forEach(function(sl){
        var m = new T.Mesh(geo, blanco);
        var hz = cara.lado === 's' ? 0.99 : 0.01;
        m.position.set(sl.k + 0.5, 0.36 + sl.estante * 0.5 + 0.2, hz);
        if(cara.lado === 'n') m.rotation.y = Math.PI;
        m.userData = {p: sl.p, g: g, lado: cara.lado, k: sl.k, cargada: false};
        grupo.add(m);
        cartas.push(m);
      });
    });
    var cabeza = [];
    g.caras.forEach(function(cara){ cara.slots.forEach(function(sl){ if(sl.p.t && cabeza.length < 2 && !cabeza.some(function(x){ return x.c === sl.p.c; })) cabeza.push(sl.p); }); });
    var geoC = new T.PlaneGeometry(0.62, 0.62);
    cabeza.forEach(function(p, i){
      var m = new T.Mesh(geoC, blanco);
      m.position.set(i ? L + 0.06 : -0.06, 1.15, 0.5);
      m.rotation.y = i ? Math.PI / 2 : -Math.PI / 2;
      m.userData = {p: p, g: g, lado: 'e', k: -1, cargada: false};
      grupo.add(m);
      cartas.push(m);
    });
    grupo.userData = {g: g, mats: mats, cartas: cartas, transparente: false, cartel: cartel};
    return grupo;
  }

  var COLGAR = ['manuales', 'accesorios', 'medicion', 'seguridad'];
  function tableroTex(ancho, alto){
    var cv = global.document.createElement('canvas'); cv.width = cv.height = 64;
    var cx = cv.getContext('2d');
    cx.fillStyle = token('g2'); cx.fillRect(0, 0, 64, 64);
    cx.fillStyle = token('g6');
    for(var y = 8; y < 64; y += 16) for(var x = 8; x < 64; x += 16){ cx.beginPath(); cx.arc(x, y, 2.2, 0, Math.PI * 2); cx.fill(); }
    var tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(ancho * 2.5, alto * 2.5);
    return tx;
  }
  function colgados(m, productos){
    var grupo = new T.Group(), cartas = [], ganchos = [];
    var lista = (productos || []).filter(function(p){ return p.t && COLGAR.indexOf(p.k) >= 0; });
    lista.sort(function(a, b){ return (b.de || 0) - (a.de || 0); });
    var blanco = tarjetaMat();
    var geo = new T.PlaneGeometry(0.46, 0.46);
    var paneles = [
      {x0: 1.5, x1: m.W - 1.5, z: 0.02, rot: 0, n: 0, eje: 'x'},
      {x0: 1.5, x1: m.muro - 4, x: 0.02, rot: Math.PI / 2, n: 0, eje: 'z'},
      {x0: 1.5, x1: m.muro - 4, x: m.W - 0.02, rot: -Math.PI / 2, n: 0, eje: 'z'}
    ];
    var k = 0;
    paneles.forEach(function(pn){
      var largo = pn.x1 - pn.x0;
      if(largo < 2) return;
      var tablero = new T.Mesh(new T.PlaneGeometry(largo, 1.9), new T.MeshLambertMaterial({map: tableroTex(largo, 1.9)}));
      var centro = pn.x0 + largo / 2;
      if(pn.eje === 'x') tablero.position.set(centro, 1.65, pn.z); else tablero.position.set(pn.x, 1.65, centro);
      tablero.rotation.y = pn.rot;
      grupo.add(tablero);
      var porFila = Math.floor(largo / 0.7);
      [2.25, 1.6, 1.0].forEach(function(y){
        for(var i = 0; i < porFila && k < lista.length && k < 90; i++){
          var p = lista[k++];
          var a = pn.x0 + 0.35 + i * (largo - 0.7) / Math.max(1, porFila - 1);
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
    cx.fillStyle = token('g3'); cx.fillRect(0, 0, 128, 128);
    var semilla = 7;
    var azar = function(){ semilla = (semilla * 16807) % 2147483647; return semilla / 2147483647; };
    for(var i = 0; i < 260; i++){ cx.fillStyle = token(azar() > 0.5 ? 'g4' : 'g2'); cx.globalAlpha = 0.5; cx.fillRect(azar() * 128, azar() * 128, 2, 2); }
    cx.globalAlpha = 1; cx.fillStyle = token('g4'); cx.fillRect(0, 0, 128, 1); cx.fillRect(0, 0, 1, 128);
    var tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(m.W / 4, m.muro / 4);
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
    var focos = [];
    for(var z = 2; z < m.muro - 1; z += 3){
      for(var x = 3; x < m.W - 2; x += 6) focos.push([2.4, 0.04, 0.3, x, alto - 0.05, z]);
    }
    if(focos.length) grupo.add(fusionar(focos, new T.MeshBasicMaterial({color: col('blanco')})));
    return {grupo: grupo, hojas: [hojaI, hojaD], anchoHoja: ancho};
  }

  function ponerMapa(carta, tx){
    var tapa = carta.material.transparent;
    carta.material = new T.MeshBasicMaterial({map: tx, transparent: tapa, opacity: tapa ? 0.25 : 1});
  }
  var _cola = [], _bajando = 0, _red = (global.navigator && global.navigator.connection) || {}, MAX_BAJANDO = (_red.saveData || /2g|3g/.test(_red.effectiveType || '')) ? 3 : 6;
  function siguienteTextura(){
    while(_bajando < MAX_BAJANDO && _cola.length){
      var carta = _cola.shift();
      if(!_r) { _cola = []; return; }
      _bajando++;
      (function(c){
        var l = new T.TextureLoader();
        l.setCrossOrigin('anonymous');
        var Td = global.Tienda, p0 = c.userData.p, alta = !!c.userData.pideAlta;
        var url = (Td && Td.foto && Td.foto(p0.m || p0.t, alta ? 1024 : 256)) || '';
        var listo = function(tx){ tx.anisotropy = 4; if(c.material.map && c.material.map.dispose) c.material.map.dispose(); ponerMapa(c, tx); c.userData.alta = alta; _bajando--; _quieto = 0; siguienteTextura(); };
        var respaldo = function(){ sobreBlanco(escU(p0.t), alta ? 1024 : 256, listo, fallo); };
        var fallo = function(){
          ponerMapa(c, texto(c.userData.p.c, {fondo: token('blanco'), color: token('g9'), fuente: 26, alto: 128, pad: 20}).tex); _bajando--; siguienteTextura();
        };
        if(url) l.load(url, listo, undefined, respaldo); else respaldo();
      })(carta);
    }
  }
  function sobreBlanco(url, lado, ok, mal){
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

  function nitidez(){
    var yo = _r.yo, altas = [];
    var todas = [];
    _r.estantes.forEach(function(gr){ var g = gr.userData.g; var dx = Math.max(g.x - yo.x, 0, yo.x - (g.x + g.largo)), dz = Math.abs(g.y + 0.5 - yo.y); if(dx + dz < CERCA_ALTA + 1) todas.push.apply(todas, gr.userData.cartas); });
    var v = new T.Vector3();
    todas.forEach(function(c){ c.getWorldPosition(v); var d = Math.abs(v.x - yo.x) + Math.abs(v.z - yo.y); if(d < CERCA_ALTA && c.userData.cargada) altas.push({c: c, d: d}); });
    altas.sort(function(a, b){ return a.d - b.d; });
    altas.slice(0, MAX_ALTA).forEach(function(x){ var u = x.c.userData; if(!u.alta && !u.pideAlta && escU(u.p.t)){ u.pideAlta = true; _cola.unshift(x.c); } });
    _r.estantes.forEach(function(gr){ gr.userData.cartas.forEach(function(c){ var u = c.userData; if(u.alta || u.pideAlta){ c.getWorldPosition(v); if(Math.abs(v.x - yo.x) + Math.abs(v.z - yo.y) > CERCA_ALTA * 2){ u.pideAlta = false; if(u.alta){ u.alta = false; _cola.push(c); } } } }); });
    siguienteTextura();
  }

  function cargarTextura(carta){
    var u = carta.userData;
    if(u.cargada) return;
    u.cargada = true;
    if(!escU(u.p.t)){ ponerMapa(carta, texto(u.p.c, {fondo: token('blanco'), color: token('g9'), fuente: 26, alto: 128, pad: 20}).tex); return; }
    _cola.push(carta);
    siguienteTextura();
  }

  function texturasCercanas(){
    var yo = _r.yo;
    _r.estantes.forEach(function(gr){
      var g = gr.userData.g;
      var dx = Math.max(g.x - yo.x, 0, yo.x - (g.x + g.largo)), dz = Math.abs(g.y + 0.5 - yo.y);
      if(Math.sqrt(dx * dx + dz * dz) < (_r.cercaTex || CERCA_TEX)) gr.userData.cartas.forEach(cargarTextura);
    });
    if(_r.mostrador) _r.mostrador.userData.cartas.forEach(cargarTextura);
    nitidez();
    var lim = (_r.cercaTex || CERCA_TEX) * 0.8;
    (_r.colgados || []).forEach(function(c){ var q = c.position; if(Math.abs(q.x - yo.x) + Math.abs(q.z - yo.y) < lim) cargarTextura(c); });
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
    var yo = _r.yo, vel = (_r.rapido || (_r.guia && _r.ruta.length > 6)) ? VEL_RAPIDO * (_r.guia ? 1.4 : 1) : VEL, andando = false;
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
        gr.userData.cartas.forEach(function(c){ if(c.material.map){ c.material.transparent = tapa; c.material.opacity = tapa ? 0.25 : 1; } });
        if(gr.userData.cartel) gr.userData.cartel.visible = !tapa;
      }
    });
  }

  function cerca(){
    var c = P().gondolaCerca(_r.mapa, _r.yo.x - 0.5, _r.yo.y - 0.5);
    var clave = c ? c.g.i + c.lado : '';
    if(clave !== _r.cercaClave){
      _r.cercaClave = clave; _r.cerca = c;
      pildora(c ? c.g : null);
      if(!c && _r.tira && !_r.tira.fija){ _r.tira = null; pintarTira(); }
      if(global.Recorrido.alEstante) global.Recorrido.alEstante(c);
    }
  }

  var _ult = 0, _quieto = 0, _med = {n: 0, t: 0};
  function aplicarCalidad(){
    if(!_r) return;
    var q = _r.calidad;
    _r.cercaTex = q >= 2 ? 6 : q === 1 ? 8 : CERCA_TEX;
    _r.escena.fog.near = q >= 2 ? 9 : q === 1 ? 12 : 16;
    _r.escena.fog.far = q >= 2 ? 20 : q === 1 ? 28 : 40;
    _r.camara.far = _r.escena.fog.far + 6;
    _r.camara.updateProjectionMatrix();
    ajustar();
  }
  function medirCalidad(dt, ocupado){
    if(!ocupado || !_r || _r.calidad >= 2) return;
    _med.n++; _med.t += dt;
    if(_med.t < 2.5) return;
    var fps = _med.n / _med.t;
    _med = {n: 0, t: 0};
    if(fps < 27){ _r.calidad++; _ls('td_3dq', String(_r.calidad)); aplicarCalidad(); }
  }
  function cuadro(ts){
    if(!_r) return;
    _r.cuadro = global.requestAnimationFrame(cuadro);
    var t = ts / 1000, dt = Math.min(0.05, _ult ? t - _ult : 0.016);
    if(global.document.hidden) return;
    var ocupado = _r.acomp || _r.viendo || _r.andando || _r.ruta.length || _r.joy.x || _r.joy.y || Object.keys(_r.teclas).some(function(k){ return _r.teclas[k]; }) || (_r.estado.otros || []).length || _r.animando > 0;
    _quieto = ocupado ? 0 : _quieto + dt;
    if(_quieto > 2 && t - _ult < 0.1) return;
    _ult = t;
    medirCalidad(dt, ocupado);
    if(!_r.viendo) mover(dt); else { _r.andando = false; }
    animarVista(dt);
    acompanantes(dt, t);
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
    _r.render.setPixelRatio(Math.min(_r.calidad > 0 ? 1 : (_tactil() ? 1.5 : 2), global.devicePixelRatio || 1));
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
      if(typeof u.accion === 'function'){ u.accion(); return; }
      if(u.p){ irAProducto(u.p.c); return; }
      if(o === _r.delfi || (o.parent && o.parent === _r.delfi)){ if(global.Tienda.abrirAsesor) global.Tienda.abrirAsesor(null); return; }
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
      if(arr.mov){ _r.cam.yaw = arr.yaw - dx * 0.006; _r.cam.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, arr.pitch + dy * 0.004)); _quieto = 0; }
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
      if(e.key === 'Escape' && e.type === 'keydown' && _r.viendo){ _r.viendo.ini = _r.viendo.mesh.position.clone(); cerrarVista(); return; }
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

  function zoom(d){ _r.cam.d = Math.max(DIST_MIN, Math.min(DIST_MAX, _r.cam.d + d)); _quieto = 0; }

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
      '<div id="t3Pild" class="t3-pild-c" aria-live="polite"></div><div id="t3Estante"></div><div id="t3Capa"></div><div id="rcExtra"></div>';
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

  var POR_TIRA = 20;
  function soles(n){ return 'S/ ' + Number(n || 0).toLocaleString('es-PE', {minimumFractionDigits: 2, maximumFractionDigits: 2}); }

  function productosDe(cat, filtro){
    var d = global.Tienda.datos() || {p: []};
    return d.p.filter(function(p){ return p.k === cat && (filtro !== 'ofertas' || p.de) && (filtro !== 'foto' || p.t); });
  }

  function itemTira(p){
    return '<div class="t3-item"><button type="button" class="t3-foto" data-tver="' + esc(p.c) + '" aria-label="Ver ' + esc(p.n) + '">' + (escU(p.t) ? '<img src="' + esc(escU(p.t)) + '" alt="" loading="lazy">' : '<span>' + esc(p.c) + '</span>') + '</button>' +
      '<b>' + esc(p.n) + '</b><small>' + esc(p.c) + (p.p ? ' · ' + soles(p.p) : '') + '</small>' +
      '<div class="t3-acc"><button type="button" class="t3-mini pri" data-tagregar="' + esc(p.c) + '">Agregar</button><button type="button" class="t3-mini" data-tllevar="' + esc(p.c) + '">Llévame</button></div></div>';
  }

  function pintarTira(){
    var caja2 = $('t3Estante'); if(!caja2 || !_r) return;
    var t = _r.tira;
    if(!t){ caja2.innerHTML = ''; $('rcTienda').classList.remove('t3-con-tira'); return; }
    var lista = productosDe(t.cat, t.filtro);
    var vis = lista.slice(0, t.pag * POR_TIRA);
    caja2.innerHTML = '<section class="t3-tira" aria-label="Productos de ' + esc(t.n) + '"><div class="t3-tira-cab"><b>' + esc(t.n) + '</b><span>' + lista.length + ' productos</span>' +
      '<div class="t3-fils">' + [['', 'Todo'], ['ofertas', 'Destacados'], ['foto', 'Con foto']].map(function(f){ return '<button type="button" class="t3-fil" data-tfil="' + f[0] + '" aria-pressed="' + (t.filtro === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<button type="button" class="td-ico" data-tcerrar aria-label="Cerrar estante" title="Cerrar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" style="fill:none;stroke:currentColor;stroke-width:2"/></svg></button></div>' +
      '<div class="t3-fila" id="t3Fila">' + (vis.length ? vis.map(itemTira).join('') : '<div class="t3-vacio">Nada en este filtro</div>') + (lista.length > vis.length ? '<button type="button" class="t3-mas" data-tmas>Ver más (' + (lista.length - vis.length) + ')</button>' : '') + '</div></section>';
    $('rcTienda').classList.add('t3-con-tira');
    var fila = $('t3Fila');
    if(fila && t.scroll) fila.scrollLeft = t.scroll;
    if(fila) fila.addEventListener('scroll', function(){ if(_r && _r.tira){ _r.tira.scroll = fila.scrollLeft; if(fila.scrollLeft + fila.clientWidth > fila.scrollWidth - 200 && lista.length > _r.tira.pag * POR_TIRA){ _r.tira.pag++; pintarTira(); } } }, {passive: true});
  }

  function pildora(g){
    var e = $('t3Pild'); if(!e) return;
    if(!g || (_r.tira && _r.tira.cat === g.cat)){ e.innerHTML = ''; return; }
    var n = productosDe(g.cat, '').length;
    e.innerHTML = '<button type="button" class="t3-pild" data-abrir-tira="' + esc(g.cat) + '">Ver ' + (n === 1 ? 'el producto' : 'los ' + n) + ' de ' + esc(g.n) + '</button>';
  }

  function abrirTira(g){
    if(!g){ if(_r.tira && !_r.tira.fija){ _r.tira = null; pintarTira(); } return; }
    if(_r.tira && _r.tira.cat === g.cat) return;
    _r.tira = {cat: g.cat, n: g.n, filtro: '', pag: 1, scroll: 0};
    pintarTira();
  }

  function clickTira(e){
    var b = e.target.closest('button'); if(!b || !_r) return;
    if(b.hasAttribute('data-abrir-tira')){ var g0 = _r.mapa.gondolas.filter(function(x){ return x.cat === b.getAttribute('data-abrir-tira'); })[0]; if(g0){ _r.tira = null; abrirTira(g0); pildora(null); } return; }
    if(b.hasAttribute('data-tcerrar')){ _r.tira = null; _r.tiraCerrada = _r.cercaClave; pintarTira(); return; }
    if(b.hasAttribute('data-tfil')){ _r.tira.filtro = b.getAttribute('data-tfil'); _r.tira.pag = 1; _r.tira.scroll = 0; pintarTira(); return; }
    if(b.hasAttribute('data-tmas')){ _r.tira.pag++; pintarTira(); return; }
    if(b.hasAttribute('data-tver')) return abrirProducto(b.getAttribute('data-tver'));
    if(b.hasAttribute('data-tllevar')){ var c = b.getAttribute('data-tllevar'); if(!irAProducto(c)) abrirProducto(c); return; }
    if(b.hasAttribute('data-tagregar')){ if(global.Recorrido.agregar) global.Recorrido.agregar(b.getAttribute('data-tagregar'), 1); return; }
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
    var colg = colgados(mapa, d.p); escena.add(colg.grupo); tocables.push.apply(tocables, colg.cartas);
    var cj = caja3d(mapa.caja); escena.add(cj); cj.children.forEach(function(c){ if(c.userData && c.userData.caja) tocables.push(c); });
    var pj = personaje(look);
    escena.add(pj);
    var inf = informes3d(mapa.informes); escena.add(inf.grupo); tocables.push.apply(tocables, inf.tocables);
    var dl = delfi(); var casa = {x: mapa.informes.x + 1.7, z: mapa.informes.y + 0.9}; dl.position.set(casa.x, 0, casa.z); escena.add(dl);
    var cr = carro(); cr.position.set(mapa.inicio.x + 0.5, 0, mapa.inicio.y + 1.3); escena.add(cr);
    var ini = mapa.inicio;
    _r = {mapa: mapa, render: render, escena: escena, camara: camara3, lienzo: lienzo, tocables: tocables, estantes: estantes, mostrador: most, hojas: pared.hojas, anchoHoja: pared.anchoHoja, puertaA: 0,
      colgados: colg.cartas, delfiCasa: casa, pj: pj, look: look, apodo: apodo, yo: {x: ini.x + 0.5, y: ini.y + 0.5, rot: Math.PI}, ruta: [], joy: {x: 0, y: 0}, teclas: {}, rapido: false, planta: false, andando: false, animando: 0,
      cam: {yaw: 0, pitch: 0.42, d: _tactil() ? 4.6 : 5.2, tx: ini.x + 0.5, ty: ini.y + 0.5 - 3, dd: 14, pp: 0.6}, cerca: null, cercaClave: '', tTex: -1, foco: '', T: T, otros3d: [],
      estado: {yo: {x: ini.x, y: ini.y, dir: 1}, ruta: [], look: look, apodo: apodo, otros: [], mapa: mapa}, delfi: dl, carro3d: cr, toby: inf.toby};
    _r.estado.r3 = _r;
    _r.calidad = Math.min(2, Number(_ls('td_3dq')) || 0);
    aplicarCalidad();
    controles();
    cont.addEventListener('click', clickHud);
    cont.addEventListener('click', clickTira);
    cont.addEventListener('click', clickVista);
    if(global.Recorrido.alMontar) global.Recorrido.alMontar(_r);
    texturasCercanas();
    llenarCarro(global.Tienda.carrito ? global.Tienda.carrito() : []);
    cargarDelfiFiel();
    _ult = 0; _quieto = 0;
    _r.cuadro = global.requestAnimationFrame(cuadro);
    setTimeout(function(){ if(_r) irA(mapa.dentro.x, mapa.dentro.y); }, _reducido() ? 0 : 500);
    cargarSala();
  }

  function cargarSala(){
    var gente = global.Gente3d ? Promise.resolve() : cargarScript(GENTE_URL);
    gente.then(function(){ if(_r && global.Gente3d) global.Gente3d.iniciar(); }).catch(function(){});
    var juegos = global.Juegos ? Promise.resolve() : cargarScript(JUEGOS_URL);
    juegos.then(function(){ if(_r && global.Juegos) global.Juegos.iniciar(); }).catch(function(){});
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
    if(global.Gente3d) global.Gente3d.detener();
    var jr = $('jgRuleta'); if(jr) jr.hidden = true;
    global.Recorrido.alCuadro3d = null;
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
    if(guardado && P().PERSONAJES.some(function(p){ return p.id === guardado; })){ _ls('td_modo', 'tienda'); montar(P().lookDe(guardado), P().limpiarApodo(apodo)); return; }
    var imgs = {};
    try{ imgs = miniaturas(); }catch(e){}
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

  async function preparar(){
    if(!global.THREE) await cargarScript(THREE_URL);
    T = global.THREE;
    return true;
  }

  function buscarCarta(codigo){
    var todas = [];
    _r.estantes.forEach(function(gr){ todas.push.apply(todas, gr.userData.cartas); });
    if(_r.mostrador) todas.push.apply(todas, _r.mostrador.userData.cartas);
    return todas.filter(function(c){ return c.userData.p.c === codigo; })[0] || null;
  }

  function posVista(){
    var c = _r.camara, yo = _r.yo;
    var dir = new T.Vector3(); c.getWorldDirection(dir);
    var der = new T.Vector3().crossVectors(dir, new T.Vector3(0, 1, 0)).normalize();
    var base = new T.Vector3(yo.x, 1.35, yo.y);
    var hacia = new T.Vector3().subVectors(c.position, base).setY(0).normalize();
    var ancho = global.innerWidth >= 900;
    return base.add(hacia.multiplyScalar(ancho ? 1.1 : 0.6)).add(der.multiplyScalar(ancho ? -0.75 : 0)).add(new T.Vector3(0, ancho ? 0 : 0.75, 0));
  }

  function verProducto(codigo){
    var d = global.Tienda.datos();
    var p = d && d.p.filter(function(x){ return x.c === codigo; })[0];
    if(!p || !_r){ global.Tienda.abrirProducto(codigo, true); return; }
    cerrarVista(true);
    var carta = buscarCarta(codigo);
    var geo = new T.PlaneGeometry(1, 1);
    var m = new T.Mesh(geo, new T.MeshBasicMaterial({color: col('blanco'), side: T.DoubleSide}));
    var borde = new T.Mesh(new T.PlaneGeometry(1.08, 1.08), new T.MeshBasicMaterial({color: col('t9'), side: T.DoubleSide}));
    borde.position.z = -0.005; m.add(borde);
    var desde = new T.Vector3(_r.yo.x, 1.2, _r.yo.y);
    if(carta){ carta.getWorldPosition(desde); carta.visible = false; }
    m.position.copy(desde); m.scale.setScalar(0.4);
    _r.escena.add(m);
    var url = (global.Tienda.foto && global.Tienda.foto(p.m || p.t, 1024)) || escU(p.m || p.t);
    if(url){ var l = new T.TextureLoader(); l.setCrossOrigin('anonymous'); l.load(url, function(tx){ tx.anisotropy = 8; m.material.map = tx; m.material.needsUpdate = true; }); }
    if(global.innerWidth < 900) m.visible = false;
    else { var t = texto(p.c, {fondo: token('blanco'), color: token('g9'), fuente: 40, alto: 256}); m.material.map = t.tex; m.material.needsUpdate = true; }
    _r.viendo = {p: p, mesh: m, carta: carta, desde: desde.clone(), t: 0, sale: false, cant: 1};
    _r.ruta = []; _r.animando++;
    if(_r.tira){ _r.tiraAntes = _r.tira; _r.tira = null; pintarTira(); }
    panelVista();
  }

  function panelVista(){
    var v = _r.viendo, capa = $('t3Capa');
    if(!v){ capa.innerHTML = ''; return; }
    var p = v.p;
    capa.innerHTML = '<aside class="t3-vista" role="dialog" aria-label="' + esc(p.n) + '"><button type="button" class="td-ico t3-vx" data-vcerrar aria-label="Volver al estante" title="Volver al estante"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" style="fill:none;stroke:currentColor;stroke-width:2"/></svg></button>' +
      (global.innerWidth < 900 && global.Tienda.imgHtml && (p.t || p.m) ? '<div class="t3-vfoto">' + global.Tienda.imgHtml(p, '', '80vw', 'decoding="async"', p.n, [384, 512, 640]) + '</div>' : '') +
      '<h2 class="td-nom">' + esc(p.n) + '</h2><div class="td-cod td-mono">' + esc(p.c) + '</div>' +
      '<div class="td-precio td-mono">' + (p.p ? soles(p.p) : 'Precio a consultar') + '</div><div class="td-disp">' + (p.s === 0 ? 'Consultar disponibilidad' : 'Disponible') + '</div>' +
      (global.Tienda.opinionesHtml ? global.Tienda.opinionesHtml() : '') + '<div id="t3Chips" class="td-chips"' + (p.x && global.Tienda.chipsHtml ? '>' + global.Tienda.chipsHtml(p) : ' hidden>') + '</div>' +
      (p.d || p.f ? '<details class="t3-ficha"' + (p.f ? ' id="t3Ficha"' : '') + '><summary>' + (p.f ? 'Ficha técnica' : 'Descripción') + '</summary>' + (p.d ? '<div class="td-texto">' + esc(p.d) + '</div>' : '') + '<div class="t3-fi"></div></details>' : '') +
      '<div class="t3-vfila"><div class="td-cant" role="group" aria-label="Cantidad"><button type="button" data-vcant="-1" aria-label="Menos" title="Menos">−</button><output id="t3Cant">' + v.cant + '</output><button type="button" data-vcant="1" aria-label="Más" title="Más">+</button></div>' +
      '<button type="button" class="td-pildora" data-vagregar>Agregar al carrito</button></div>' +
      '<div class="t3-vfila"><button type="button" class="td-pildora sec" data-vpreguntar>Preguntar a Delfi</button><button type="button" class="td-pildora sec" data-vcompartir>Compartir</button></div></aside>';
    var b = capa.querySelector('[data-vagregar]'); if(b) setTimeout(function(){ try{ b.focus({preventScroll: true}); }catch(e){} }, 60);
    var Td = global.Tienda;
    if(p.f && Td.fichaCompleta) Td.fichaCompleta(p).then(function(r){
      if(!r || !_r || !_r.viendo || _r.viendo.p !== p) return;
      var d = capa.querySelector('#t3Ficha .t3-fi'), ch = $('t3Chips'), cl = Td.datosClave(r.f);
      if(d) d.innerHTML = Td.fichaHtml(r.f, p, true);
      if(ch && ch.hidden && cl.length){ ch.innerHTML = '<ul class="tf-chips">' + cl.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>'; ch.hidden = false; }
    }, function(){});
  }

  function cerrarVista(inmediato){
    var v = _r && _r.viendo; if(!v) return;
    if(inmediato){ quitarVista(v); return; }
    v.sale = true; v.t = 0;
    $('t3Capa').innerHTML = '';
  }
  function quitarVista(v){
    _r.escena.remove(v.mesh);
    if(v.carta) v.carta.visible = true;
    if(_r.viendo === v){ _r.viendo = null; _r.animando = Math.max(0, _r.animando - 1); }
    $('t3Capa').innerHTML = '';
    if(_r.tiraAntes){ _r.tira = _r.tiraAntes; _r.tiraAntes = null; pintarTira(); }
  }

  function animarVista(dt){
    var v = _r.viendo; if(!v) return;
    v.t = Math.min(1, v.t + dt * (_reducido() ? 99 : 2.6));
    var e = 1 - Math.pow(1 - v.t, 3);
    if(v.vuela){
      var destino = v.vuela.clone();
      v.mesh.position.lerpVectors(v.ini, destino, e);
      v.mesh.scale.setScalar(0.9 * (1 - e) + 0.08);
      if(v.t >= 1){ var cod = v.p.c, n = v.cant; quitarVista(v); agregarBasico(cod, n); }
      return;
    }
    var meta = v.sale ? v.desde : posVista();
    var ini = v.sale ? (v.ini || posVista()) : v.desde;
    v.mesh.position.lerpVectors(ini, meta, e);
    var tope = global.innerWidth >= 900 ? 0.9 : 0.62;
    v.mesh.scale.setScalar(v.sale ? tope - (tope - 0.4) * e : 0.4 + (tope - 0.4) * e);
    v.mesh.lookAt(_r.camara.position);
    v.mesh.rotation.z = 0;
    if(!v.sale && v.t >= 1) v.ini = v.mesh.position.clone();
    if(v.sale && v.t >= 1) quitarVista(v);
  }

  function clickVista(e){
    var b = e.target.closest('button'); if(!b || !_r || !_r.viendo) return;
    var v = _r.viendo;
    if(b.hasAttribute('data-vcerrar')){ v.ini = v.mesh.position.clone(); return cerrarVista(); }
    if(b.hasAttribute('data-vcant')){ v.cant = Math.max(1, Math.min(999, v.cant + Number(b.getAttribute('data-vcant')))); var o = $('t3Cant'); if(o) o.textContent = v.cant; return; }
    if(b.hasAttribute('data-vagregar')){
      v.ini = v.mesh.position.clone();
      var dest = _r.carro3d ? _r.carro3d.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, 0.6, 0)) : new T.Vector3(_r.yo.x, 0.8, _r.yo.y);
      v.vuela = dest; v.t = 0;
      $('t3Capa').innerHTML = '';
      return;
    }
    if(b.hasAttribute('data-vpreguntar')){ if(global.Tienda.abrirAsesor) global.Tienda.abrirAsesor(v.p); return; }
    if(b.hasAttribute('data-vcompartir')){
      var url = global.location.origin + global.location.pathname + '?c=' + encodeURIComponent(global.Tienda._v.slug) + '&p=' + encodeURIComponent(v.p.c);
      if(global.navigator.share){ global.navigator.share({title: v.p.n, url: url}).catch(function(){}); return; }
      try{ global.navigator.clipboard.writeText(url).then(function(){ if(global.Tienda.toast) global.Tienda.toast('Link copiado'); }); }catch(er){}
    }
  }

  function agregarBasico(codigo, n){
    if(global.Tienda.agregarCodigo) global.Tienda.agregarCodigo(codigo, n || 1);
  }

  global.Recorrido = {fusionar: function(p, m){ return fusionar(p, m); }, calidad: function(){ return _r ? _r.calidad : 0; },
    verProducto: verProducto, cerrarVista: function(){ cerrarVista(true); },
    agregar: agregarBasico, abrirTira: function(cat){ var g = _r && _r.mapa.gondolas.filter(function(x){ return x.cat === cat; })[0]; if(g){ _r.tira = null; abrirTira(g); if(_r.tira) _r.tira.fija = true; } },
    es3d: true, soportaWebGL: soportaWebGL, preparar: preparar, entrada: entrada, montar: montar, salir: salir, irA: irA, irAProducto: irAProducto, irAGondola: irAGondola,
    estado: function(){ return _r ? _r.estado : null; }, interno: function(){ return _r; }, pedirCuadro: function(){ _quieto = 0; },
    guiar: function(codigo){ return guiar(codigo); }, alCarrito: function(l){ llenarCarro(l); }, PERSONAJES: global.Plano ? global.Plano.PERSONAJES : [], lookDe: function(id){ return P().lookDe(id); },
    personaje: function(look){ return personaje(look); }, animarPersonaje: animarPersonaje, etiqueta: function(t, o){ return etiqueta(t, o); }, texto: function(t, o){ return texto(t, o); },
    sombra: function(r){ return sombra(r); }, mat: function(n, x){ return mat(n, x); }, col: function(n){ return col(n); }, caja: function(w, h, d, m){ return caja(w, h, d, m); }, cargarScript: cargarScript, GLTF_URL: GLTF_URL, DELFI_GLB: DELFI_GLB
  };
})(window);
