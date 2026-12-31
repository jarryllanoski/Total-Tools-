(function(global){
  'use strict';

  var VISIBLES = 8;
  var PRIORIDAD = [/potencia|voltaje|tension/, /presion/, /caudal|volumen de aire|flujo/, /capacidad|bateria/, /velocidad|rpm/, /diametro|tamano|medida|dimension|longitud|largo/, /cantidad|piezas|contenido/, /torque|corriente|amperaje/];
  var GLOSARIO = [
    [/\bhp\b/, 'HP: caballos de fuerza del motor. Más HP, más fuerza.'],
    [/\bpsi\b|\bbar\b/, 'bar / PSI: con cuánta fuerza sale el agua o el aire. Más alto, más fuerza.'],
    [/\bl ?\/ ?min\b|litros? por minuto/, 'l/min: litros por minuto que bota. Más litros, termina más rápido.'],
    [/m3 ?\/ ?min|m³ ?\/ ?min/, 'm³/min: cuánto aire mueve en un minuto. Más alto, sopla más.'],
    [/\brpm\b|\bmin-1\b/, 'rpm: vueltas por minuto. Más rpm, más velocidad.'],
    [/\bipm\b|\bbpm\b|golpes/, 'Golpes por minuto: qué tan rápido golpea. Más golpes, avanza más rápido.'],
    [/\bah\b/, 'Ah: capacidad de la batería. Más Ah, más tiempo de trabajo por carga.'],
    [/\bn ?[.·]? ?m\b|torque/, 'N·m (torque): fuerza de giro. Más alto, aprieta y perfora más.'],
    [/\bcc\b|desplazamiento/, 'cc: tamaño del motor. Más cc, más fuerza.'],
    [/\b\d+(?:[.,]\d+)? ?v\b|voltaje/, 'V (voltios): fuerza de la batería o de la corriente.'],
    [/\b\d+(?:[.,]\d+)? ?w\b|vatios/, 'W (vatios): potencia del motor. Más W, más fuerza.'],
    [/\b\d+(?:[.,]\d+)? ?a\b|amperaje|corriente/, 'A (amperios): cuánta corriente soporta o entrega.'],
    [/\bdb\b|ruido/, 'dB: nivel de ruido. Más bajo, más silencioso.'],
    [/km ?\/ ?h|m ?\/ ?s\b/, 'Velocidad con la que sale el aire.'],
    [/cromo.?vanadio|cr-v/, 'Cromo-vanadio: acero aleado, más duro y resistente al desgaste.'],
    [/\bipx?\d|\bip\d\d/, 'IP: protección contra polvo y agua. Número más alto, más protegido.']
  ];
  var CSS = '.tf{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;max-width:720px}.tf>*{min-width:0;animation:tf-in .24s ease-out both}.tf>*:nth-child(2){animation-delay:.03s}.tf>*:nth-child(3){animation-delay:.06s}.tf>*:nth-child(4){animation-delay:.09s}.tf>*:nth-child(n+5){animation-delay:.12s}@keyframes tf-in{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}@media (prefers-reduced-motion:reduce){.tf>*{animation:none}}' +
    '.tf-t,.tf-b h3{font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--texto-2);margin:0 0 6px}.tf-tabla{margin:0;border-top:1px solid var(--g4)}.tf-f{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 12px;padding:10px 0;border-bottom:1px solid var(--g4);font-size:14px;line-height:1.4}.tf-f[hidden]{display:none}.tf-f dt{color:var(--texto-2);margin:0}.tf-f dd{margin:0;font-weight:700;color:var(--texto);word-break:break-word}.tf-f .tf-def{grid-column:1/-1;font-weight:400;font-size:13px;color:var(--texto-2);background:var(--g1);border-radius:10px;padding:8px 10px}.tf-def[hidden]{display:none}' +
    '.tf-term{all:unset;cursor:pointer;color:inherit;text-decoration:underline dotted;text-underline-offset:3px;min-height:24px;display:inline-flex;align-items:center}.tf-term:focus-visible,.tf-lnk:focus-visible,.tf-ver:focus-visible{outline:2px solid var(--accion);outline-offset:2px;border-radius:4px}' +
    '.tf-b p,.tf-d p{margin:0;font-size:14px;line-height:1.6;color:var(--texto)}.tf-lnk{all:unset;cursor:pointer;font-weight:700;text-decoration:underline;text-underline-offset:3px;min-height:24px;display:inline-flex;align-items:center}.tf-ver{margin-top:6px;min-height:44px;padding:0 16px;border-radius:99px;border:1px solid var(--g6);background:transparent;color:var(--texto);font:inherit;font-size:14px;font-weight:700;cursor:pointer}' +
    '.tf .tf-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}.tf .tf-chips li{padding:5px 12px;border-radius:99px;border:1px solid var(--g6);font-size:13px;font-weight:700;line-height:1.3}.tf-compat{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}.tf-ir{flex:0 0 112px;display:grid;gap:4px;justify-items:center;text-align:center;padding:8px;border-radius:14px;border:1px solid var(--g4);background:transparent;color:var(--texto);font:inherit;cursor:pointer}.tf-ir img,.tf-ir .tf-sin{width:72px;height:72px;object-fit:contain;mix-blend-mode:multiply}.tf-ir .tf-sin{display:flex;align-items:center;justify-content:center;font-size:10px;background:var(--g1);border-radius:10px}.tf-ir small{font-size:11px;font-weight:700;word-break:break-all}.tf-irn{font-size:11px;line-height:1.3;color:var(--texto-2);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '.tf-d{border-top:1px solid var(--g4);padding:2px 0}.tf-d summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-size:14px;font-weight:700}.tf-d p{padding:0 0 12px;color:var(--texto-2)}.tf-acc{display:flex;gap:8px;flex-wrap:wrap}.tf-acc .td-pildora{flex:1 1 180px;width:auto}.tf-pie{font-size:12px;color:var(--texto-2);margin:0}.tf-chico .tf{gap:12px}.tf-chico .tf-f{font-size:13px;padding:7px 0}';

  var _uid = 0, _ctx = {};

  function norm(t){ return String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function escU(u){ var s = String(u || ''); return /^https:\/\/firebasestorage\.googleapis\.com\//.test(s) ? esc(s) : ''; }
  function clave(t){ return String(t == null ? '' : t).toUpperCase().replace(/[^A-Z0-9]/g, ''); }

  function estilos(){
    var d = global.document;
    if(!d || !d.createElement || d.getElementById('tfEstilos')) return;
    var st = d.createElement('style'); st.id = 'tfEstilos'; st.textContent = CSS; d.head.appendChild(st);
  }

  function claves(f){
    var filas = ((f && f.e) || []).filter(function(x){ return x && /\d/.test(x[1]) && String(x[1]).length <= 16 && !/[?\ufffd]/.test(x[1]); });
    var out = [];
    function tomar(x){ if(out.length < 3 && out.indexOf(x[1]) < 0) out.push(x[1]); }
    PRIORIDAD.forEach(function(re){ var x = filas.filter(function(r){ return re.test(norm(r[0])) && out.indexOf(r[1]) < 0; })[0]; if(x) tomar(x); });
    filas.forEach(tomar);
    return out;
  }

  function explicar(k, v){
    var t = ' ' + norm(k + ' ' + v) + ' ';
    for(var i = 0; i < GLOSARIO.length; i++) if(GLOSARIO[i][0].test(t)) return GLOSARIO[i][1];
    return '';
  }

  function primeraFrase(t){
    var s = String(t || '').trim();
    var m = /^(.{40,220}?[.!?])\s/.exec(s + ' ');
    return m && m[1].length < s.length ? m[1] : s;
  }

  function compatibles(f, productos, propio){
    var cods = [];
    ((f && f.e) || []).forEach(function(x){
      if(!/compatib|bateria|cargador|funciona|usa con|sirve con/.test(norm(x[0]))) return;
      (String(x[1]).toUpperCase().match(/\b[A-Z]{2,}[A-Z0-9-]{3,}\b/g) || []).forEach(function(c){ if(cods.indexOf(c) < 0) cods.push(c); });
    });
    var mapa = {};
    (productos || []).forEach(function(p){ mapa[clave(p.c)] = p; });
    var yo = clave(propio);
    var out = [];
    cods.forEach(function(c){ var p = mapa[clave(c)]; if(p && clave(p.c) !== yo && out.indexOf(p) < 0) out.push(p); });
    return out.slice(0, 8);
  }

  function html(f, o){
    if(!f) return '';
    estilos();
    var op = o || {};
    var id = 'tf' + (++_uid);
    var cod = String(op.codigo || f.c || '');
    _ctx[cod] = {f: f, n: op.nombre || f.n || ''};
    var e = (f.e || []).filter(function(x){ return x && x[0] && x[1]; });
    var caja = [f.me, f.pe, f.em].filter(Boolean);
    var pie = [f.mod ? 'Modelo ' + f.mod : '', f.ma ? 'Marca ' + f.ma : '', 'Datos del fabricante'].filter(Boolean);
    var mas = [['Recomendaciones', f.re], ['Observaciones', f.ob]].concat((f.ex || []).map(function(x){ return [x[0], x[1]]; })).filter(function(x){ return x[0] && x[1]; });
    var comp = compatibles(f, op.productos, cod);
    var corto = primeraFrase(f.ap);
    var filas = e.map(function(x, i){
      var def = explicar(x[0], x[1]), did = id + 'd' + i;
      return '<div class="tf-f"' + (i >= VISIBLES ? ' hidden data-tfoculta' : '') + '><dt>' + (def ? '<button type="button" class="tf-term" data-tfterm aria-expanded="false" aria-controls="' + did + '">' + esc(x[0]) + '</button>' : esc(x[0])) + '</dt><dd class="td-mono">' + esc(x[1]) + '</dd>' + (def ? '<dd class="tf-def" id="' + did + '" hidden>' + esc(def) + '</dd>' : '') + '</div>';
    }).join('');
    return '<div class="tf" id="' + id + '">' +
      (f.ap ? '<div class="tf-b"><h3>Para qué sirve</h3><p>' + esc(corto) + (corto !== f.ap ? ' <span hidden data-tfresto>' + esc(String(f.ap).slice(corto.length)) + '</span><button type="button" class="tf-lnk" data-tfmas aria-expanded="false">Leer más</button>' : '') + '</p></div>' : '') +
      (e.length ? '<div class="tf-b"><h3 class="tf-t">Especificaciones</h3><dl class="tf-tabla">' + filas + '</dl>' + (e.length > VISIBLES ? '<button type="button" class="tf-ver" data-tfver data-n="' + e.length + '" aria-expanded="false">Ver las ' + e.length + '</button>' : '') + '</div>' : '') +
      (comp.length ? '<div class="tf-b"><h3>Funciona con</h3><div class="tf-compat">' + comp.map(function(p){ return '<button type="button" class="tf-ir" data-tfir="' + esc(p.c) + '" aria-label="Ver ' + esc(p.n || p.c) + '">' + (p.t ? '<img src="' + escU(p.t) + '" alt="" loading="lazy" decoding="async">' : '<span class="tf-sin td-mono">' + esc(p.c) + '</span>') + '<small class="td-mono">' + esc(p.c) + '</small>' + (p.n ? '<span class="tf-irn">' + esc(p.n) + '</span>' : '') + '</button>'; }).join('') + '</div></div>' : '') +
      ((f.ac || []).length ? '<div class="tf-b"><h3>Incluye</h3><ul class="tf-chips">' + f.ac.map(function(x){ return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : '') +
      (caja.length ? '<div class="tf-b"><h3>Para el envío</h3><p class="td-mono">Caja ' + esc(caja.join(' · ')) + '</p></div>' : '') +
      mas.map(function(x){ return '<details class="tf-d"><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + '</p></details>'; }).join('') +
      (op.acciones === false ? '' : '<div class="tf-acc"><button type="button" class="td-pildora sec" data-tfpreguntar="' + esc(cod) + '">¿Dudas con esta ficha? Pregúntanos</button><button type="button" class="td-pildora sec" data-tfcompartir="' + esc(cod) + '">Compartir ficha</button></div>') +
      '<p class="tf-pie td-mono">' + esc(pie.join(' · ')) + '</p></div>';
  }

  function textoCompartir(f, nombre, codigo, link){
    var l = ['*' + (nombre || f.n || codigo) + '*' + (codigo ? ' (' + codigo + ')' : '')];
    (f.e || []).slice(0, 12).forEach(function(x){ l.push('• ' + x[0] + ': ' + x[1]); });
    if((f.ac || []).length) l.push('Incluye: ' + f.ac.join(', '));
    var caja = [f.me, f.pe].filter(Boolean);
    if(caja.length) l.push('Caja: ' + caja.join(' · '));
    if(link) l.push(link);
    return l.join('\n');
  }

  function responder(f, q){
    if(!f) return '';
    var t = ' ' + norm(q).replace(/[^a-z0-9 ]+/g, ' ') + ' ';
    var e = f.e || [];
    var fila = function(re){ return e.filter(function(x){ return re.test(norm(x[0])); })[0]; };
    if(/ pes|cuanto pesa|kilos| kg /.test(t)){ var pf = fila(/peso/); return pf ? 'Pesa ' + pf[1] + '.' + (f.pe ? ' Con caja: ' + f.pe + '.' : '') : f.pe ? 'Con caja pesa ' + f.pe + (f.me ? ' y mide ' + f.me : '') + '.' : ''; }
    if(/bateria|cargador/.test(t) && /trae|inclu|viene|con /.test(t)){
      var bf = e.filter(function(x){ return /bateria|cargador/.test(norm(x[0])); });
      var acB = (f.ac || []).filter(function(x){ return /bateri|cargador/.test(norm(x)); });
      if(acB.length) return 'Sí, incluye: ' + acB.join(', ') + '.';
      if(bf.some(function(x){ return /separad|no inclu|sin bateri|no trae/.test(norm(x[1])); })) return 'No incluye batería ni cargador: se venden por separado.';
      if(bf.length) return bf.map(function(x){ return x[0] + ': ' + x[1]; }).join('. ') + '.';
    }
    if(/ inclu| trae | viene | accesorio| que lleva /.test(t)) return (f.ac || []).length ? 'Incluye: ' + f.ac.join(', ') + '.' : 'Viene sin accesorios.';
    if(/compatib|funciona con|sirve con|que bateria|cual bateria|que cargador/.test(t)){ var cf = e.filter(function(x){ return /compatib|bateria|cargador/.test(norm(x[0])); }); return cf.length ? cf.map(function(x){ return x[0] + ': ' + x[1]; }).join('. ') + '.' : ''; }
    if(/ medida| mide | tamano| caja | dimension/.test(t)){ var mf = fila(/medida|tamano|dimension|longitud/); return mf ? mf[0] + ': ' + mf[1] + '.' + (f.me ? ' La caja mide ' + f.me + '.' : '') : f.me ? 'La caja mide ' + f.me + '.' : ''; }
    if(/para que sirve| uso | sirve | usar /.test(t) && f.ap) return primeraFrase(f.ap);
    var hits = e.filter(function(x){ return norm(x[0]).split(/[^a-z0-9]+/).some(function(w){ return w.length >= 4 && t.indexOf(' ' + w) >= 0; }); }).slice(0, 3);
    return hits.length ? hits.map(function(x){ return x[0] + ': ' + x[1]; }).join('. ') + '.' : '';
  }

  function _abrirLink(u){ try{ global.open(u, '_blank', 'noopener'); }catch(e){} }

  function _click(ev){
    var b = ev.target && ev.target.closest ? ev.target.closest('button') : null;
    if(!b) return;
    var raiz = b.closest('.tf');
    if(b.hasAttribute('data-tfterm')){ var d = global.document.getElementById(b.getAttribute('aria-controls')); if(d){ d.hidden = !d.hidden; b.setAttribute('aria-expanded', String(!d.hidden)); } return; }
    if(b.hasAttribute('data-tfmas')){ var r = b.parentNode.querySelector('[data-tfresto]'); if(r){ r.hidden = false; b.remove(); } return; }
    if(b.hasAttribute('data-tfver') && raiz){
      var abrir = b.getAttribute('aria-expanded') !== 'true';
      Array.prototype.forEach.call(raiz.querySelectorAll('[data-tfoculta]'), function(x){ x.hidden = !abrir; });
      b.setAttribute('aria-expanded', String(abrir)); b.textContent = abrir ? 'Ver menos' : 'Ver las ' + b.getAttribute('data-n');
      return;
    }
    var T = global.Tienda;
    if(!T) return;
    if(b.hasAttribute('data-tfir')){
      var c = b.getAttribute('data-tfir'), R = global.Recorrido;
      if(R && R.interno && R.interno() && R.interno().viendo && R.verProducto) R.verProducto(c); else T.abrirProducto(c, true);
      return;
    }
    var cod = b.getAttribute('data-tfpreguntar') || b.getAttribute('data-tfcompartir');
    var x = _ctx[cod];
    if(!x) return;
    var dat = T.datos ? T.datos() : null;
    if(b.hasAttribute('data-tfpreguntar')){ _abrirLink(T.linkWA(dat && dat.tel, 'Hola, tengo una duda sobre la ficha de *' + cod + '* ' + x.n + ': ')); return; }
    var link = 'https://total-tools-24ce8.web.app/tienda.html?c=' + encodeURIComponent((T._v && T._v.slug) || 'total') + '&p=' + encodeURIComponent(cod);
    var texto = textoCompartir(x.f, x.n, cod, link);
    var nav = global.navigator;
    if(nav && nav.share){ nav.share({title: x.n, text: texto}).catch(function(){}); return; }
    _abrirLink('https://wa.me/?text=' + encodeURIComponent(texto));
  }

  if(global.document && global.document.addEventListener) global.document.addEventListener('click', _click);

  global.FichaVista = {html: html, claves: claves, explicar: explicar, primeraFrase: primeraFrase, compatibles: compatibles, textoCompartir: textoCompartir, responder: responder, VISIBLES: VISIBLES};
})(window);
