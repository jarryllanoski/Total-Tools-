(function(global){
  'use strict';

  var TW = 64, TH = 32, ALTO_GONDOLA = 46, ALTO_MOSTRADOR = 30, LARGO = 6, VEL = 3.4, MAX_POR_GONDOLA = 12;

  var PERSONAJES = [
    {id: 'maestro', n: 'Maestro de obra', piel: 'piel2', ropa: 'chaleco', gorro: 'casco'},
    {id: 'electricista', n: 'Electricista', piel: 'piel1', ropa: 'azul', gorro: 'gorra'},
    {id: 'carpintera', n: 'Carpintera', piel: 'piel3', ropa: 'madera', gorro: 'panuelo', pelo: 1},
    {id: 'ingeniero', n: 'Ingeniero', piel: 'piel4', ropa: 'teal', gorro: 'cascoBlanco'},
    {id: 'jardinera', n: 'Jardinera', piel: 'piel1', ropa: 'verde', gorro: 'sombrero', pelo: 1},
    {id: 'soldador', n: 'Soldador', piel: 'piel2', ropa: 'gris', gorro: 'careta'}
  ];

  function lookDe(id){ return PERSONAJES.filter(function(p){ return p.id === id; })[0] || PERSONAJES[0]; }

  var SALA = 'cliente/tienda-sala.js?v=2';
  function cargarSala(){
    if(global.Sala){ global.Sala.iniciar(); return; }
    var s = global.document.createElement('script');
    s.src = SALA; s.async = true;
    s.onload = function(){ if(global.Sala && _r) global.Sala.iniciar(); };
    global.document.head.appendChild(s);
  }

  function armarMapa(cats, productos){
    var lista = (cats || []).filter(function(c){ return (productos || []).some(function(p){ return p.k === c.id; }); });
    var filas = Math.max(1, Math.ceil(lista.length / 2));
    var W = 2 * LARGO + 7, H = 4 + filas * 3 + 6;
    var celdas = [];
    for(var y = 0; y < H; y++){ celdas.push([]); for(var x = 0; x < W; x++) celdas[y].push(0); }
    var objetos = [], gondolas = [];
    lista.forEach(function(c, i){
      var col = i % 2, fila = Math.floor(i / 2);
      var gx = 2 + col * (LARGO + 3), gy = 3 + fila * 3;
      var prods = (productos || []).filter(function(p){ return p.k === c.id; }).sort(function(a, b){ return (b.de || 0) - (a.de || 0) || (b.t ? 1 : 0) - (a.t ? 1 : 0); }).slice(0, MAX_POR_GONDOLA);
      var g = {cat: c.id, n: c.n, x: gx, y: gy, largo: LARGO, prods: prods, total: (productos || []).filter(function(p){ return p.k === c.id; }).length};
      gondolas.push(g);
      for(var k = 0; k < LARGO; k++){
        celdas[gy][gx + k] = 1;
        objetos.push({tipo: 'gondola', x: gx + k, y: gy, g: g, prods: prods.slice(k * 2, k * 2 + 2), letrero: k === 0});
      }
    });
    var fy = H - 4;
    var destacados = (productos || []).filter(function(p){ return p.de; }).slice(0, 6);
    if(!destacados.length) destacados = (productos || []).filter(function(p){ return p.t; }).slice(0, 6);
    for(var m = 0; m < 3; m++){ celdas[fy][2 + m] = 1; objetos.push({tipo: 'mostrador', x: 2 + m, y: fy, prods: destacados.slice(m * 2, m * 2 + 2), letrero: m === 0}); }
    for(var cj = 0; cj < 2; cj++){ celdas[fy][W - 4 + cj] = 1; objetos.push({tipo: 'caja', x: W - 4 + cj, y: fy, letrero: cj === 0}); }
    return {W: W, H: H, celdas: celdas, objetos: objetos, gondolas: gondolas, inicio: {x: Math.floor(W / 2), y: H - 1}, puerta: {x: Math.floor(W / 2), y: H - 1}, asesor: {x: 6, y: fy + 1}};
  }

  function libre(mapa, x, y){ return x >= 0 && y >= 0 && x < mapa.W && y < mapa.H && !mapa.celdas[y][x]; }

  function camino(mapa, a, b){
    var ax = Math.round(a.x), ay = Math.round(a.y), bx = Math.round(b.x), by = Math.round(b.y);
    if(!libre(mapa, bx, by) || !libre(mapa, ax, ay)) return null;
    if(ax === bx && ay === by) return [];
    var clave = function(x, y){ return y * mapa.W + x; };
    var abiertos = [{x: ax, y: ay, g: 0, f: Math.abs(bx - ax) + Math.abs(by - ay)}];
    var desde = {}, costo = {};
    costo[clave(ax, ay)] = 0;
    var vueltas = 0;
    while(abiertos.length && vueltas++ < 5000){
      abiertos.sort(function(p, q){ return p.f - q.f; });
      var cur = abiertos.shift();
      if(cur.x === bx && cur.y === by){
        var ruta = [], k = clave(bx, by);
        while(desde[k] !== undefined){ ruta.unshift({x: k % mapa.W, y: Math.floor(k / mapa.W)}); k = desde[k]; }
        return ruta;
      }
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function(d){
        var nx = cur.x + d[0], ny = cur.y + d[1];
        if(!libre(mapa, nx, ny)) return;
        var ng = cur.g + 1, kk = clave(nx, ny);
        if(costo[kk] !== undefined && costo[kk] <= ng) return;
        costo[kk] = ng; desde[kk] = clave(cur.x, cur.y);
        abiertos.push({x: nx, y: ny, g: ng, f: ng + Math.abs(bx - nx) + Math.abs(by - ny)});
      });
    }
    return null;
  }

  function junto(mapa, x, y, desde){
    var op = [[x, y + 1], [x, y - 1], [x + 1, y], [x - 1, y]].filter(function(p){ return libre(mapa, p[0], p[1]); });
    if(!op.length) return null;
    op.sort(function(p, q){ return (Math.abs(p[0] - desde.x) + Math.abs(p[1] - desde.y)) - (Math.abs(q[0] - desde.x) + Math.abs(q[1] - desde.y)); });
    return {x: op[0][0], y: op[0][1]};
  }

  function dondeEsta(mapa, codigo){
    for(var i = 0; i < mapa.objetos.length; i++){
      var o = mapa.objetos[i];
      if((o.prods || []).some(function(p){ return p.c === codigo; })) return o;
    }
    return null;
  }

  function iso(x, y){ return {x: (x - y) * TW / 2, y: (x + y) * TH / 2}; }
  function desdeIso(px, py){ return {x: (py / (TH / 2) + px / (TW / 2)) / 2, y: (py / (TH / 2) - px / (TW / 2)) / 2}; }

  function bajoGama(){
    var n = global.navigator || {};
    return (n.deviceMemory && n.deviceMemory <= 2) || (n.hardwareConcurrency && n.hardwareConcurrency <= 2) || !!(n.connection && n.connection.saveData);
  }

  var _r = null;
  function $(id){ return global.document.getElementById(id); }
  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _ls(k, v){ try{ if(v === undefined) return global.localStorage.getItem(k); global.localStorage.setItem(k, v); }catch(e){} return null; }
  function _reducido(){ try{ return global.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } }

  var _col = {};
  function color(nombre){
    if(_col[nombre]) return _col[nombre];
    var v = '';
    try{ v = global.getComputedStyle(global.document.documentElement).getPropertyValue('--' + nombre).trim(); }catch(e){}
    _col[nombre] = v || 'gray';
    return _col[nombre];
  }

  function dibujarPersonaje(cx, look, x, y, esc2, t, dir, andando){
    var e = esc2 || 1, bob = andando ? Math.abs(Math.sin(t * 10)) * 3 * e : Math.sin(t * 2) * 0.8 * e;
    var ropa = {chaleco: 'arte-chaleco', azul: 'arte-azul', madera: 'arte-madera', teal: 't9', verde: 'arte-verde', gris: 'arte-gris'}[look.ropa] || 't9';
    cx.save();
    cx.translate(x, y);
    if(dir < 0) cx.scale(-1, 1);
    cx.fillStyle = color('arte-sombra');
    cx.beginPath(); cx.ellipse(0, 0, 12 * e, 5 * e, 0, 0, Math.PI * 2); cx.fill();
    var pierna = andando ? Math.sin(t * 10) * 4 * e : 0;
    cx.fillStyle = color('g11');
    cx.fillRect(-6 * e + pierna * 0.3, -14 * e, 5 * e, 13 * e);
    cx.fillRect(1 * e - pierna * 0.3, -14 * e, 5 * e, 13 * e);
    cx.translate(0, -bob);
    cx.fillStyle = color(ropa);
    cx.beginPath(); cx.roundRect ? cx.roundRect(-9 * e, -34 * e, 18 * e, 22 * e, 6 * e) : cx.rect(-9 * e, -34 * e, 18 * e, 22 * e); cx.fill();
    if(look.ropa === 'chaleco'){ cx.fillStyle = color('arte-casco'); cx.fillRect(-9 * e, -26 * e, 18 * e, 3 * e); }
    cx.fillStyle = color('arte-' + look.piel);
    cx.beginPath(); cx.arc(0, -42 * e, 8.5 * e, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = color('g12');
    cx.fillRect(2.5 * e, -44 * e, 2 * e, 2.5 * e);
    if(look.pelo){ cx.fillStyle = color('arte-pelo'); cx.beginPath(); cx.arc(-3 * e, -40 * e, 7 * e, Math.PI * 0.5, Math.PI * 1.5); cx.fill(); }
    var g = look.gorro;
    if(g === 'casco' || g === 'cascoBlanco'){ cx.fillStyle = color(g === 'casco' ? 'arte-casco' : 'blanco'); cx.beginPath(); cx.arc(0, -45 * e, 9.5 * e, Math.PI, 0); cx.fill(); cx.fillRect(-11 * e, -46 * e, 22 * e, 3 * e); }
    else if(g === 'gorra'){ cx.fillStyle = color('arte-azul'); cx.beginPath(); cx.arc(0, -46 * e, 8.5 * e, Math.PI, 0); cx.fill(); cx.fillRect(0, -47 * e, 13 * e, 3 * e); }
    else if(g === 'panuelo'){ cx.fillStyle = color('arte-rojo'); cx.beginPath(); cx.arc(0, -46 * e, 8.8 * e, Math.PI, 0); cx.fill(); }
    else if(g === 'sombrero'){ cx.fillStyle = color('arte-verde'); cx.beginPath(); cx.ellipse(0, -47 * e, 14 * e, 3.5 * e, 0, 0, Math.PI * 2); cx.fill(); cx.fillRect(-7 * e, -55 * e, 14 * e, 8 * e); }
    else if(g === 'careta'){ cx.fillStyle = color('g8'); cx.fillRect(-2 * e, -51 * e, 12 * e, 16 * e); cx.fillStyle = color('g12'); cx.fillRect(3 * e, -46 * e, 6 * e, 3 * e); }
    else if(g === 'polo'){ cx.fillStyle = color('t9'); cx.beginPath(); cx.arc(0, -46 * e, 8.5 * e, Math.PI, 0); cx.fill(); }
    cx.restore();
  }

  function _poli(cx, puntos, relleno){ cx.beginPath(); cx.moveTo(puntos[0][0], puntos[0][1]); for(var i = 1; i < puntos.length; i++) cx.lineTo(puntos[i][0], puntos[i][1]); cx.closePath(); cx.fillStyle = relleno; cx.fill(); }

  function caja(cx, x, y, alto, arriba, izq, der){
    var a = iso(x, y), b = iso(x + 1, y), c = iso(x + 1, y + 1), d = iso(x, y + 1);
    _poli(cx, [[d.x, d.y], [c.x, c.y], [c.x, c.y - alto], [d.x, d.y - alto]], izq);
    _poli(cx, [[b.x, b.y], [c.x, c.y], [c.x, c.y - alto], [b.x, b.y - alto]], der);
    _poli(cx, [[a.x, a.y - alto], [b.x, b.y - alto], [c.x, c.y - alto], [d.x, d.y - alto]], arriba);
  }

  var _imgs = {};
  function imagen(url){
    if(!url) return null;
    if(_imgs[url]) return _imgs[url];
    var im = new global.Image();
    im.decoding = 'async';
    im.onload = function(){ pedirCuadro(); };
    im.src = url;
    _imgs[url] = im;
    return im;
  }

  function pedirCuadro(){ if(_r && !_r.cuadro) _r.cuadro = global.requestAnimationFrame(cuadro); }

  function cuadro(ts){
    if(!_r) return;
    _r.cuadro = 0;
    var t = ts / 1000, dt = Math.min(0.05, _r.ult ? t - _r.ult : 0);
    _r.ult = t;
    mover(dt);
    var cv = _r.cv, cx = _r.cx, dpr = _r.dpr, z = _r.zoom;
    var w = cv.width / dpr, h = cv.height / dpr;
    var pj = iso(_r.yo.x + 0.5, _r.yo.y + 0.5);
    var objX = pj.x * z - w / 2, objY = pj.y * z - h * 0.55;
    if(_r.libreCam){ objX = _r.cam.x; objY = _r.cam.y; }
    _r.cam.x += (objX - _r.cam.x) * (_reducido() ? 1 : Math.min(1, dt * 6 || 1));
    _r.cam.y += (objY - _r.cam.y) * (_reducido() ? 1 : Math.min(1, dt * 6 || 1));
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.fillStyle = color('g1');
    cx.fillRect(0, 0, w, h);
    cx.setTransform(dpr * z, 0, 0, dpr * z, -_r.cam.x * dpr, -_r.cam.y * dpr);
    dibujarEscena(cx, t);
    var sigue = _r.ruta.length || Math.abs(objX - _r.cam.x) > 0.5 || Math.abs(objY - _r.cam.y) > 0.5 || (_r.otros || []).some(function(o){ return o.andando || o.msg || Math.abs(o.tx - o.x) + Math.abs(o.ty - o.y) > 0.01; }) || (_r.npc && (_r.npc.anim || _r.npc.msg)) || _r.miMsg;
    if(sigue && !global.document.hidden) pedirCuadro();
  }

  function dibujarEscena(cx, t){
    var m = _r.mapa;
    for(var y = 0; y < m.H; y++){
      for(var x = 0; x < m.W; x++){
        var a = iso(x, y), b = iso(x + 1, y), c = iso(x + 1, y + 1), d = iso(x, y + 1);
        _poli(cx, [[a.x, a.y], [b.x, b.y], [c.x, c.y], [d.x, d.y]], (x + y) % 2 ? color('g2') : color('g3'));
      }
    }
    var p0 = iso(0, 0), pW = iso(m.W, 0), pH = iso(0, m.H), alto = 120;
    _poli(cx, [[p0.x, p0.y], [pW.x, pW.y], [pW.x, pW.y - alto], [p0.x, p0.y - alto]], color('g4'));
    _poli(cx, [[p0.x, p0.y], [pH.x, pH.y], [pH.x, pH.y - alto], [p0.x, p0.y - alto]], color('g5'));
    var cart = iso(m.W / 2, 0.02);
    cx.fillStyle = color('g12'); cx.font = '800 22px system-ui,sans-serif'; cx.textAlign = 'center';
    cx.save(); cx.translate(cart.x, cart.y - 70); cx.transform(1, 0.5, 0, 1, 0, 0); cx.fillText(String(_r.nombre || 'TOTAL TOOLS').toUpperCase(), 0, 0); cx.restore();
    var puerta = iso(m.puerta.x + 0.5, m.puerta.y + 0.9);
    cx.fillStyle = color('t3'); cx.beginPath(); cx.ellipse(puerta.x, puerta.y - 6, 40, 14, 0, 0, Math.PI * 2); cx.fill();
    var cosas = m.objetos.map(function(o){ return {k: o.x + o.y + 1, o: o}; });
    cosas.push({k: _r.yo.x + _r.yo.y + 1.001, yo: true});
    (_r.otros || []).forEach(function(p){ cosas.push({k: p.x + p.y + 1.0005, otro: p}); });
    if(_r.npc) cosas.push({k: _r.npc.x + _r.npc.y + 1.0007, npc: _r.npc});
    cosas.sort(function(p, q){ return p.k - q.k; });
    _r.hits = [];
    cosas.forEach(function(c){
      if(c.yo){ var pp = iso(_r.yo.x + 0.5, _r.yo.y + 0.5); dibujarPersonaje(cx, _r.look, pp.x, pp.y, 1, t, _r.yo.dir, !!_r.ruta.length); _etiqueta(cx, pp.x, pp.y - 64, _r.apodo || 'Tú', true); if(_r.miMsg) _burbuja(cx, pp.x, pp.y - 82, _r.miMsg); return; }
      if(c.otro){ var po = iso(c.otro.x + 0.5, c.otro.y + 0.5); dibujarPersonaje(cx, lookDe(c.otro.look), po.x, po.y, 1, t, c.otro.dir || 1, !!c.otro.andando); _etiqueta(cx, po.x, po.y - 64, c.otro.apodo, false); if(c.otro.msg) _burbuja(cx, po.x, po.y - 82, c.otro.msg); return; }
      if(c.npc){ dibujarNpc(cx, c.npc, iso(c.npc.x + 0.5, c.npc.y + 0.5), t); return; }
      dibujarObjeto(cx, c.o, t);
    });
  }

  function _etiqueta(cx, x, y, txt, propio){
    cx.font = '700 11px system-ui,sans-serif'; cx.textAlign = 'center';
    var w = Math.min(120, cx.measureText(txt).width + 12);
    cx.fillStyle = propio ? color('t9') : color('g12');
    cx.beginPath(); cx.roundRect ? cx.roundRect(x - w / 2, y - 10, w, 16, 8) : cx.rect(x - w / 2, y - 10, w, 16); cx.fill();
    cx.fillStyle = color('blanco'); cx.fillText(String(txt).slice(0, 16), x, y + 2);
  }

  function _burbuja(cx, x, y, txt){
    cx.font = '600 12px system-ui,sans-serif'; cx.textAlign = 'center';
    var t = String(txt).slice(0, 60), w = Math.min(220, cx.measureText(t).width + 16);
    cx.fillStyle = color('blanco'); cx.strokeStyle = color('g7');
    cx.beginPath(); cx.roundRect ? cx.roundRect(x - w / 2, y - 22, w, 24, 10) : cx.rect(x - w / 2, y - 22, w, 24); cx.fill(); cx.stroke();
    cx.fillStyle = color('g12'); cx.fillText(t, x, y - 6);
  }

  function dibujarObjeto(cx, o, t){
    var alto = o.tipo === 'gondola' ? ALTO_GONDOLA : ALTO_MOSTRADOR;
    var sa = iso(o.x + 0.25, o.y + 0.25), sb = iso(o.x + 1.25, o.y + 0.25), sc = iso(o.x + 1.25, o.y + 1.25), sd = iso(o.x + 0.25, o.y + 1.25);
    _poli(cx, [[sa.x, sa.y], [sb.x, sb.y], [sc.x, sc.y], [sd.x, sd.y]], color('arte-sombra'));
    if(o.tipo === 'gondola'){
      caja(cx, o.x, o.y, alto, color('g3'), color('g7'), color('g8'));
      var d0 = iso(o.x, o.y + 1), c0 = iso(o.x + 1, o.y + 1), b0 = iso(o.x + 1, o.y);
      cx.strokeStyle = color('g9'); cx.lineWidth = 1;
      [alto / 3, alto * 2 / 3].forEach(function(hh){ cx.beginPath(); cx.moveTo(d0.x, d0.y - hh); cx.lineTo(c0.x, c0.y - hh); cx.lineTo(b0.x, b0.y - hh); cx.stroke(); });
    }
    else if(o.tipo === 'mostrador') caja(cx, o.x, o.y, alto, color('arte-madera'), color('t8'), color('t9'));
    else caja(cx, o.x, o.y, alto, color('g12'), color('g10'), color('g11'));
    var base = iso(o.x + 0.5, o.y + 0.5);
    (o.prods || []).forEach(function(p, i){
      var desp = (o.prods.length === 2 ? (i ? 0.22 : -0.22) : 0);
      var pt = iso(o.x + 0.5 + desp, o.y + 0.5 - desp);
      var lado = 40, px = pt.x - lado / 2, py = pt.y - alto - lado + 6;
      var foco = _r.foco === p.c;
      if(foco){
        var gr = cx.createRadialGradient(pt.x, py + lado / 2, 2, pt.x, py + lado / 2, 34);
        gr.addColorStop(0, color('t8')); gr.addColorStop(1, 'transparent');
        cx.fillStyle = gr; cx.fillRect(pt.x - 40, py - 20, 80, 80);
      }
      var im = imagen(p.t);
      cx.fillStyle = color('arte-sombra'); cx.fillRect(px + 3, py + 3, lado, lado);
      if(im && im.complete && im.naturalWidth){ cx.fillStyle = color('blanco'); cx.fillRect(px, py, lado, lado); cx.drawImage(im, px + 2, py + 2, lado - 4, lado - 4); }
      else { cx.fillStyle = color('blanco'); cx.fillRect(px, py, lado, lado); cx.fillStyle = color('g9'); cx.font = '700 7px ui-monospace,monospace'; cx.textAlign = 'center'; cx.fillText(p.c.slice(0, 8), pt.x, py + lado / 2 + 3); }
      _r.hits.push({x: px, y: py, w: lado, h: lado, p: p, o: o});
    });
    if(o.tipo === 'caja') _r.hits.push({x: base.x - 30, y: base.y - alto - 16, w: 60, h: alto + 30, caja: true, o: o});
    if(o.letrero){
      var txt = o.tipo === 'gondola' ? o.g.n : o.tipo === 'mostrador' ? 'Destacados' : 'Caja';
      cx.font = '800 11px system-ui,sans-serif'; cx.textAlign = 'center';
      var w = cx.measureText(txt.toUpperCase()).width + 16, ly = base.y - alto - 48;
      cx.fillStyle = o.tipo === 'caja' ? color('g12') : color('t9');
      cx.fillRect(base.x - w / 2, ly - 12, w, 18);
      cx.fillStyle = color('blanco'); cx.fillText(txt.toUpperCase(), base.x, ly + 1);
      if(o.tipo === 'gondola') _r.hits.push({x: base.x - w / 2, y: ly - 12, w: w, h: 18, gondola: o.g, o: o});
    }
  }

  function moverNpc(dt){
    var n = _r.npc;
    if(!n || !n.ruta.length){ if(n) n.anim = false; return; }
    n.anim = true;
    var s = n.ruta[0], dx = s.x - n.x, dy = s.y - n.y, dist = Math.sqrt(dx * dx + dy * dy), paso = VEL * 1.1 * dt;
    if(_reducido()){ var fin = n.ruta[n.ruta.length - 1]; n.x = fin.x; n.y = fin.y; n.ruta = []; return; }
    if(dist <= paso){ n.x = s.x; n.y = s.y; n.ruta.shift(); } else { n.x += dx / dist * paso; n.y += dy / dist * paso; }
    if(dx - dy > 0.01) n.dir = 1; else if(dx - dy < -0.01) n.dir = -1;
  }

  function guiar(codigo){
    if(!_r) return false;
    var o = dondeEsta(_r.mapa, codigo);
    if(!o) return false;
    var n = _r.npc, desde = {x: Math.round(n.x), y: Math.round(n.y)};
    var a = junto(_r.mapa, o.x, o.y, desde);
    if(!a) return false;
    _r.mapa.celdas[a.y][a.x] = 2;
    var b = junto(_r.mapa, o.x, o.y, _r.yo) || junto(_r.mapa, a.x, a.y, _r.yo);
    _r.mapa.celdas[a.y][a.x] = 0;
    var rn = camino(_r.mapa, desde, a);
    if(rn) n.ruta = rn;
    n.msg = '¡Sígueme!';
    _r.foco = codigo;
    var ok = b ? irA(b.x, b.y, function(){
      n.msg = 'Aquí está';
      setTimeout(function(){ global.Tienda.abrirProducto(codigo, true); }, _reducido() ? 0 : 300);
      setTimeout(function(){ if(!_r || !_r.npc) return; _r.npc.msg = ''; var vuelta = camino(_r.mapa, {x: Math.round(_r.npc.x), y: Math.round(_r.npc.y)}, _r.npc.casa); if(vuelta) _r.npc.ruta = vuelta; pedirCuadro(); }, 4000);
    }) : false;
    pedirCuadro();
    return ok || !!rn;
  }

  var _toby = null;
  function dibujarNpc(cx, n, p, t){
    if(!_toby){ _toby = new global.Image(); _toby.onload = pedirCuadro; _toby.src = 'narrador/toby.webp?v=1'; }
    cx.fillStyle = color('arte-sombra'); cx.beginPath(); cx.ellipse(p.x, p.y, 14, 6, 0, 0, Math.PI * 2); cx.fill();
    var bob = n.anim ? Math.abs(Math.sin(t * 9)) * 3 : 0;
    if(_toby.complete && _toby.naturalWidth){
      var h = 64, w = h * _toby.naturalWidth / _toby.naturalHeight;
      cx.save(); cx.translate(p.x, p.y - bob); if(n.dir < 0) cx.scale(-1, 1); cx.drawImage(_toby, -w / 2, -h, w, h); cx.restore();
    } else dibujarPersonaje(cx, {piel: 'piel2', ropa: 'teal', gorro: 'polo'}, p.x, p.y, 1, t, n.dir, n.anim);
    _etiqueta(cx, p.x, p.y - 74, 'Toby · asesor', true);
    if(n.msg) _burbuja(cx, p.x, p.y - 90, n.msg);
    _r.hits.push({x: p.x - 24, y: p.y - 70, w: 48, h: 72, npc: true});
  }

  function mover(dt){
    moverNpc(dt);
    if(global.Recorrido.alCuadro) global.Recorrido.alCuadro(dt);
    var yo = _r.yo;
    if(!_r.ruta.length) return;
    var s = _r.ruta[0], dx = s.x - yo.x, dy = s.y - yo.y, dist = Math.sqrt(dx * dx + dy * dy);
    var paso = VEL * dt;
    if(_reducido()){ var fin = _r.ruta[_r.ruta.length - 1]; yo.x = fin.x; yo.y = fin.y; _r.ruta = []; llegar(); return; }
    if(dist <= paso){ yo.x = s.x; yo.y = s.y; _r.ruta.shift(); if(!_r.ruta.length) llegar(); }
    else { yo.x += dx / dist * paso; yo.y += dy / dist * paso; }
    if(dx - dy > 0.01) yo.dir = 1; else if(dx - dy < -0.01) yo.dir = -1;
    if(global.Recorrido.alMoverme) global.Recorrido.alMoverme(yo);
  }

  function llegar(){
    var al = _r.alLlegar; _r.alLlegar = null;
    if(typeof al === 'function') al();
  }

  function irA(x, y, alLlegar){
    var r = camino(_r.mapa, {x: Math.round(_r.yo.x), y: Math.round(_r.yo.y)}, {x: x, y: y});
    if(!r) return false;
    _r.libreCam = false;
    _r.ruta = r; _r.alLlegar = alLlegar || null;
    if(!r.length) llegar();
    pedirCuadro();
    return true;
  }

  function irAProducto(codigo, abrir){
    var o = dondeEsta(_r.mapa, codigo);
    if(!o) return false;
    var j = junto(_r.mapa, o.x, o.y, _r.yo);
    if(!j) return false;
    _r.foco = codigo;
    return irA(j.x, j.y, function(){ if(abrir !== false) setTimeout(function(){ global.Tienda.abrirProducto(codigo, true); }, _reducido() ? 0 : 250); });
  }

  function irAGondola(cat){
    var g = _r.mapa.gondolas.filter(function(x){ return x.cat === cat; })[0];
    if(!g) return false;
    var j = junto(_r.mapa, g.x + 2, g.y, _r.yo);
    return j ? irA(j.x, j.y) : false;
  }

  function _punto(e){
    var r = _r.cv.getBoundingClientRect();
    return {x: (e.clientX - r.left + _r.cam.x) / _r.zoom, y: (e.clientY - r.top + _r.cam.y) / _r.zoom};
  }

  function tocar(e){
    var p = _punto(e);
    for(var i = _r.hits.length - 1; i >= 0; i--){
      var h = _r.hits[i];
      if(p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h){
        if(h.npc){ if(global.Tienda.abrirAsesor) global.Tienda.abrirAsesor(null); return; }
        if(h.p) return irAProducto(h.p.c);
        if(h.caja){ var j = junto(_r.mapa, h.o.x, h.o.y, _r.yo); return irA(j.x, j.y, function(){ if(global.Tienda.abrirCarrito) global.Tienda.abrirCarrito(); }); }
        if(h.gondola) return irAGondola(h.gondola.cat);
      }
    }
    var g = desdeIso(p.x, p.y);
    var gx = Math.floor(g.x), gy = Math.floor(g.y);
    if(libre(_r.mapa, gx, gy)){ _r.foco = ''; irA(gx, gy); }
  }

  function _ajustar(){
    if(!_r) return;
    var dpr = Math.min(2, global.devicePixelRatio || 1);
    var w = global.innerWidth, h = global.innerHeight;
    _r.cv.width = Math.round(w * dpr); _r.cv.height = Math.round(h * dpr);
    _r.cv.style.width = w + 'px'; _r.cv.style.height = h + 'px';
    _r.dpr = dpr;
    _r.zoom = _r.zoomManual || (w < 600 ? 1 : w < 1100 ? 1.25 : 1.4);
    pedirCuadro();
  }

  function pasillosHtml(){
    return '<div class="rc-pas" role="menu">' + _r.mapa.gondolas.map(function(g){ return '<button type="button" role="menuitem" data-pasillo="' + esc(g.cat) + '">' + esc(g.n) + '<small>' + g.total + '</small></button>'; }).join('') + '</div>';
  }

  function montar(look, apodo){
    var d = global.Tienda.datos();
    if(!d) return;
    var cont = $('rcTienda');
    if(!cont){ cont = global.document.createElement('div'); cont.id = 'rcTienda'; cont.className = 'rc-tienda'; global.document.body.appendChild(cont); }
    cont.innerHTML = '<canvas id="rcLienzo" class="rc-lienzo" role="img" aria-label="Tienda: toca un producto para ir hasta él"></canvas>' +
      '<div class="rc-hud"><button type="button" class="rc-b" data-salir aria-label="Ver como catálogo" title="Ver como catálogo"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/></svg></button>' +
      '<button type="button" class="rc-b rc-largo" data-pasillos aria-expanded="false">Pasillos</button><button type="button" class="rc-b rc-largo" data-asesor>Preguntar</button><span class="rc-esp"></span>' +
      '<button type="button" class="rc-b" data-zoom="1" aria-label="Acercar" title="Acercar">+</button><button type="button" class="rc-b" data-zoom="-1" aria-label="Alejar" title="Alejar">−</button>' +
      '<button type="button" class="rc-b" data-carrito aria-label="Carrito" title="Carrito"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.4 11h11.2L21 7H6.2"/><circle cx="9.5" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/></svg></button></div>' +
      '<div id="rcPas" class="rc-pas-c" hidden></div><div id="rcExtra"></div>';
    cont.hidden = false;
    global.document.body.classList.add('rc-dentro');
    var mapa = armarMapa(d.cats, d.p);
    _r = {cv: $('rcLienzo'), cx: null, mapa: mapa, yo: {x: mapa.inicio.x, y: mapa.inicio.y, dir: -1}, ruta: [], cam: {x: 0, y: 0}, zoom: 1, dpr: 1, look: look, apodo: apodo, nombre: d.nombre, hits: [], foco: '', otros: [], cuadro: 0, ult: 0};
    _r.cx = _r.cv.getContext('2d');
    _r.npc = {x: mapa.asesor.x, y: mapa.asesor.y, casa: {x: mapa.asesor.x, y: mapa.asesor.y}, dir: 1, ruta: [], anim: false};
    var p0 = iso(mapa.inicio.x + 0.5, mapa.inicio.y + 0.5);
    _ajustar();
    _r.cam = {x: p0.x * _r.zoom - global.innerWidth / 2, y: p0.y * _r.zoom - global.innerHeight * 0.55};
    var arr = null;
    _r.cv.addEventListener('pointerdown', function(e){ arr = {x: e.clientX, y: e.clientY, cx: _r.cam.x, cy: _r.cam.y, mov: false}; try{ _r.cv.setPointerCapture(e.pointerId); }catch(er){} });
    _r.cv.addEventListener('pointermove', function(e){
      if(!arr){ var p = _punto(e); var sobre = ''; for(var i = _r.hits.length - 1; i >= 0; i--){ var h = _r.hits[i]; if(h.p && p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h){ sobre = h.p.c; break; } } _r.cv.style.cursor = sobre ? 'pointer' : 'default'; if(sobre !== _r.hover){ _r.hover = sobre; _r.foco = sobre || (_r.ruta.length ? _r.foco : ''); pedirCuadro(); } return; }
      var dx = e.clientX - arr.x, dy = e.clientY - arr.y;
      if(Math.abs(dx) + Math.abs(dy) > 8){ arr.mov = true; _r.libreCam = true; _r.cam.x = arr.cx - dx; _r.cam.y = arr.cy - dy; pedirCuadro(); }
    });
    _r.cv.addEventListener('pointerup', function(e){ var a = arr; arr = null; if(a && !a.mov) tocar(e); });
    _r.cv.addEventListener('wheel', function(e){ e.preventDefault(); zoom(e.deltaY < 0 ? 1 : -1); }, {passive: false});
    cont.addEventListener('click', _clickHud);
    global.addEventListener('resize', _ajustar);
    global.document.addEventListener('keydown', _tecla);
    global.document.addEventListener('visibilitychange', pedirCuadro);
    if(global.Recorrido.alMontar) global.Recorrido.alMontar(_r);
    cargarSala();
    pedirCuadro();
  }

  function zoom(d){ _r.zoomManual = Math.max(0.6, Math.min(2.2, (_r.zoomManual || _r.zoom) + d * 0.2)); _r.libreCam = false; _ajustar(); }

  function _tecla(e){
    if(!_r || $('rcTienda').hidden) return;
    if(e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    var t = global.document.getElementById('tdProducto');
    if(t && !t.hidden) return;
    var d = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0]}[e.key];
    if(!d) return;
    e.preventDefault();
    var x = Math.round(_r.yo.x) + d[0], y = Math.round(_r.yo.y) + d[1];
    if(libre(_r.mapa, x, y)) irA(x, y);
  }

  function _clickHud(e){
    var b = e.target.closest('button'); if(!b) return;
    if(b.hasAttribute('data-salir')) return salir();
    if(b.hasAttribute('data-carrito')){ if(global.Tienda.abrirCarrito) global.Tienda.abrirCarrito(); return; }
    if(b.hasAttribute('data-asesor')){ if(global.Tienda.abrirAsesor) global.Tienda.abrirAsesor(null); return; }
    if(b.hasAttribute('data-zoom')) return zoom(Number(b.getAttribute('data-zoom')));
    if(b.hasAttribute('data-pasillos')){ var p = $('rcPas'); p.innerHTML = pasillosHtml(); p.hidden = !p.hidden; b.setAttribute('aria-expanded', String(!p.hidden)); return; }
    if(b.hasAttribute('data-pasillo')){ $('rcPas').hidden = true; irAGondola(b.getAttribute('data-pasillo')); return; }
  }

  function salir(){
    _ls('td_modo', 'catalogo');
    var c = $('rcTienda'); if(c){ c.hidden = true; }
    global.document.body.classList.remove('rc-dentro');
    global.removeEventListener('resize', _ajustar);
    global.document.removeEventListener('keydown', _tecla);
    if(global.Recorrido.alSalir) global.Recorrido.alSalir();
    if(_r && _r.cuadro) global.cancelAnimationFrame(_r.cuadro);
    _r = null;
  }

  function _miniatura(look){
    var cv = global.document.createElement('canvas');
    cv.width = 120; cv.height = 140;
    var cx = cv.getContext('2d');
    cx.scale(2, 2);
    dibujarPersonaje(cx, look, 30, 64, 1, 0, 1, false);
    return cv.toDataURL('image/png');
  }

  function entrada(){
    var d = global.Tienda.datos();
    if(!d) return;
    var guardado = _ls('td_pj') || '', apodo = _ls('td_apodo') || '';
    var e = $('rcPuerta');
    if(!e){ e = global.document.createElement('div'); e.id = 'rcPuerta'; e.className = 'rc-puerta'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', 'Entrada a la tienda'); global.document.body.appendChild(e); }
    e.innerHTML = '<div class="rc-hoja izq" aria-hidden="true"></div><div class="rc-hoja der" aria-hidden="true"></div>' +
      '<div class="rc-elige"><div class="rc-letrero">' + esc(d.nombre) + '</div><p class="rc-sub">Elige tu personaje y entra a la tienda</p>' +
      '<div class="rc-pjs" role="radiogroup" aria-label="Personaje">' + PERSONAJES.map(function(p){ return '<button type="button" class="rc-pj" role="radio" data-pj="' + p.id + '" aria-checked="' + (p.id === (guardado || 'maestro')) + '" aria-label="' + esc(p.n) + '"><img src="' + _miniatura(p) + '" alt=""><span>' + esc(p.n) + '</span></button>'; }).join('') + '</div>' +
      '<label class="rc-apodo">Tu apodo (opcional)<input id="rcApodo" maxlength="16" autocomplete="off" value="' + esc(apodo) + '" placeholder="Ej. Maestro Juan"></label>' +
      '<button type="button" class="td-pildora" data-entrar>Entrar</button><button type="button" class="rc-solo" data-catalogo>Prefiero ver el catálogo</button></div>';
    e.hidden = false;
    e.classList.remove('abre');
    var sel = guardado || 'maestro';
    e.onclick = function(ev){
      var b = ev.target.closest('button'); if(!b) return;
      if(b.hasAttribute('data-pj')){ sel = b.getAttribute('data-pj'); Array.prototype.forEach.call(e.querySelectorAll('[data-pj]'), function(x){ x.setAttribute('aria-checked', String(x === b)); }); return; }
      if(b.hasAttribute('data-catalogo')){ _ls('td_modo', 'catalogo'); e.hidden = true; return; }
      if(b.hasAttribute('data-entrar')){
        var ap = limpiarApodo(($('rcApodo') || {}).value);
        _ls('td_pj', sel); _ls('td_apodo', ap); _ls('td_modo', 'tienda');
        var look = PERSONAJES.filter(function(p){ return p.id === sel; })[0] || PERSONAJES[0];
        montar(look, ap);
        e.classList.add('abre');
        setTimeout(function(){ e.hidden = true; e.classList.remove('abre'); }, _reducido() ? 0 : 1100);
      }
    };
    var b0 = e.querySelector('[data-entrar]'); if(b0) b0.focus();
  }

  function limpiarApodo(t){ return String(t || '').replace(/[^\p{L}\p{N} ._-]+/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16); }

  global.Recorrido = {armarMapa: armarMapa, lookDe: lookDe, camino: camino, junto: junto, libre: libre, dondeEsta: dondeEsta, iso: iso, desdeIso: desdeIso, limpiarApodo: limpiarApodo, bajoGama: bajoGama, PERSONAJES: PERSONAJES,
    entrada: entrada, montar: montar, salir: salir, irAProducto: irAProducto, irAGondola: irAGondola, guiar: guiar, irA: irA, dibujarPersonaje: dibujarPersonaje, estado: function(){ return _r; }, pedirCuadro: pedirCuadro};
})(window);
