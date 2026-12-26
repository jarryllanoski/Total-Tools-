(function(global){
  'use strict';

  var PDFJS_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var NO_HAY = /\b(no\s*hay|no\s*tengo|no\s*tenemos|agotad[oa]s?|sin\s*stock|no\s*disponible|no\s*queda|no)\b|❌|✖|✗/i;
  var SI_HAY = /\b(si|sí|hay|tengo|tenemos|ok|disponible|stock|ya)\b|✅|✔|👍/i;
  var PRECIO = /(?:s\/\.?\s*)?(\d{1,3}(?:,\d{3})+\.\d{2}|\d{1,6}[.,]\d{1,2})(?!\d)/gi;

  function _txt(v, max){ return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200); }
  function clave(c){ return String(c == null ? '' : c).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0'); }
  function _soles(n){ return 'S/ ' + Number(n || 0).toFixed(2); }
  function _num(s){ var t = String(s); if(/,\d{3}/.test(t) && /\.\d{2}$/.test(t)) t = t.replace(/,/g, ''); else t = t.replace(',', '.'); var n = parseFloat(t); return isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : ''; }
  function _hoy(ahora){ var d = new Date(ahora || Date.now()); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

  function proveedores(S){ return ((S && S.suppliers) || []).filter(function(p){ return p && p.id && p.tipo !== 'tienda'; }); }

  function activo(r){ return r && !r.enTienda && !r.compra && !r.quitado && (r.codigo || r.desc); }
  function hayEn(r){ var o = (r && r.ofertas) || {}; return Object.keys(o).filter(function(k){ return o[k] && o[k].hay === true; }); }
  function cubierto(r){ return !r || r.quitado || r.enTienda || !!r.compra || hayEn(r).length > 0; }

  function necesarios(S){
    var g = {}, orden = [];
    ((S && S.shipments) || []).forEach(function(s){
      if(!s || s.status !== 'EN PROCESO' || !Array.isArray(s.cotizItems)) return;
      s.cotizItems.forEach(function(r, idx){
        if(!activo(r)) return;
        var k = clave(r.codigo) || ('D' + clave(r.desc).slice(0, 30));
        if(!g[k]){ g[k] = {clave: k, codigo: _txt(r.codigo, 60), desc: _txt(r.desc, 160), cant: 0, refs: [], ofertas: {}}; orden.push(k); }
        var x = g[k];
        if(!x.desc && r.desc) x.desc = _txt(r.desc, 160);
        x.cant += parseInt(r.cant, 10) || 1;
        x.refs.push({pid: s.id, idx: idx, cant: parseInt(r.cant, 10) || 1, cliente: _txt(s.name, 60), proveedor: r.proveedor || '', espera: r.espera || ''});
        var o = r.ofertas || {};
        Object.keys(o).forEach(function(p){ if(o[p] && (!x.ofertas[p] || (o[p].t || 0) > (x.ofertas[p].t || 0))) x.ofertas[p] = o[p]; });
      });
    });
    return orden.map(function(k){ return g[k]; });
  }

  function _parecido(k){ return k.replace(/S/g, '5').replace(/[IL]/g, '1').replace(/B/g, '8').replace(/Z/g, '2').replace(/G/g, '6'); }
  function _codigoEn(linea, claves){
    var l = _parecido(clave(linea)), mejor = '';
    claves.forEach(function(k){ if(k.length >= 4 && l.indexOf(_parecido(k)) >= 0 && k.length > mejor.length) mejor = k; });
    return mejor;
  }

  function _datos(linea){
    var t = String(linea || '');
    var precios = [], m;
    PRECIO.lastIndex = 0;
    while((m = PRECIO.exec(t))) precios.push(_num(m[1]));
    precios = precios.filter(function(n){ return n !== ''; });
    var sinCod = t.replace(/\b[A-Z]{2,6}-?\d[A-Z0-9]{2,}\b/gi, ' ');
    var cant = '';
    var mc = sinCod.match(/(\d{1,4})\s*(?:und|unid|unidades|u|pzas?|pcs|cajas?)\b/i) || sinCod.match(/\bx\s*(\d{1,4})\b/i);
    if(mc) cant = parseInt(mc[1], 10);
    var no = NO_HAY.test(sinCod) && !/\bno\s*asignado\b/i.test(sinCod);
    var si = SI_HAY.test(sinCod);
    var precio = precios.length ? precios[precios.length - 1] : '';
    if(precios.length >= 2 && cant > 1 && Math.abs(precio - precios[precios.length - 2] * cant) < 0.05) precio = precios[precios.length - 2];
    return {precio: precio, cant: cant, no: no, si: si};
  }

  function leerRespuesta(texto, codigos){
    var claves = (codigos || []).map(clave).filter(Boolean);
    var lineas = String(texto || '').replace(/\r/g, '').split('\n').map(function(l){ return l.trim(); }).filter(Boolean);
    var out = {};
    for(var i = 0; i < lineas.length; i++){
      var k = _codigoEn(lineas[i], claves);
      if(!k) continue;
      var d = _datos(lineas[i]);
      for(var j = i + 1; j < Math.min(lineas.length, i + 3) && d.precio === '' && !d.no; j++){
        if(_codigoEn(lineas[j], claves)) break;
        var d2 = _datos(lineas[j]);
        if(d2.precio !== '' || d2.no || d2.si){ d = {precio: d2.precio, cant: d.cant || d2.cant, no: d2.no, si: d2.si}; break; }
      }
      var hay = d.no ? false : (d.precio !== '' || d.si) ? true : null;
      out[k] = {hay: hay, precio: hay === false ? '' : d.precio, cant: d.cant};
    }
    return out;
  }

  function guardarRespuesta(S, provId, mapa, fuente, ahora){
    var t = ahora || Date.now(), cambiados = [];
    ((S && S.shipments) || []).forEach(function(s){
      if(!s || s.status !== 'EN PROCESO' || !Array.isArray(s.cotizItems)) return;
      var tocado = false;
      s.cotizItems.forEach(function(r){
        if(!activo(r)) return;
        var x = mapa[clave(r.codigo)];
        if(!x || x.hay === null || x.hay === undefined) return;
        r.ofertas = Object.assign({}, r.ofertas || {});
        r.ofertas[provId] = {hay: !!x.hay, precio: x.hay ? (x.precio || '') : '', t: t, f: fuente || 'texto'};
        if(x.cant) r.ofertas[provId].cant = x.cant;
        tocado = true;
      });
      if(tocado) cambiados.push(s.id);
    });
    var p = proveedores(S).find(function(x){ return x.id === provId; });
    if(p) p.respuesta = {t: t, f: fuente || 'texto', n: Object.keys(mapa).filter(function(k){ return mapa[k].hay !== null; }).length};
    return cambiados;
  }

  function opciones(item, S){
    var provs = proveedores(S);
    return Object.keys(item.ofertas || {}).map(function(pid){
      var o = item.ofertas[pid], p = provs.find(function(x){ return x.id === pid; });
      return {proveedorId: pid, proveedor: p ? (p.name || 'Proveedor') : 'Proveedor', hay: o.hay === true, precio: o.precio === '' || o.precio == null ? '' : Number(o.precio), cant: o.cant || '', t: o.t || 0};
    }).filter(function(o){ return provs.some(function(p){ return p.id === o.proveedorId; }); }).sort(function(a, b){
      if(a.hay !== b.hay) return a.hay ? -1 : 1;
      if(a.precio === '' && b.precio !== '') return 1;
      if(b.precio === '' && a.precio !== '') return -1;
      return (a.precio || 0) - (b.precio || 0);
    });
  }

  function estadoDe(item, S){
    var op = opciones(item, S);
    if(op.some(function(o){ return o.hay; })) return 'hay';
    if(op.length) return 'nadie';
    return 'sin';
  }

  function comparar(S){
    var lista = necesarios(S).map(function(it){
      var op = opciones(it, S);
      var mejor = op.find(function(o){ return o.hay && o.precio !== ''; }) || op.find(function(o){ return o.hay; }) || null;
      var elegido = it.refs.every(function(r){ return r.proveedor && r.proveedor === it.refs[0].proveedor; }) ? it.refs[0].proveedor : '';
      return Object.assign({}, it, {opciones: op, mejor: mejor, elegido: elegido, estado: estadoDe(it, S)});
    });
    var tot = {}, peor = 0, mejorT = 0;
    lista.forEach(function(it){
      var conP = it.opciones.filter(function(o){ return o.hay && o.precio !== ''; });
      if(conP.length){ peor += conP[conP.length - 1].precio * it.cant; mejorT += conP[0].precio * it.cant; }
      var e = it.opciones.find(function(o){ return o.proveedorId === (it.elegido || (it.mejor && it.mejor.proveedorId)); });
      if(e && e.hay){ tot[e.proveedorId] = tot[e.proveedorId] || {proveedor: e.proveedor, total: 0, n: 0}; tot[e.proveedorId].total += (e.precio || 0) * it.cant; tot[e.proveedorId].n++; }
    });
    Object.keys(tot).forEach(function(k){ tot[k].total = Math.round(tot[k].total * 100) / 100; });
    return {items: lista, totales: tot, ahorro: Math.round((peor - mejorT) * 100) / 100,
      hay: lista.filter(function(i){ return i.estado === 'hay'; }).length, nadie: lista.filter(function(i){ return i.estado === 'nadie'; }).length, sin: lista.filter(function(i){ return i.estado === 'sin'; }).length};
  }

  function _ref(S, ref){
    var s = ((S && S.shipments) || []).find(function(x){ return x.id === ref.pid; });
    return s && s.cotizItems && s.cotizItems[ref.idx] ? {s: s, r: s.cotizItems[ref.idx]} : null;
  }

  function elegir(S, item, provId){
    var cambiados = [];
    item.refs.forEach(function(ref){
      var x = _ref(S, ref); if(!x) return;
      var o = (x.r.ofertas || {})[provId];
      x.r.proveedor = provId;
      if(o && o.precio !== '' && o.precio != null) x.r.costo = Number(o.precio);
      if(cambiados.indexOf(x.s.id) < 0) cambiados.push(x.s.id);
    });
    return cambiados;
  }

  function elegirMejores(S){
    var c = comparar(S), cambiados = [];
    c.items.forEach(function(it){
      if(!it.mejor) return;
      elegir(S, it, it.mejor.proveedorId).forEach(function(id){ if(cambiados.indexOf(id) < 0) cambiados.push(id); });
    });
    return cambiados;
  }

  function listos(S){
    return ((S && S.shipments) || []).filter(function(s){
      if(!s || s.status !== 'EN PROCESO' || !Array.isArray(s.cotizItems)) return false;
      var vivos = s.cotizItems.filter(function(r){ return r && !r.quitado && (r.codigo || r.desc); });
      return vivos.length > 0 && vivos.every(cubierto);
    });
  }

  function faltantes(S){
    var out = [];
    necesarios(S).forEach(function(it){
      if(estadoDe(it, S) !== 'nadie') return;
      it.refs.forEach(function(ref){ out.push({codigo: it.codigo, desc: it.desc, cant: ref.cant, cliente: ref.cliente, pid: ref.pid, idx: ref.idx, espera: ref.espera, proveedor: ref.proveedor}); });
    });
    return out;
  }

  function _hist(s, e, d){ if(global._histAgregar) global._histAgregar(s, e, d); }

  function decidir(S, ref, accion, dato, ahora){
    var x = _ref(S, ref); if(!x) return null;
    var r = x.r, s = x.s, cod = r.codigo || r.desc || 'producto';
    if(accion === 'otro'){
      if(!dato) return null;
      r.proveedor = dato; delete r.espera;
      r.decision = {a: 'otro', t: ahora || Date.now()};
      var p = proveedores(S).find(function(q){ return q.id === dato; });
      _hist(s, 'falta', cod + ': se pedirá a ' + (p ? p.name : 'otro proveedor'));
    } else if(accion === 'esperar'){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(String(dato || ''))) return null;
      r.espera = dato;
      r.decision = {a: 'esperar', t: ahora || Date.now()};
      _hist(s, 'falta', cod + ': esperar hasta ' + dato);
    } else if(accion === 'reemplazo'){
      if(!dato || !dato.codigo) return null;
      var antes = cod;
      r.codigo = _txt(dato.codigo, 60).toUpperCase(); r.desc = _txt(dato.desc, 200);
      if(dato.costo) r.costo = Number(dato.costo);
      if(dato.proveedor) r.proveedor = dato.proveedor;
      delete r.ofertas; delete r.espera;
      r.decision = {a: 'reemplazo', de: antes, t: ahora || Date.now()};
      _hist(s, 'falta', antes + ' se cambió por ' + r.codigo);
    } else if(accion === 'quitar'){
      r.quitado = {t: ahora || Date.now()};
      _hist(s, 'falta', cod + ' se quitó del pedido (no hay stock)');
    } else return null;
    return s;
  }

  function mensajeConsulta(prov, items, negocio){
    var l = (items || []).map(function(it){ return '• ' + (it.codigo ? it.codigo + ' ' : '') + _txt(it.desc, 60) + ' x' + it.cant; });
    return 'Hola ' + (prov && prov.name || '') + ', ' + (negocio ? 'te escribe ' + negocio + '. ' : '') + '¿tienes stock y precio de estos productos?\n' + l.join('\n') +
      '\n\nResponde por favor con el código, si hay o no y el precio. Gracias.';
  }

  function mensajeCliente(s, cod, desc){
    var n = String((s && s.name) || '').split(' ')[0];
    return 'Hola ' + n + ', te escribimos de tu pedido. Lamentablemente el producto ' + (cod ? cod + ' ' : '') + _txt(desc, 80) +
      ' no tiene stock con nuestros proveedores. ¿Te ofrecemos un producto similar o prefieres que lo quitemos del pedido y te devolvamos ese monto?';
  }

  var _v = {tab: 'resp', prov: '', vista: null, ocupado: false};
  function _el(id){ return global.document.getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _guardar(ids){ if(typeof global.save === 'function' && ids && ids.length) global.save(ids); }
  function _render(){ if(typeof global.render === 'function') global.render(); }

  var ESTILOS = '.cpr-hoja{position:fixed;inset:0;z-index:9990;display:none;align-items:flex-end;justify-content:center;background:color-mix(in srgb,var(--negro) 55%,transparent)}.cpr-hoja.on{display:flex}.cpr-cuerpo{width:min(680px,100vw);max-height:94vh;overflow:auto;background:var(--superficie);color:var(--texto);border-radius:16px 16px 0 0;padding:14px 16px 20px;border:1px solid var(--borde-fuerte);box-sizing:border-box}.cpr-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.cpr-cab h3{margin:0;font-size:16px}.cpr-x{min-width:36px;min-height:36px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.cpr-tabs{display:flex;gap:6px;margin-bottom:10px}.cpr-tab{flex:1;min-height:38px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:13px;font-weight:700;cursor:pointer}.cpr-tab[aria-selected="true"]{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.cpr-res{font-size:12px;color:var(--text2);margin:2px 0 10px}.cpr-card{border:1px solid var(--borde-fuerte);border-radius:12px;padding:10px 12px;margin-bottom:10px}.cpr-card h4{margin:0 0 4px;font-size:14px;display:flex;justify-content:space-between;gap:8px;align-items:center}.cpr-card small{color:var(--text2);font-size:11px}.cpr-acc{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.cpr-b{min-height:36px;padding:4px 10px;border-radius:9px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px}.cpr-b.pri{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.cpr-b[aria-pressed="true"]{background:color-mix(in srgb,var(--accion) 18%,transparent);border-color:var(--accion)}.cpr-op{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:center;padding:5px 6px;border-radius:8px;font-size:12px}.cpr-op.mejor{background:color-mix(in srgb,var(--green) 12%,transparent)}.cpr-op.no{opacity:.6}.cpr-p{font-variant-numeric:tabular-nums;text-align:right}.cpr-alto{color:var(--amber);font-size:11px}.cpr-sec{font-size:12px;font-weight:700;margin:14px 0 6px;text-transform:uppercase;letter-spacing:.5px;color:var(--text2)}.cpr-prev{width:100%;border-collapse:collapse;font-size:12px;margin-top:6px}.cpr-prev td{padding:4px;border-bottom:1px solid var(--borde)}.cpr-prev input[type=number]{width:80px;min-height:30px;border-radius:7px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit}.cpr-prev input[type=checkbox]{width:20px;height:20px}.cpr-area{width:100%;min-height:110px;border-radius:10px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:13px;padding:8px;box-sizing:border-box}.cpr-in{width:100%;min-height:40px;border-radius:10px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:13px;padding:6px 10px;box-sizing:border-box}.cpr-sel{min-height:36px;border-radius:9px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:12px;max-width:100%}.cpr-vacio{font-size:12px;color:var(--text2);padding:10px 0}.cpr-tot{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.cpr-chip{font-size:12px;padding:4px 9px;border-radius:999px;border:1px solid var(--borde-fuerte)}';

  function _pdfTexto(buf){
    return new Promise(function(ok, mal){
      if(global.pdfjsLib) return ok(global.pdfjsLib);
      var s = global.document.createElement('script'); s.src = PDFJS_SRC;
      s.onload = function(){ global.pdfjsLib ? ok(global.pdfjsLib) : mal(new Error('No se pudo cargar el lector de PDF')); };
      s.onerror = function(){ mal(new Error('No se pudo cargar el lector de PDF')); };
      global.document.head.appendChild(s);
    }).then(async function(pdfjs){
      try{ pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; }catch(e){}
      var doc = await pdfjs.getDocument({data: buf}).promise, acc = [];
      for(var p = 1; p <= Math.min(doc.numPages, 40); p++){
        var tc = await (await doc.getPage(p)).getTextContent(), filas = {};
        tc.items.forEach(function(it){ var y = Math.round((it.transform && it.transform[5]) || 0); (filas[y] = filas[y] || []).push({x: (it.transform && it.transform[4]) || 0, s: it.str}); });
        Object.keys(filas).map(Number).sort(function(a, b){ return b - a; }).forEach(function(y){ acc.push(filas[y].sort(function(a, b){ return a.x - b.x; }).map(function(o){ return o.s; }).join(' ')); });
      }
      return acc.join('\n');
    });
  }

  function _foto(file){
    return new Promise(function(ok, mal){
      var img = new global.Image(), url = global.URL.createObjectURL(file);
      img.onload = function(){
        var esc = Math.min(1, 1600 / Math.max(img.width, img.height));
        var c = global.document.createElement('canvas');
        c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        global.URL.revokeObjectURL(url);
        ok(c.toDataURL('image/jpeg', 0.8).split(',')[1]);
      };
      img.onerror = function(){ global.URL.revokeObjectURL(url); mal(new Error('No se pudo abrir la foto')); };
      img.src = url;
    });
  }

  async function _desdeLink(url){
    var u;
    try{ u = new URL(String(url || '').trim()); }catch(e){ throw new Error('Link inválido'); }
    if(u.protocol !== 'https:') throw new Error('Solo links https');
    var r;
    try{ r = await global.fetch(u.href, {credentials: 'omit'}); }catch(e){ throw new Error('Ese sitio no deja leer el link desde el panel: ábrelo, descarga el PDF o toma una captura y súbela'); }
    if(!r.ok) throw new Error('El link respondió ' + r.status);
    var tipo = r.headers.get('content-type') || '';
    if(/pdf/i.test(tipo)) return _pdfTexto(await r.arrayBuffer());
    var t = await r.text();
    return /html/i.test(tipo) ? t.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ') : t;
  }

  function _codigos(){ return necesarios(global.S).map(function(i){ return i.codigo; }).filter(Boolean); }

  function _vistaPrevia(provId, mapa, fuente){
    _v.vista = {prov: provId, mapa: mapa, fuente: fuente};
    pintar();
  }

  async function cargar(provId, tipo, dato){
    if(_v.ocupado) return;
    var msg = _el('cprMsg');
    var cods = _codigos();
    if(!cods.length){ _toast('No hay productos por cotizar (pedidos EN PROCESO sin comprar)'); return; }
    _v.ocupado = true;
    try{
      var texto = '';
      if(msg) msg.textContent = '⏳ Leyendo…';
      if(tipo === 'texto') texto = String(dato || '');
      else if(tipo === 'pdf') texto = await _pdfTexto(await dato.arrayBuffer());
      else if(tipo === 'link') texto = await _desdeLink(dato);
      else if(tipo === 'foto'){
        if(!global.Shalom || !global.Shalom.leerEtiqueta) throw new Error('Sin conexión con el servidor');
        var rv = await global.Shalom.leerEtiqueta(await _foto(dato), cods, 'documento');
        if(!rv || !rv.ok) throw new Error(rv && rv.motivo === 'VISION_APAGADA' ? 'Google Cloud Vision no está activado' : rv && rv.motivo === 'TOPE_DIA' ? 'Se llegó al tope de lecturas de hoy: súbelo en Configuración → 🛡 Seguridad' : 'No se pudo leer la foto');
        texto = rv.texto || '';
      }
      var mapa = leerRespuesta(texto, cods);
      if(msg) msg.textContent = '';
      if(!Object.keys(mapa).length) throw new Error('No encontré ninguno de los códigos pedidos. Revisa o pega el texto a mano');
      _vistaPrevia(provId, mapa, tipo);
    }catch(e){
      if(msg) msg.textContent = '⚠️ ' + ((e && e.message) || 'No se pudo leer');
    }finally{ _v.ocupado = false; }
  }

  function _guardarVista(){
    var v = _v.vista; if(!v) return;
    var S = global.S;
    Array.prototype.forEach.call(global.document.querySelectorAll('[data-pv]'), function(tr){
      var k = tr.getAttribute('data-pv'), x = v.mapa[k]; if(!x) return;
      var chk = tr.querySelector('input[type=checkbox]'), pr = tr.querySelector('input[type=number]');
      x.hay = !!(chk && chk.checked);
      x.precio = x.hay && pr && pr.value !== '' ? _num(pr.value) : '';
    });
    var ids = guardarRespuesta(S, v.prov, v.mapa, v.fuente);
    _guardar(ids);
    if(typeof global.save === 'function') global.save('supp:' + v.prov);
    var p = proveedores(S).find(function(x){ return x.id === v.prov; });
    if(global.Avisos && global.Avisos.anotar) global.Avisos.anotar({k: 'compra', i: '📥', t: 'Respuesta de ' + (p ? p.name : 'proveedor') + ' (' + Object.keys(v.mapa).length + ' productos)'}, {silencio: true});
    _v.vista = null;
    _toast('✅ Respuesta guardada');
    _render();
    _v.tab = 'comp';
    pintar();
  }

  function respHtml(S){
    var provs = proveedores(S), nec = necesarios(S);
    if(_v.vista){
      var v = _v.vista, p = provs.find(function(x){ return x.id === v.prov; }) || {};
      var filas = Object.keys(v.mapa).map(function(k){
        var x = v.mapa[k], it = nec.find(function(i){ return i.clave === k; }) || {};
        return '<tr data-pv="' + _esc(k) + '"><td><b>' + _esc(it.codigo || k) + '</b><br><small>' + _esc(String(it.desc || '').slice(0, 50)) + '</small></td>' +
          '<td><label><input type="checkbox"' + (x.hay !== false ? ' checked' : '') + ' aria-label="Hay stock"> hay</label></td>' +
          '<td><input type="number" step="0.01" min="0" value="' + (x.precio === '' ? '' : x.precio) + '" aria-label="Precio" placeholder="precio"></td></tr>';
      }).join('');
      return '<div class="cpr-card"><h4>Revisa lo que respondió ' + _esc(p.name || '') + '</h4><small>Corrige si algo se leyó mal y guarda.</small>' +
        '<table class="cpr-prev">' + filas + '</table><div class="cpr-acc"><button type="button" class="cpr-b pri" data-guardar>✅ Guardar respuesta</button><button type="button" class="cpr-b" data-cancelar>Cancelar</button></div></div>';
    }
    if(!provs.length) return '<div class="cpr-vacio">Agrega proveedores en 🏭 Proveedores ⚙️.</div>';
    var h = '<div class="cpr-res">' + nec.length + ' producto' + (nec.length === 1 ? '' : 's') + ' por cotizar de pedidos EN PROCESO. Pide cotización y carga lo que te respondan.</div>';
    return h + provs.map(function(p){
      var r = p.respuesta;
      var est = r && r.t ? '📥 respondió ' + new Date(r.t).toLocaleString('es-PE', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) + ' (' + r.n + ')' : (p.consulta && p.consulta.t ? '⏳ esperando respuesta' : 'sin consultar');
      var abierto = _v.prov === p.id;
      return '<div class="cpr-card"><h4>' + _esc(p.name || 'Proveedor') + ' <small>' + est + '</small></h4>' +
        '<div class="cpr-acc"><button type="button" class="cpr-b" data-consulta="' + _esc(p.id) + '">💬 Pedir cotización</button>' +
        '<label class="cpr-b">📄 PDF<input type="file" accept="application/pdf,.pdf" data-pdf="' + _esc(p.id) + '" hidden></label>' +
        '<label class="cpr-b">📷 Foto<input type="file" accept="image/*" data-foto="' + _esc(p.id) + '" hidden></label>' +
        '<button type="button" class="cpr-b" data-abrir="' + _esc(p.id) + '" aria-pressed="' + abierto + '">🔗 Link o 📝 texto</button></div>' +
        (abierto ? '<div style="margin-top:8px"><input class="cpr-in" id="cprLink" placeholder="Pega el link (https://…)" aria-label="Link de la cotización"><div class="cpr-acc"><button type="button" class="cpr-b" data-link="' + _esc(p.id) + '">🔗 Leer link</button></div>' +
          '<textarea class="cpr-area" id="cprTexto" placeholder="O pega aquí lo que te respondió por WhatsApp" aria-label="Texto de la respuesta"></textarea><div class="cpr-acc"><button type="button" class="cpr-b pri" data-texto="' + _esc(p.id) + '">📝 Leer texto</button></div></div>' : '') +
        '</div>';
    }).join('');
  }

  function _precioLista(pid, codigo){
    var M = global.StockMotor;
    if(!M || !M.estado || !M.estado().listo || !M.ofertaDe) return null;
    var o = M.ofertaDe(pid, codigo, M.estado());
    return o && o.costo ? o.costo : null;
  }

  function compHtml(S){
    var c = comparar(S);
    if(!c.items.length) return '<div class="cpr-vacio">No hay productos por cotizar.</div>';
    var tot = Object.keys(c.totales).map(function(k){ var t = c.totales[k]; return '<span class="cpr-chip">' + _esc(t.proveedor) + ': ' + t.n + ' · ' + _soles(t.total) + '</span>'; }).join('');
    var h = '<div class="cpr-res">✅ ' + c.hay + ' con stock · ❌ ' + c.nadie + ' nadie lo tiene · ⏳ ' + c.sin + ' sin respuesta' + (c.ahorro > 0 ? ' · ahorras ' + _soles(c.ahorro) + ' eligiendo lo más barato' : '') + '</div>' +
      (tot ? '<div class="cpr-tot">' + tot + '</div>' : '') +
      (c.hay ? '<button type="button" class="cpr-b pri" data-mejores style="width:100%;justify-content:center;margin-bottom:10px">⭐ Elegir lo más barato con stock</button>' : '');
    return h + c.items.map(function(it, k){
      var clientes = it.refs.map(function(r){ return r.cliente; }).filter(function(v, i, a){ return a.indexOf(v) === i; }).join(', ');
      var ops = it.opciones.length ? it.opciones.map(function(o){
        var lista = o.hay && o.precio !== '' ? _precioLista(o.proveedorId, it.codigo) : null;
        var elegido = it.elegido === o.proveedorId;
        return '<div class="cpr-op' + (it.mejor && it.mejor.proveedorId === o.proveedorId ? ' mejor' : '') + (o.hay ? '' : ' no') + '"><span>' + _esc(o.proveedor) + (it.mejor && it.mejor.proveedorId === o.proveedorId ? ' ⭐' : '') +
          (lista && o.precio > lista ? '<br><span class="cpr-alto">⚠️ más caro que su lista (' + _soles(lista) + ')</span>' : '') + '</span>' +
          '<span class="cpr-p">' + (o.hay ? (o.precio !== '' ? _soles(o.precio) : 'hay, sin precio') : '❌ no hay') + '</span>' +
          (o.hay ? '<button type="button" class="cpr-b" data-elegir="' + k + ':' + _esc(o.proveedorId) + '" aria-pressed="' + elegido + '">' + (elegido ? '✅ Elegido' : 'Elegir') + '</button>' : '<span></span>') + '</div>';
      }).join('') : '<div class="cpr-vacio">⏳ Ningún proveedor respondió todavía</div>';
      return '<div class="cpr-card"><h4><span>' + _esc(it.codigo || '—') + ' <small>x' + it.cant + '</small></span></h4><small>' + _esc(it.desc) + ' · ' + _esc(clientes) + '</small>' + ops + '</div>';
    }).join('');
  }

  function decHtml(S){
    var l = listos(S), f = faltantes(S), provs = proveedores(S);
    var h = '<div class="cpr-sec">✅ Listos para alistar (' + l.length + ')</div>';
    h += l.length ? l.map(function(s){
      return '<div class="cpr-card"><h4>' + _esc(s.name || 'Pedido') + ' <button type="button" class="cpr-b pri" data-listo="' + _esc(s.id) + '">Pasar a POR ALISTAR</button></h4><small>Todos sus productos tienen stock (en tienda, comprado o con proveedor que confirmó).</small></div>';
    }).join('') + (l.length > 1 ? '<button type="button" class="cpr-b pri" data-todos style="width:100%;justify-content:center">✅ Pasar los ' + l.length + ' a POR ALISTAR</button>' : '') : '<div class="cpr-vacio">Todavía ningún pedido tiene todo confirmado.</div>';
    h += '<div class="cpr-sec">❌ Ningún proveedor lo tiene (' + f.length + ')</div>';
    h += f.length ? f.map(function(x, k){
      var opProv = provs.map(function(p){ return '<option value="' + _esc(p.id) + '">' + _esc(p.name) + '</option>'; }).join('');
      return '<div class="cpr-card"><h4>' + _esc(x.codigo || '—') + ' <small>x' + x.cant + ' · ' + _esc(x.cliente) + '</small></h4><small>' + _esc(x.desc) + (x.espera ? ' · ⏳ esperando hasta ' + _esc(x.espera) : '') + '</small>' +
        '<div class="cpr-acc"><button type="button" class="cpr-b" data-dec="reemplazo:' + k + '">🔁 Reemplazo</button>' +
        '<select class="cpr-sel" data-otro="' + k + '" aria-label="Pedir a otro proveedor"><option value="">🏭 Otro proveedor…</option>' + opProv + '</select>' +
        '<button type="button" class="cpr-b" data-dec="esperar:' + k + '">📅 Esperar</button>' +
        '<button type="button" class="cpr-b" data-dec="quitar:' + k + '">❌ Quitar y avisar</button>' +
        '<button type="button" class="cpr-b" data-dec="anular:' + k + '">🗑️ Anular pedido</button></div><div id="cprDec' + k + '"></div></div>';
    }).join('') : '<div class="cpr-vacio">Nada pendiente.</div>';
    return h;
  }

  function pasarAPorAlistar(s){
    var antes = s.status;
    s.status = 'POR ALISTAR';
    _hist(s, 'estado', 'POR ALISTAR (stock confirmado con proveedores)');
    _guardar([s.id]);
    return function(){ s.status = antes; _guardar([s.id]); _render(); pintar(); };
  }

  function _pasar(lista){
    var deshacer = lista.map(pasarAPorAlistar);
    _render();
    var txt = lista.length === 1 ? (lista[0].name || 'Pedido') + ' pasó a POR ALISTAR' : lista.length + ' pedidos pasaron a POR ALISTAR';
    if(global.SiguientePaso && global.SiguientePaso.ofrecerDeshacer) global.SiguientePaso.ofrecerDeshacer(txt, function(){ deshacer.forEach(function(f){ f(); }); });
    else _toast('✅ ' + txt);
    pintar();
  }

  function _reemplazoUI(k, x){
    var box = _el('cprDec' + k); if(!box) return;
    var M = global.StockMotor;
    box.innerHTML = '<input class="cpr-in" data-rbus="' + k + '" placeholder="Buscar reemplazo en tus listas de proveedores" aria-label="Buscar reemplazo" value="' + _esc(String(x.desc || '').split(' ').slice(0, 3).join(' ')) + '"><div data-rres="' + k + '"></div>';
    var inp = box.querySelector('input'), res = box.querySelector('[data-rres]');
    var buscar = function(){
      if(!M || !M.buscar){ res.innerHTML = '<div class="cpr-vacio">Abre 📦 Stock una vez para buscar en tus listas.</div>'; return; }
      var l = M.buscar(inp.value).filter(function(r){ return clave(r.f[0]) !== clave(x.codigo); }).slice(0, 6);
      res.innerHTML = l.length ? l.map(function(r, i){ return '<div class="cpr-op"><span><b>' + _esc(r.f[0]) + '</b> ' + _esc(String(r.f[1]).slice(0, 50)) + '<br><small>' + _esc(r.fuente.meta.proveedor) + '</small></span><span class="cpr-p">' + (r.f[3] !== '' ? _soles(r.f[3]) : '') + '</span><button type="button" class="cpr-b" data-rpick="' + i + '">Usar</button></div>'; }).join('') : '<div class="cpr-vacio">Sin resultados</div>';
      Array.prototype.forEach.call(res.querySelectorAll('[data-rpick]'), function(b){ b.onclick = function(){
        var r = l[Number(b.getAttribute('data-rpick'))];
        var s = decidir(global.S, x, 'reemplazo', {codigo: r.f[0], desc: r.f[1], costo: r.f[3], proveedor: r.fuente.meta.proveedorId});
        if(s){ _guardar([s.id]); _render(); _toast('🔁 Cambiado por ' + r.f[0]); pintar(); }
      }; });
    };
    var preparar = (M && M.asegurar) ? M.asegurar() : Promise.resolve();
    Promise.resolve(preparar).then(buscar, buscar);
    inp.oninput = buscar;
  }

  function _decidirUI(acc, k){
    var x = faltantes(global.S)[k]; if(!x) return;
    var S = global.S, s;
    if(acc === 'reemplazo') return _reemplazoUI(k, x);
    if(acc === 'esperar'){
      var box = _el('cprDec' + k);
      box.innerHTML = '<div class="cpr-acc"><input type="date" class="cpr-sel" data-fecha="' + k + '" aria-label="Esperar hasta" value="' + _hoy(Date.now() + 3 * 864e5) + '"><button type="button" class="cpr-b pri" data-esperar="' + k + '">Guardar</button></div>';
      box.querySelector('[data-esperar]').onclick = function(){
        var f = box.querySelector('[data-fecha]').value;
        s = decidir(S, x, 'esperar', f);
        if(!s){ _toast('Elige una fecha'); return; }
        _guardar([s.id]);
        if(global.Avisos && global.Avisos.anotar) global.Avisos.anotar({k: 'compra', i: '📅', t: 'Esperar ' + (x.codigo || 'producto') + ' de ' + x.cliente + ' hasta ' + f}, {silencio: true});
        _toast('📅 Anotado: esperar hasta ' + f); pintar();
      };
      return;
    }
    if(acc === 'quitar'){
      s = decidir(S, x, 'quitar');
      if(!s) return;
      _guardar([s.id]); _render();
      var msg = mensajeCliente(s, x.codigo, x.desc);
      if(s.phone && typeof global.waOpen === 'function') global.waOpen(s.phone, msg);
      _toast('Quitado del pedido · mensaje para el cliente listo');
      pintar();
      return;
    }
    if(acc === 'anular'){
      cerrar();
      if(typeof global.openDel === 'function') global.openDel(x.pid);
    }
  }

  function _hoja(){
    var h = _el('cprHoja'); if(h) return h;
    if(!_el('cprEstilos')){ var st = global.document.createElement('style'); st.id = 'cprEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st); }
    h = global.document.createElement('div');
    h.id = 'cprHoja'; h.className = 'cpr-hoja';
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Comparar cotizaciones de proveedores');
    h.innerHTML = '<div class="cpr-cuerpo"><div class="cpr-cab"><h3>🏷 Cotizaciones de proveedores</h3><button type="button" class="cpr-x" data-cerrar aria-label="Cerrar" title="Cerrar">✕</button></div>' +
      '<div class="cpr-tabs" role="tablist"><button type="button" class="cpr-tab" role="tab" data-tab="resp">📥 Respuestas</button><button type="button" class="cpr-tab" role="tab" data-tab="comp">🏷 Comparar</button><button type="button" class="cpr-tab" role="tab" data-tab="dec">✅ Decidir</button></div>' +
      '<div class="cpr-res" id="cprMsg" aria-live="polite"></div><div id="cprCont"></div></div>';
    global.document.body.appendChild(h);
    h.addEventListener('click', function(e){
      if(e.target === h) return cerrar();
      var b = e.target.closest('button,select'); if(!b || b.tagName === 'SELECT') return;
      var S = global.S;
      if(b.hasAttribute('data-cerrar')) return cerrar();
      if(b.hasAttribute('data-tab')){ _v.tab = b.getAttribute('data-tab'); _v.vista = null; return pintar(); }
      if(b.hasAttribute('data-abrir')){ var id = b.getAttribute('data-abrir'); _v.prov = _v.prov === id ? '' : id; return pintar(); }
      if(b.hasAttribute('data-guardar')) return _guardarVista();
      if(b.hasAttribute('data-cancelar')){ _v.vista = null; return pintar(); }
      if(b.hasAttribute('data-texto')) return cargar(b.getAttribute('data-texto'), 'texto', (_el('cprTexto') || {}).value);
      if(b.hasAttribute('data-link')) return cargar(b.getAttribute('data-link'), 'link', (_el('cprLink') || {}).value);
      if(b.hasAttribute('data-consulta')){
        var p = proveedores(S).find(function(x){ return x.id === b.getAttribute('data-consulta'); });
        var nec = necesarios(S);
        if(!nec.length){ _toast('No hay productos por cotizar'); return; }
        var m = mensajeConsulta(p, nec, (S.config && S.config.name) || '');
        if(p.phone && typeof global.waOpen === 'function') global.waOpen(p.phone, m);
        else if(global.navigator.clipboard) global.navigator.clipboard.writeText(m).then(function(){ _toast('Mensaje copiado'); }, function(){});
        p.consulta = {t: Date.now(), n: nec.length};
        if(typeof global.save === 'function') global.save('supp:' + p.id);
        return pintar();
      }
      if(b.hasAttribute('data-mejores')){ _guardar(elegirMejores(S)); _render(); _toast('⭐ Elegido lo más barato con stock'); return pintar(); }
      if(b.hasAttribute('data-elegir')){
        var pr = b.getAttribute('data-elegir').split(':'), it = comparar(S).items[Number(pr[0])];
        if(it){ _guardar(elegir(S, it, pr.slice(1).join(':'))); _render(); pintar(); }
        return;
      }
      if(b.hasAttribute('data-listo')){ var s = S.shipments.find(function(x){ return x.id === b.getAttribute('data-listo'); }); if(s) _pasar([s]); return; }
      if(b.hasAttribute('data-todos')) return _pasar(listos(S));
      if(b.hasAttribute('data-dec')){ var d = b.getAttribute('data-dec').split(':'); return _decidirUI(d[0], Number(d[1])); }
    });
    h.addEventListener('change', function(e){
      var t = e.target;
      if(t.hasAttribute('data-pdf') && t.files[0]) return cargar(t.getAttribute('data-pdf'), 'pdf', t.files[0]);
      if(t.hasAttribute('data-foto') && t.files[0]) return cargar(t.getAttribute('data-foto'), 'foto', t.files[0]);
      if(t.hasAttribute('data-otro') && t.value){
        var x = faltantes(global.S)[Number(t.getAttribute('data-otro'))];
        var s = x && decidir(global.S, x, 'otro', t.value);
        if(s){ _guardar([s.id]); _render(); _toast('🏭 Irá en el Pedido del día de ese proveedor'); pintar(); }
      }
    });
    global.document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && h.classList.contains('on')) cerrar(); });
    return h;
  }

  function pintar(){
    var h = _el('cprHoja'); if(!h) return;
    Array.prototype.forEach.call(h.querySelectorAll('[data-tab]'), function(b){ b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === _v.tab)); });
    var S = global.S || {};
    _el('cprCont').innerHTML = _v.tab === 'comp' ? compHtml(S) : _v.tab === 'dec' ? decHtml(S) : respHtml(S);
  }

  function abrir(tab, prov){
    _v.tab = tab || 'resp'; _v.prov = prov || ''; _v.vista = null;
    var h = _hoja(); h.classList.add('on');
    var m = _el('cprMsg'); if(m) m.textContent = '';
    pintar();
  }
  function cerrar(){ var h = _el('cprHoja'); if(h) h.classList.remove('on'); _render(); }

  global.Comparar = {abrir: abrir, cerrar: cerrar, pintar: pintar, clave: clave, activo: activo, cubierto: cubierto, hayEn: hayEn, necesarios: necesarios, leerRespuesta: leerRespuesta,
    guardarRespuesta: guardarRespuesta, opciones: opciones, estadoDe: estadoDe, comparar: comparar, elegir: elegir, elegirMejores: elegirMejores, listos: listos, faltantes: faltantes,
    decidir: decidir, mensajeConsulta: mensajeConsulta, mensajeCliente: mensajeCliente, pasarAPorAlistar: pasarAPorAlistar, respHtml: respHtml, compHtml: compHtml, decHtml: decHtml, cargar: cargar};
})(window);
