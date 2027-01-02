(function(global){
  'use strict';

  var M = global.Mundo3d;
  if(!M) return;

  function soles(n){ return 'S/ ' + Number(n || 0).toLocaleString('es-PE', {minimumFractionDigits: 2, maximumFractionDigits: 2}); }
  function escH(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  var _mq = null;
  function reducido(){ if(_mq === null) _mq = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : false; return !!(_mq && _mq.matches); }
  function enPC(){ return global.innerWidth >= 900; }
  var X_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" style="fill:none;stroke:currentColor;stroke-width:2"/></svg>';

  var _torres = [];
  function fila(f, mp, h){
    var T = h.T, g = new T.Group(), cartas = [], largo = f.x1 - f.x0 + 1, zc = (f.y0 + f.y1 + 1) / 2, luz = new T.MeshBasicMaterial({color: h.col('t3')});
    var carril = new T.Mesh(new T.PlaneGeometry(largo + 1, f.y1 - f.y0 - 1), h.mat('t2'));
    carril.rotation.x = -Math.PI / 2; carril.position.set(f.x0 + (largo + 1) / 2, 0.012, zc); g.add(carril);
    g.add(h.fusionar([[largo + 1, 0.01, 0.06, f.x0 + (largo + 1) / 2, 0.014, f.y0 + 1.03], [largo + 1, 0.01, 0.06, f.x0 + (largo + 1) / 2, 0.014, f.y1 - 0.03]], luz));
    var txt = h.texto('PAGA AQUÍ  ›', {fondo: h.token('t9'), color: h.token('blanco'), fuente: 40, alto: 72, pad: 30, radio: 30});
    var letr = new T.Mesh(new T.PlaneGeometry(txt.ancho / txt.alto * 0.42, 0.42), new T.MeshBasicMaterial({map: txt.tex, transparent: true, depthWrite: false}));
    letr.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); letr.position.set(f.x0 + 0.9, 0.016, zc); g.add(letr);
    var cartel = h.etiqueta('ÚLTIMO MOMENTO', {fondo: h.token('t9'), fuente: 24, alto: 44, escala: 0.0045}); cartel.position.set(f.x0 + largo / 2 + 0.5, 2.1, zc); g.add(cartel);
    var geo = new T.PlaneGeometry(0.34, 0.34), blanco = h.tarjetaMat(), cuerpo = [], tapas = [], k = 0;
    _torres = [];
    [[f.x0, f.y0], [f.x1, f.y0], [f.x0, f.y1], [f.x1, f.y1]].forEach(function(c){
      var x = c[0] + 0.5, z = c[1] + 0.5;
      var tor = new T.Mesh(new T.CylinderGeometry(0.3, 0.34, 0.95, 24), h.mat('t8')); tor.position.set(x, 0.475, z); g.add(tor);
      var tp = new T.Mesh(new T.CylinderGeometry(0.31, 0.31, 0.03, 24), luz); tp.position.set(x, 0.965, z); g.add(tp);
      var rg = new T.Group(); rg.position.set(x, 1.28, z); g.add(rg); _torres.push(rg);
      [0, Math.PI].forEach(function(a){
        var p = f.prods[k++]; if(!p) return;
        var m = new T.Mesh(geo, blanco); m.position.set(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2); m.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
        m.userData = {p: p, mostrador: true, cargada: false}; rg.add(m); cartas.push(m);
      });
    });
    g.userData = {cartas: cartas, mats: []};
    return g;
  }


  function pintarPantalla(pn, a, b){
    if(!pn) return;
    var cx = pn.cv.getContext('2d');
    cx.fillStyle = pn.fondo; cx.fillRect(0, 0, 512, 256);
    cx.fillStyle = pn.letra; cx.textAlign = 'center';
    cx.font = '700 44px sans-serif'; cx.fillText(a, 256, 112);
    cx.font = '500 30px sans-serif'; cx.fillText(b || '', 256, 170);
    pn.tx.needsUpdate = true;
  }

  function caja3d(c, h, n){
    var T = h.T, caja = h.caja, mat = h.mat, etiqueta = h.etiqueta, token = h.token;
    var grupo = new T.Group(), L = c.largo, cartas = [];
    var base = caja(0.8, 0.95, L, mat('t8')); base.position.set(0.5, 0.475, L / 2); grupo.add(base);
    var b1 = caja(2, 0.95, 0.8, mat('t8')); b1.position.set(2, 0.475, 0.5); grupo.add(b1);
    var b2 = caja(2, 0.95, 0.8, mat('t8')); b2.position.set(2, 0.475, L - 0.5); grupo.add(b2);
    grupo.add(h.fusionar([[0.92, 0.05, L + 0.1, 0.5, 0.975, L / 2], [2.1, 0.05, 0.92, 2.05, 0.975, 0.5], [2.1, 0.05, 0.92, 2.05, 0.975, L - 0.5]], mat('g2')));
    var canto = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, L + 0.1, 12), mat('g2')); canto.rotation.x = Math.PI / 2; canto.position.set(0.04, 0.975, L / 2); grupo.add(canto);
    grupo.add(h.fusionar([[0.07, 2.7, 0.07, 0.06, 1.35, -0.1], [0.07, 2.7, 0.07, 0.06, 1.35, L + 0.1], [0.07, 0.07, L + 0.27, 0.06, 2.7, L / 2]], new T.MeshBasicMaterial({color: h.col('t3')})));
    grupo.add(h.fusionar([[0.02, 0.04, L - 0.1, 0.09, 0.9, L / 2], [1.9, 0.04, 0.02, 2, 0.9, 0.09], [1.9, 0.04, 0.02, 2, 0.9, L - 0.09]], new T.MeshBasicMaterial({color: h.col('t3')})));
    var banda = caja(0.34, 0.012, L - 1, mat('g11')); banda.position.set(0.42, 1.006, L / 2); grupo.add(banda);
    var pared = new T.Mesh(new T.PlaneGeometry(L, 2.4), mat('g3')); pared.position.set(2.94, 1.7, L / 2); pared.rotation.y = -Math.PI / 2; grupo.add(pared);
    var cartel = etiqueta('CAJA', {fondo: token('t9'), fuente: 40, alto: 70, escala: 0.009}); cartel.position.set(0.06, 3.05, L / 2); grupo.add(cartel);
    grupo.add(h.fusionar([[0.06, 0.06, 1.9, 2.9, 3.0, L / 2]], new T.MeshBasicMaterial({color: h.col('blanco')})));
    var cv = global.document.createElement('canvas'); cv.width = 512; cv.height = 256;
    var pn = {cv: cv, tx: new T.CanvasTexture(cv), fondo: token('g12'), letra: token('blanco')};
    grupo.add(h.fusionar([[0.06, 0.8, 1.5, 2.9, 2.3, L / 2]], mat('g11')));
    var pantalla = new T.Mesh(new T.PlaneGeometry(1.38, 0.69), new T.MeshBasicMaterial({map: pn.tx})); pantalla.position.set(2.86, 2.3, L / 2); pantalla.rotation.y = -Math.PI / 2; grupo.add(pantalla);
    pintarPantalla(pn, 'CAJA', '¡Bienvenido!');
    var geo = new T.PlaneGeometry(0.32, 0.32), blanco = h.tarjetaMat();
    (c.imp || []).slice(0, 4).forEach(function(p, i, l){
      var m = new T.Mesh(geo, blanco); m.position.set(0.08, 0.55, 0.7 + i * (L - 1.4) / Math.max(1, l.length - 1)); m.rotation.y = -Math.PI / 2;
      m.userData = {p: p, mostrador: true, cargada: false}; grupo.add(m); cartas.push(m);
    });
    grupo.position.set(c.x, 0, c.y);
    [base, b1, b2].forEach(function(o){ o.userData = {caja: true, n: n || 0}; });
    grupo.userData = {mats: [], cartas: cartas, pantalla: pn};
    return grupo;
  }

  function cajero(grupo, c, h){
    var T = h.T, L = c.largo;
    var pj = h.personaje(h.P().lookDe('electricista'));
    pj.position.set(2, 0, L / 2); pj.rotation.y = -Math.PI / 2; pj.userData.base = -Math.PI / 2; grupo.add(pj);
    grupo.add(h.fusionar([[0.04, 0.36, 0.55, 0.78, 1.32, L / 2 + 1.1], [0.06, 0.28, 0.06, 0.8, 1.06, L / 2 + 1.1], [0.16, 0.02, 0.4, 0.55, 1.0, L / 2 + 1.1]], h.mat('g11')));
    var brillo = new T.Mesh(new T.PlaneGeometry(0.5, 0.31), new T.MeshBasicMaterial({color: h.col('t3')})); brillo.position.set(0.805, 1.32, L / 2 + 1.1); brillo.rotation.y = Math.PI / 2; grupo.add(brillo);
    grupo.add(h.fusionar([[0.22, 0.05, 0.3, 0.55, 1.02, L / 2 - 0.5], [0.1, 0.16, 0.1, 0.7, 1.12, L / 2 - 0.5]], h.mat('g9')));
    var luz = new T.Mesh(new T.PlaneGeometry(0.18, 0.26), new T.MeshBasicMaterial({color: h.col('r9'), transparent: true, opacity: 0.85}));
    luz.rotation.x = -Math.PI / 2; luz.position.set(0.55, 1.05, L / 2 - 0.5); luz.visible = false; grupo.add(luz);
    var bolsa = h.caja(0.22, 0.4, 0.34, h.mat('t9')); bolsa.position.set(0.55, 1.2, L / 2 - 1.3); bolsa.visible = false; grupo.add(bolsa);
    var ticket = new T.Mesh(new T.PlaneGeometry(0.1, 0.32), new T.MeshBasicMaterial({color: h.col('blanco'), side: T.DoubleSide})); ticket.position.set(0.6, 1.03, L / 2 + 0.5); ticket.rotation.x = -1.2; ticket.visible = false; grupo.add(ticket);
    luz.userData = {pj: pj, bolsa: bolsa, ticket: ticket, pantalla: grupo.userData.pantalla, grupo: grupo};
    return luz;
  }

  function decir(_r, txt, seg){
    var l = _r.luces && _r.luces[0], pj = l && l.userData.pj; if(!pj || !_r.h) return;
    var cv = _r.cajeroV || (_r.cajeroV = {});
    if(cv.globo && cv.globo.parent) cv.globo.parent.remove(cv.globo);
    var g = _r.h.etiqueta(txt, {fondo: _r.h.token('blanco'), color: _r.h.token('g12'), fuente: 26, alto: 48, escala: 0.0042});
    g.position.set(pj.position.x, 1.75, pj.position.z); pj.parent.add(g);
    cv.globo = g; cv.globoT = seg || 3;
  }

  function aBanda(_r, p){
    var l = _r.luces && _r.luces[0]; if(!l || !p || !_r.h) return;
    var T = _r.h.T, g = l.userData.grupo, L = _r.mapa.caja.largo;
    var m = new T.Mesh(new T.PlaneGeometry(0.26, 0.26), new T.MeshBasicMaterial({color: _r.h.col('blanco')}));
    m.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); m.position.set(0.42, 1.03, L - 0.6); g.add(m);
    var u = global.Tienda.foto && global.Tienda.foto(p.m || p.t, 256);
    if(u){ var ld = new T.TextureLoader(); ld.setCrossOrigin('anonymous'); ld.load(u, function(tx){ m.material.map = tx; m.material.needsUpdate = true; }); }
    var cv = _r.cajeroV || (_r.cajeroV = {}); (cv.banda = cv.banda || []).push({m: m, t: 0});
  }

  function contar(){
    var Td = global.Tienda, t = Td.totalCarrito(Td.carrito(), (Td.datos() || {}).p);
    return {n: t.unidades, txt: t.total ? soles(t.total) : (t.unidades + (t.unidades === 1 ? ' producto' : ' productos'))};
  }

  function cobrar(_r, pinta){
    var Td = global.Tienda; if(!Td.abrirCarrito) return;
    if(!Td.carrito().length){ Td.toast('Tu carrito está vacío: agrega productos desde los estantes'); return; }
    _r.enCaja = true;
    var l0 = _r.luzCaja, pn = l0 && l0.userData.pantalla, pasados = 0;
    pintarPantalla(pn, 'Pasando…', '0 de ' + Td.carrito().length);
    Td.abrirCarrito({cobrar: true, alTerminar: function(d){ terminarCaja(_r, d, pinta); }, alPaso: function(i){
      var l = _r && _r.luzCaja; if(!l) return;
      var x = Td.carrito()[i], p = x && ((Td.datos() || {}).p || []).filter(function(q){ return q.c === x.c; })[0];
      aBanda(_r, p); pasados++;
      pintarPantalla(l.userData.pantalla, 'Pasando…', pasados + ' de ' + Td.carrito().length);
      (_r.cajeroV || (_r.cajeroV = {})).scan = 0.28;
      l.visible = true; var pj = l.userData.pj, b = pj ? pj.userData.base : 0; if(pj) pj.rotation.y = b + 0.5;
      pinta();
      setTimeout(function(){ l.visible = false; if(pj) pj.rotation.y = b; pinta(); }, 170);
    }});
  }

  function vigilaCaja(_r, mirarHacia, cobrar){
    if(_r.luces && _r.luces[0]) _r.luzCaja = _r.luces[0];
    var c = _r.mapa.caja, f = c.frente || {x: c.x + 1, y: c.y - 1}, dx = _r.yo.x - (f.x + 0.5), dy = _r.yo.y - (f.y + 0.5), d = Math.sqrt(dx * dx + dy * dy);
    if(d > 2.6){ _r.enCaja = false; cerrarOferta(_r); }
    else if(d < 1.3 && !_r.enCaja && !_r.viendo && global.Tienda.carrito().length){ _r.yo.rot = c.u ? Math.PI / 2 : Math.PI; cobrar(); }
  }
  function cajaCerca(){ return 0; }

  function complementos(carro, prods, max){
    var en = {}, items = [], total = 0, volt = {}, cats = {};
    (carro || []).forEach(function(x){ en[x.c] = 1; var p = (prods || []).filter(function(q){ return q.c === x.c; })[0]; if(!p) return; items.push(p); total += (p.p || 0) * (x.n || 1); cats[p.k] = 1; var m = String(p.n).match(/\b(\d{2})\s?V\b/i); if(m) volt[m[1]] = 1; });
    var acc = /^(bater|cargador|disco|broca|hoja|punta|lija|guante|lente|cinta|repuesto|juego|jgo|set de|kit de (puntas|brocas)|adaptador|mandril|grasa|aceite|careta|electrodo|cepillo)/i;
    var pide = {disco: /amoladora|esmeril|tronzadora|sierra circular/i, broca: /taladro|rotomartillo|percutor/i, hoja: /sierra|caladora/i, lija: /lijadora|pulidora/i, punta: /atornillador|destornillador/i, careta: /soldadora/i, electrodo: /soldadora/i};
    var nombres = items.map(function(p){ return p.n; }).join(' ');
    var lista = (prods || []).filter(function(p){ return !en[p.c] && p.t && p.s !== 0 && (acc.test(p.n) || p.k === 'accesorios' || p.k === 'seguridad'); }).map(function(p){
      var s = 0, m = String(p.n).match(/\b(\d{2})\s?V\b/i), w = (String(p.n).toLowerCase().match(/^[a-záéíóú]+/) || [''])[0];
      if(m && volt[m[1]] && /^(bater|cargador)/i.test(p.n)) s += 6;
      Object.keys(pide).forEach(function(k){ if(w.indexOf(k) === 0 && pide[k].test(nombres)) s += 4; });
      if(acc.test(p.n)) s += 1;
      if(p.k === 'accesorios' || p.k === 'seguridad') s += 1;
      if(total && p.p) s += p.p <= total * 0.25 ? 2 : -9;
      if(p.de) s += 1;
      return {p: p, s: s, w: w};
    }).filter(function(o){ return o.s >= 3; }).sort(function(a, b){ return b.s - a.s || (a.p.p || 9e9) - (b.p.p || 9e9); });
    var vistos = {}, uno = lista.filter(function(o){ if(vistos[o.w]) return false; vistos[o.w] = 1; return true; });
    return uno.concat(lista.filter(function(o){ return uno.indexOf(o) < 0; })).slice(0, max || 4).map(function(o){ return o.p; });
  }

  function firma(){ return global.Tienda.carrito().map(function(x){ return x.c; }).sort().join('|'); }
  function nuevoDesde(vieja){ var v = {}; (vieja || '').split('|').forEach(function(c){ v[c] = 1; }); return global.Tienda.carrito().some(function(x){ return !v[x.c]; }); }

  function ofertaHtml(lista, pc){
    var Td = global.Tienda;
    var items = lista.map(function(p){
      return '<div class="cj-item">' + (Td.miniHtml ? Td.miniHtml(p, 128) : '') + '<span><b>' + escH(p.n) + '</b><small class="td-mono">' + (p.p ? soles(p.p) : 'A consultar') + '</small></span><button type="button" class="td-pildora cj-add" data-cjadd="' + escH(p.c) + '" aria-label="Agregar ' + escH(p.n) + '">' + (pc ? 'Agregar' : '+') + '</button></div>';
    }).join('');
    var no = '<button type="button" class="td-pildora sec cj-no" data-cjno>No, gracias · Ir a pagar</button>';
    return '<div class="cj-cab"><b>¿Te falta algo?</b><small>Por si te sirve</small>' + (pc ? '<button type="button" class="td-ico cj-x" data-cjno aria-label="Cerrar sugerencias" title="Cerrar">' + X_SVG + '</button>' : no) + '</div>' +
      '<div class="cj-lista">' + items + '</div>' + (pc ? no : '') + '<span class="cj-vivo" aria-live="polite"></span>';
  }

  function cerrarOferta(_r, d){
    var o = _r.cjO; if(!o) return;
    clearTimeout(o.t);
    ['caja', 'chip'].forEach(function(k){ if(o[k] && o[k].parentNode) o[k].remove(); });
    if(o.esc) global.document.removeEventListener('keydown', o.esc);
    _r.cjO = null;
  }

  function brilloPago(d){
    var pg = d && d.querySelector('.td-pagos'); if(!pg) return;
    pg.classList.remove('cj-brillo'); void pg.offsetWidth; pg.classList.add('cj-brillo');
    try{ pg.scrollIntoView({block: 'nearest', behavior: reducido() ? 'auto' : 'smooth'}); }catch(e){}
    var b = pg.querySelector('button'); if(b) try{ b.focus({preventScroll: true}); }catch(e){}
  }

  function minimizar(_r){
    var o = _r.cjO; if(!o || !o.caja || o.min) return;
    o.min = true; o.caja.hidden = true;
    var n = o.caja.querySelectorAll('.cj-add:not(:disabled)').length;
    var chip = global.document.createElement('button'); chip.type = 'button'; chip.className = 'cj-chip' + (o.pc ? ' cj-chip-pc' : ''); chip.setAttribute('data-cjmin', ''); chip.textContent = '¿Te falta algo? (' + n + ')';
    chip.addEventListener('click', function(e){ e.stopPropagation(); restaurar(_r); });
    o.caja.parentNode.insertBefore(chip, o.caja); o.chip = chip;
  }
  function restaurar(_r){
    var o = _r.cjO; if(!o) return;
    o.min = false; if(o.chip && o.chip.parentNode) o.chip.remove(); o.chip = null;
    if(o.caja) o.caja.hidden = false;
    espera(_r);
  }
  function espera(_r){ var o = _r.cjO; if(!o) return; clearTimeout(o.t); o.t = setTimeout(function(){ minimizar(_r); }, 15000); }

  function manejar(_r, d, pinta, e){
    var o = _r.cjO, Td = global.Tienda;
    if(e.target.closest('[data-cjmin]')){ restaurar(_r); return; }
    if(!o) return;
    if(e.target.closest('.td-pagos, [data-pague], [data-pedir]')){ cerrarOferta(_r); return; }
    var no = e.target.closest('[data-cjno]');
    if(no){
      var hizo = o.hizo;
      _r.cjNo = firma(); cerrarOferta(_r);
      decir(_r, hizo ? '¡Listo! Te ayudo con el pago' : '¡Perfecto! Te ayudo con el pago', 3); pinta();
      brilloPago(d);
      return;
    }
    var b = e.target.closest('[data-cjadd]'); if(!b || b.disabled) return;
    var c = b.getAttribute('data-cjadd'), p = ((Td.datos() || {}).p || []).filter(function(q){ return q.c === c; })[0];
    if(!p || !Td.agregarCodigo(c, 1)) return;
    o.hizo = true; espera(_r);
    b.disabled = true; b.textContent = '✓'; b.classList.add('cj-hecho'); b.setAttribute('aria-label', 'Agregado');
    var vivo = o.caja.querySelector('.cj-vivo'); if(vivo) vivo.textContent = 'Agregado: ' + p.n;
    var fin = o.caja.querySelector('.cj-no'); if(fin){ fin.textContent = 'Listo · Ir a pagar'; fin.classList.remove('sec'); }
    var l = d.querySelector('.td-carrito-l');
    if(l) l.insertAdjacentHTML('beforeend', '<div class="td-linea td-pasado">' + (Td.miniHtml ? Td.miniHtml(p, 128) : '') + '<div><b>' + escH(p.n) + '</b><small class="td-mono">' + escH(p.c) + ' · 1 und' + (p.p ? ' · ' + soles(p.p) : '') + '</small></div><button type="button" class="td-quitar" data-quitar="' + escH(p.c) + '">Quitar</button></div>');
    var tot = d.querySelector('.td-total .td-mono'), t = Td.totalCarrito(Td.carrito(), Td.datos().p);
    if(tot) tot.textContent = t.total ? soles(t.total) : 'A consultar';
    aBanda(_r, p); decir(_r, '¡Buena elección!', 2);
    var lz = _r && _r.luzCaja; (_r.cajeroV || (_r.cajeroV = {})).scan = 0.28; if(lz){ lz.visible = true; pinta(); setTimeout(function(){ lz.visible = false; pinta(); }, 170); }
    pintarPantalla(lz && lz.userData.pantalla, contar().txt, '¡Gracias!');
    if(!o.caja.querySelector('.cj-add:not(:disabled)')) setTimeout(function(){ if(_r.cjO === o){ _r.cjNo = firma(); cerrarOferta(_r); brilloPago(d); } }, 700);
  }

  function terminarCaja(_r, d, pinta){
    var Td = global.Tienda, dat = Td.datos(), cab = d.querySelector('.td-carrito-cab b'), pie = d.querySelector('.td-carrito-pie');
    var cv = _r.cajeroV || (_r.cajeroV = {}); cv.gracias = 2.2; decir(_r, '¡Gracias por tu compra!', 3); pinta();
    var lz = _r.luzCaja; pintarPantalla(lz && lz.userData.pantalla, contar().txt, '¡Gracias por tu compra!');
    if(cab){ cab.textContent = '¡Listo! Tu pedido'; cab.classList.add('cj-listo'); }
    if(!reducido()){
      var conf = ''; for(var i = 0; i < 14; i++) conf += '<i class="cj-c' + (i % 4) + '" style="--dx:' + Math.round(Math.cos(i * 0.45) * 90) + 'px;--dy:' + Math.round(-30 - (i % 5) * 14) + 'px"></i>';
      var cc = global.document.createElement('span'); cc.className = 'cj-conf'; cc.setAttribute('aria-hidden', 'true'); cc.innerHTML = conf; if(cab && cab.parentNode) cab.parentNode.appendChild(cc); setTimeout(function(){ if(cc.parentNode) cc.remove(); }, 1200);
    }
    cerrarOferta(_r);
    Array.prototype.forEach.call(global.document.querySelectorAll('.cj-mas, .cj-flota, .cj-chip'), function(e){ e.remove(); });
    if(_r.cjNo && !nuevoDesde(_r.cjNo)) return;
    var lista = complementos(Td.carrito(), dat && dat.p, 4);
    if(!pie || !lista.length) return;
    var pc = enPC(), caja = global.document.createElement(pc ? 'aside' : 'section');
    caja.className = pc ? 'cj-flota' : 'cj-mas cj-fila';
    caja.setAttribute('aria-label', '¿Te falta algo?');
    caja.innerHTML = ofertaHtml(lista, pc);
    if(pc){ var cont = global.document.getElementById('rcTienda') || global.document.body; cont.appendChild(caja); }
    else { var tot = pie.querySelector('.td-total'); pie.insertBefore(caja, tot || pie.firstChild); }
    var o = _r.cjO = {caja: caja, pc: pc, hizo: false};
    caja.addEventListener('click', function(e){ manejar(_r, d, pinta, e); });
    if(pc){ o.esc = function(e){ if(e.key === 'Escape' && _r.cjO === o){ _r.cjNo = firma(); cerrarOferta(_r); brilloPago(d); } }; global.document.addEventListener('keydown', o.esc); }
    if(!d._cj){ d._cj = true; d.addEventListener('click', function(e){ if(_r.cjO && !_r.cjO.caja.contains(e.target)) manejar(_r, d, pinta, e); }); }
    espera(_r);
  }

  function vidaCaja(_r, t, dt){
    var yo = _r.yo, l = _r.luces && _r.luces[0], pj = l && l.userData.pj, c = _r.mapa.caja;
    if(!pj || !c) return false;
    var cv = _r.cajeroV || (_r.cajeroV = {}), u = pj.userData, base = u.base || 0, px = c.x + pj.position.x, pz = c.y + pj.position.z, d = Math.sqrt((yo.x - px) * (yo.x - px) + (yo.y - pz) * (yo.y - pz));
    cv.t = (cv.t || 0) + dt;
    if(d < 6 && !cv.saludado){ cv.saludado = true; cv.saludo = 1.8; decir(_r, '¡Hola! ¿Encontraste todo?', 3); }
    if(d > 10){ cv.saludado = false; if(l.userData.bolsa) l.userData.bolsa.visible = false; if(l.userData.ticket) l.userData.ticket.visible = false; if(cv.dijo){ cv.dijo = false; pintarPantalla(l.userData.pantalla, 'CAJA', '¡Bienvenido!'); } }
    if(d < 10) cv.dijo = true;
    ['saludo', 'gracias', 'scan', 'globoT'].forEach(function(k){ if(cv[k] > 0) cv[k] = Math.max(0, cv[k] - dt); });
    if(cv.globo && !cv.globoT){ if(cv.globo.parent) cv.globo.parent.remove(cv.globo); cv.globo = null; }
    if(cv.gracias > 0){ u.bd.rotation.set(-2.6, 0, 0); var bo = l.userData.bolsa, tk = l.userData.ticket; if(bo){ bo.visible = true; bo.scale.setScalar(Math.min(1, (bo.scale.x || 0.01) + dt * 3)); } if(tk){ tk.visible = true; tk.scale.y = Math.min(1, (tk.scale.y || 0.01) + dt * 2); } }
    else if(cv.saludo > 0) u.bd.rotation.set(-2.8, 0, 0.35 * Math.sin(cv.t * 12));
    else if(cv.scan > 0) u.bd.rotation.set(-1.1, 0, 0);
    else { u.bd.rotation.set(Math.sin(cv.t * 0.9) * 0.12 - 0.1, 0, 0); u.bi.rotation.x = Math.sin(cv.t * 0.9 + 1) * 0.08; }
    u.cuerpo.position.y = 0.66 + Math.sin(cv.t * 2) * 0.006;
    if(d < 8 && !_r.enCaja){ var mira = Math.atan2(yo.x - px, yo.y - pz), dif = Math.atan2(Math.sin(mira - base), Math.cos(mira - base)); pj.rotation.y = base + Math.max(-0.8, Math.min(0.8, dif)); }
    if(!reducido() && d < 12) _torres.forEach(function(rg, i){ rg.rotation.y += dt * (i % 2 ? -0.5 : 0.5); });
    var L = c.largo;
    (cv.banda || []).forEach(function(b){
      b.t += dt / (reducido() ? 0.01 : 1.1);
      if(b.t < 0.7){ b.m.position.z = (L - 0.6) + ((L / 2 - 0.5) - (L - 0.6)) * (b.t / 0.7); }
      else { var k = Math.min(1, (b.t - 0.7) / 0.3); b.m.position.set(0.42 + 0.13 * k, 1.03 + 0.25 * k, (L / 2 - 0.5) + ((L / 2 - 1.3) - (L / 2 - 0.5)) * k); b.m.scale.setScalar(1 - 0.8 * k); }
    });
    cv.banda = (cv.banda || []).filter(function(b){ if(b.t >= 1){ if(b.m.parent) b.m.parent.remove(b.m); if(b.m.material.map) b.m.material.map.dispose(); b.m.material.dispose(); return false; } return true; });
    return d < 12 || cv.gracias > 0 || cv.saludo > 0 || !!cv.globo || cv.banda.length > 0;
  }

  M.fila = fila; M.caja3d = caja3d; M.cajero = cajero; M.cobrar = cobrar; M.vigilaCaja = vigilaCaja; M.cajaCerca = cajaCerca;
  M.complementos = complementos; M.terminarCaja = terminarCaja; M.vidaCaja = vidaCaja; M.decir = decir;
})(window);
