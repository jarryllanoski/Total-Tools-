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
      var tablero = new T.Mesh(new T.PlaneGeometry(largo, 1.9), new T.MeshLambertMaterial({map: tableroTex(h, largo, 1.9)}));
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

  global.Mundo3d = {colgados: colgados, COLGAR: COLGAR, entrada: entrada};
})(window);
