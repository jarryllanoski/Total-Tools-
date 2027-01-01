(function(global){
  'use strict';

  var CERCA = 7, LEJOS = 14, MAX_VISIBLES = 24;

  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function $(id){ return global.document.getElementById(id); }

  function nivel(dist, orden){
    if(orden >= MAX_VISIBLES || dist > LEJOS) return 'oculto';
    return dist > CERCA ? 'silueta' : 'completo';
  }

  function ordenarPorCercania(otros, x, y){
    return (otros || []).map(function(o){ return {o: o, d: Math.hypot((o.x || 0) - x, (o.y || 0) - y)}; }).sort(function(a, b){ return a.d - b.d; });
  }

  var _g = null;

  function opacidad(grupo, a){
    grupo.traverse(function(m){
      if(!m.material || m.userData.sinOpacidad || m.material.map) return;
      m.material.transparent = a < 1; m.material.opacity = a; m.material.depthWrite = a >= 1;
    });
  }

  function crear(o){
    var R = global.Recorrido, T = global.THREE;
    var g = new T.Group();
    var pj = R.personaje(R.lookDe(o.look));
    g.add(pj);
    var nombre = R.etiqueta(o.apodo || 'Visitante', {fondo: R.col('g12').getStyle(), fuente: 26, alto: 46, escala: 0.0045});
    nombre.position.y = 1.55;
    nombre.material.userData = {};
    nombre.userData.sinOpacidad = true;
    g.add(nombre);
    var carro = new T.Group();
    var cesta = R.caja(0.4, 0.22, 0.3, R.mat('g9'));
    cesta.position.y = 0.45; carro.add(cesta);
    var asa = R.caja(0.04, 0.04, 0.34, R.mat('t9')); asa.position.set(-0.26, 0.66, 0); carro.add(asa);
    carro.position.set(0, 0, -0.65);
    g.add(carro);
    return {g: g, pj: pj, nombre: nombre, carro: carro, cuenta: null, look: o.look, apodo: o.apodo, nivel: '', ver: ''};
  }

  function actualizarCarro(v, o){
    var R = global.Recorrido, T = global.THREE;
    var clave = (o.carro || 0) + '|' + (o.ver || []).join(',');
    if(clave === v.ver) return;
    var antes = v.ver ? parseInt(v.ver, 10) || 0 : (o.carro || 0);
    v.ver = clave;
    if((o.carro || 0) > antes){ var mas = R.etiqueta('+' + ((o.carro || 0) - antes), {fondo: R.col('t9').getStyle(), fuente: 26, alto: 44, escala: 0.0045}); mas.position.y = 2.3; v.g.add(mas); var t0 = Date.now(); var sube = function(){ var f = (Date.now() - t0) / 1200; if(f >= 1 || !mas.parent){ v.g.remove(mas); return; } mas.position.y = 2.3 + f * 0.5; if(mas.material) { mas.material.transparent = true; mas.material.opacity = 1 - f; } global.requestAnimationFrame(sube); }; global.requestAnimationFrame(sube); }
    while(v.carro.children.length > 2) v.carro.remove(v.carro.children[2]);
    v.carro.visible = (o.carro || 0) > 0;
    if(!v.carro.visible) return;
    var e = R.etiqueta(String(o.carro), {fondo: R.col('t9').getStyle(), fuente: 26, alto: 44, escala: 0.0042});
    e.position.y = 0.9; v.carro.add(e);
    var d = global.Tienda.datos() || {p: []};
    (o.ver || []).forEach(function(c, i){
      var p = d.p.filter(function(q){ return q.c === c; })[0];
      if(!p || !/^https:\/\/firebasestorage\.googleapis\.com\//.test(p.t || '')) return;
      var m = new T.Mesh(new T.PlaneGeometry(0.16, 0.16), new T.MeshBasicMaterial({color: R.col('blanco')}));
      m.position.set(-0.12 + i * 0.12, 0.64, 0); m.rotation.y = Math.PI / 2;
      var l = new T.TextureLoader(); l.setCrossOrigin('anonymous'); l.load(p.t, function(tx){ m.material.map = tx; m.material.needsUpdate = true; });
      v.carro.add(m);
    });
  }

  function cuadro(dt){
    if(!_g) return;
    var r = global.Recorrido.interno(); if(!r) return;
    var est = r.estado, vivos = {};
    var lista = ordenarPorCercania(est.otros, r.yo.x - 0.5, r.yo.y - 0.5);
    r.otros3d = [];
    lista.forEach(function(x, i){
      var o = x.o;
      vivos[o.id] = 1;
      var v = _g.mapa[o.id];
      if(!v || v.look !== o.look){ if(v) r.escena.remove(v.g); v = _g.mapa[o.id] = crear(o); r.escena.add(v.g); }
      var nv = nivel(x.d, i);
      if(nv !== v.nivel){ v.nivel = nv; v.g.visible = nv !== 'oculto'; opacidad(v.pj, nv === 'silueta' ? 0.35 : 1); v.nombre.visible = nv === 'completo'; }
      var px = o.x + 0.5, pz = o.y + 0.5;
      var dx = px - v.g.position.x, dz = pz - v.g.position.z;
      if(Math.abs(dx) + Math.abs(dz) > 0.01) v.g.rotation.y = Math.atan2(dx, dz);
      v.g.position.set(px, 0, pz);
      global.Recorrido.animarPersonaje(v.pj, !!o.andando || Math.abs(dx) + Math.abs(dz) > 0.005, dt, false);
      actualizarCarro(v, o);
      v.carro.visible = v.carro.visible && nv === 'completo';
      r.otros3d.push({x: px, z: pz});
    });
    Object.keys(_g.mapa).forEach(function(id){ if(!vivos[id]){ r.escena.remove(_g.mapa[id].g); delete _g.mapa[id]; } });
    burbujas(r, lista);
  }

  function burbujas(r, lista){
    var capa = $('t3Burbujas'); if(!capa) return;
    var T = global.THREE, cam = r.camara, w = global.innerWidth, h = global.innerHeight;
    var items = [];
    var ahora = Date.now();
    if(r.estado.miMsg && ahora < (r.estado.miMsgHasta || 0)) items.push({id: 'yo', x: r.yo.x, z: r.yo.y, t: r.estado.miMsg, propio: true});
    lista.forEach(function(x){ var o = x.o; var v = _g.mapa[o.id]; if(o.msg && v && v.nivel === 'completo') items.push({id: o.id, x: o.x + 0.5, z: o.y + 0.5, t: o.msg}); });
    var usados = {};
    items.forEach(function(it){
      var p = new T.Vector3(it.x, 1.85, it.z).project(cam);
      var el = _g.burbujas[it.id];
      if(p.z > 1 || p.x < -1.2 || p.x > 1.2 || p.y < -1.2 || p.y > 1.2){ if(el) el.style.opacity = '0'; usados[it.id] = 1; return; }
      if(!el){ el = global.document.createElement('div'); el.className = 't3-burbuja'; capa.appendChild(el); _g.burbujas[it.id] = el; }
      if(el.dataset.t !== it.t){
        el.dataset.t = it.t;
        var reac = global.Sala && global.Sala.esReaccion(it.t);
        el.className = 't3-burbuja' + (it.propio ? ' yo' : '') + (reac ? ' reac' : '');
        el.innerHTML = reac ? global.Sala.ICONOS[it.t] : esc(it.t);
      }
      el.style.opacity = '1';
      el.style.transform = 'translate(' + Math.round((p.x + 1) / 2 * w) + 'px,' + Math.round((1 - p.y) / 2 * h) + 'px) translate(-50%,-100%)';
      usados[it.id] = 1;
    });
    Object.keys(_g.burbujas).forEach(function(id){ if(!usados[id]){ _g.burbujas[id].remove(); delete _g.burbujas[id]; } });
  }

  function iniciar(){
    _g = {mapa: {}, burbujas: {}};
    var cont = $('rcTienda');
    if(cont && !$('t3Burbujas')){ var c = global.document.createElement('div'); c.id = 't3Burbujas'; c.className = 't3-burbujas'; c.setAttribute('aria-hidden', 'true'); cont.appendChild(c); }
    var prev = global.Recorrido.alCuadro3d;
    global.Recorrido.alCuadro3d = function(dt, t){ if(prev) prev(dt, t); cuadro(dt); };
  }
  function detener(){ _g = null; }

  global.Gente3d = {iniciar: iniciar, detener: detener, nivel: nivel, ordenarPorCercania: ordenarPorCercania, CERCA: CERCA, LEJOS: LEJOS, MAX_VISIBLES: MAX_VISIBLES};
})(window);
