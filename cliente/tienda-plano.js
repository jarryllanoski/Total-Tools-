(function(global){
  'use strict';

  var LARGO = 10, ESTANTES = 3, ORDEN_EST = [1, 2, 0], ZONAS = ['taller', 'electricidad', 'soldadura', 'jardin'], POR_CARA = LARGO * ESTANTES, POR_GONDOLA = POR_CARA * 2, MAX_GONDOLAS_CAT = 3, PASO = 4, CRUCE = 4, AL_FINAL = ['accesorios', 'seguridad'];

  var PERSONAJES = [
    {id: 'maestro', n: 'Maestro de obra', piel: 'piel2', ropa: 'chaleco', gorro: 'casco'},
    {id: 'electricista', n: 'Electricista', piel: 'piel1', ropa: 'azul', gorro: 'gorra'},
    {id: 'carpintera', n: 'Carpintera', piel: 'piel3', ropa: 'madera', gorro: 'panuelo', pelo: 1},
    {id: 'ingeniero', n: 'Ingeniero', piel: 'piel4', ropa: 'teal', gorro: 'cascoBlanco'},
    {id: 'jardinera', n: 'Jardinera', piel: 'piel1', ropa: 'verde', gorro: 'sombrero', pelo: 1},
    {id: 'soldador', n: 'Soldador', piel: 'piel2', ropa: 'gris', gorro: 'careta'}
  ];

  function lookDe(id){ return PERSONAJES.filter(function(p){ return p.id === id; })[0] || PERSONAJES[0]; }

  function limpiarApodo(t){ return String(t || '').replace(/[^\p{L}\p{N} ._-]+/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16); }

  function zona(c){
    var t = String((c.id || '') + ' ' + (c.n || '')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return /jardin|riego|poda|fumig|huerto/.test(t) ? 'jardin' : /sold/.test(t) ? 'soldadura' : /electric|inalambr|ilumin|cable|bateri/.test(t) ? 'electricidad' : 'taller';
  }

  function ordenar(lista){
    return lista.slice().sort(function(a, b){ return (b.de || 0) - (a.de || 0) || (b.t ? 1 : 0) - (a.t ? 1 : 0); });
  }

  function armarPlano(cats, productos){
    var prods = productos || [];
    var porCat = {};
    prods.forEach(function(p){ (porCat[p.k] = porCat[p.k] || []).push(p); });
    var piezas = [];
    (cats || []).forEach(function(c){
      var l = porCat[c.id];
      if(!l || !l.length) return;
      var o = ordenar(l);
      var partes = Math.min(MAX_GONDOLAS_CAT, Math.ceil(o.length / POR_GONDOLA));
      for(var i = 0; i < partes; i++) piezas.push({cat: c.id, n: c.n, zona: zona(c), parte: i + 1, partes: partes, total: o.length, prods: o.slice(i * POR_GONDOLA, (i + 1) * POR_GONDOLA)});
    });
    var rango = []; piezas.forEach(function(p){ if(AL_FINAL.indexOf(p.cat) < 0 && rango.indexOf(p.zona) < 0) rango.push(p.zona); });
    piezas = piezas.filter(function(p){ return AL_FINAL.indexOf(p.cat) < 0; }).map(function(p, i){ return [p, i]; }).sort(function(a, b){ return rango.indexOf(a[0].zona) - rango.indexOf(b[0].zona) || a[1] - b[1]; }).map(function(x){ return x[0]; }).concat(piezas.filter(function(p){ return AL_FINAL.indexOf(p.cat) >= 0; }).sort(function(a, b){ return AL_FINAL.indexOf(b.cat) - AL_FINAL.indexOf(a.cat); }));
    var filas = Math.max(1, Math.ceil(piezas.length / 2));
    var fondo = 2, calle = 6;
    var filaY = function(f){ return fondo + 1 + f * PASO + Math.floor(f / CRUCE) * 2; };
    var esp = 2 + LARGO + 1, pasillo = 2 * LARGO + 5, mx = pasillo + 4 + 9;
    var muro = Math.max(filaY(filas - 1) + 3, 18);
    var W = mx + 1 + calle, H = muro + 1, zc = Math.floor(muro / 2);
    var celdas = [];
    for(var y = 0; y < H; y++){ celdas.push([]); for(var x = 0; x < W; x++) celdas[y].push(0); }
    var puerta = {x: mx, y: zc - 1, ancho: 3};
    for(var my = 0; my < H; my++){ if(my < puerta.y || my >= puerta.y + puerta.ancho) celdas[my][mx] = 9; }
    for(var mz = 0; mz <= mx; mz++) celdas[muro][mz] = 9;
    var gondolas = piezas.map(function(pz, i){
      var col = i % 2, fila = Math.floor(i / 2);
      var gx = 2 + col * (LARGO + 3), gy = filaY(fila);
      for(var k = 0; k < LARGO; k++) celdas[gy][gx + k] = 1;
      var caras = ['s', 'n'].map(function(lado, li){
        var slots = [];
        for(var s = 0; s < POR_CARA; s++){
          var p = pz.prods[li * POR_CARA + s];
          if(!p) break;
          slots.push({p: p, k: s % LARGO, estante: ORDEN_EST[Math.floor(s / LARGO)]});
        }
        return {lado: lado, slots: slots};
      });
      return {cat: pz.cat, n: pz.n, zona: pz.zona, parte: pz.parte, partes: pz.partes, total: pz.total, x: gx, y: gy, largo: LARGO, caras: caras, i: i};
    });
    var mostrador = {x: mx - 9, y: zc, largo: 4, isla: true, prods: ordenar(prods.filter(function(p){ return p.de; })).slice(0, 8)};
    if(!mostrador.prods.length) mostrador.prods = prods.filter(function(p){ return p.t; }).slice(0, 8);
    var caja = {x: mx - 3, y: zc + 3, largo: 4, u: true, frente: {x: mx - 4, y: zc + 4}};
    var cruces = [];
    for(var f = CRUCE - 1; f < filas - 1; f += CRUCE) cruces.push(filaY(f) + 3);
    var kiosko = cruces.length ? {x: esp, y: cruces[Math.floor((cruces.length - 1) / 2)]} : filas > 1 ? {x: esp, y: filaY(Math.floor((filas - 1) / 2)) + 2} : {x: pasillo + 2, y: 1};
    var baratos = ordenar(prods.filter(function(p){ return p.t && AL_FINAL.indexOf(p.k) >= 0 && p.s !== 0; })).sort(function(a, b){ return (a.p || 9e9) - (b.p || 9e9); }).slice(0, 12);
    caja.imp = baratos.slice(0, 4);
    var fila = {x0: mx - 8, x1: mx - 5, y0: caja.y, y1: caja.y + 3, prods: baratos.slice(4)};
    var informes = {x: mx - 3, y: zc - 4};
    for(var a = 0; a < mostrador.largo; a++) celdas[mostrador.y][mostrador.x + a] = 2;
    for(var b = 0; b < caja.largo; b++) celdas[caja.y + b][caja.x] = 3;
    [caja.y, caja.y + caja.largo - 1].forEach(function(z){ celdas[z][mx - 2] = 3; celdas[z][mx - 1] = 3; });
    celdas[kiosko.y][kiosko.x] = 4;
    if(baratos.length) for(var fx = fila.x0; fx <= fila.x1; fx++){ celdas[fila.y0][fx] = 2; celdas[fila.y1][fx] = 2; }
    return {W: W, H: H, muro: muro, mx: mx, pasillo: pasillo, esp: esp, celdas: celdas, gondolas: gondolas, mostrador: mostrador, caja: caja, cajas: [caja], kiosko: kiosko, fila: fila, informes: informes, puerta: puerta,
      inicio: {x: mx + 3, y: zc}, dentro: {x: mx - 5, y: zc}, LARGO: LARGO, ESTANTES: ESTANTES};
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
    while(abiertos.length && vueltas++ < 20000){
      var mi = 0;
      for(var i = 1; i < abiertos.length; i++) if(abiertos[i].f < abiertos[mi].f) mi = i;
      var cur = abiertos.splice(mi, 1)[0];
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

  function dondeEsta(mapa, codigo){
    for(var i = 0; i < mapa.gondolas.length; i++){
      var g = mapa.gondolas[i];
      for(var c = 0; c < g.caras.length; c++){
        var cara = g.caras[c];
        for(var s = 0; s < cara.slots.length; s++){
          if(cara.slots[s].p.c === codigo) return {g: g, lado: cara.lado, k: cara.slots[s].k, estante: cara.slots[s].estante, x: g.x + cara.slots[s].k, y: cara.lado === 's' ? g.y + 1 : g.y - 1};
        }
      }
    }
    var m = mapa.mostrador;
    for(var j = 0; j < m.prods.length; j++){
      if(m.prods[j].c === codigo) return {mostrador: true, x: m.x + Math.floor(j / 2), y: m.y + 1};
    }
    return null;
  }

  function gondolaCerca(mapa, x, y){
    var gx = Math.round(x), gy = Math.round(y);
    for(var i = 0; i < mapa.gondolas.length; i++){
      var g = mapa.gondolas[i];
      if(gx >= g.x - 1 && gx <= g.x + g.largo && (gy === g.y + 1 || gy === g.y - 1)) return {g: g, lado: gy > g.y ? 's' : 'n'};
    }
    return null;
  }

  global.Plano = {PERSONAJES: PERSONAJES, lookDe: lookDe, limpiarApodo: limpiarApodo, armarPlano: armarPlano, libre: libre, camino: camino, dondeEsta: dondeEsta, gondolaCerca: gondolaCerca, zona: zona, ZONAS: ZONAS, ORDEN_EST: ORDEN_EST, POR_GONDOLA: POR_GONDOLA, MAX_GONDOLAS_CAT: MAX_GONDOLAS_CAT, LARGO: LARGO};
})(window);
