(function(global){
  'use strict';

  var MS_URL = 'https://cdn.jsdelivr.net/npm/minisearch@7.1.2/dist/umd/index.js';
  var PDFJS_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var MAX_BYTES = 200 * 1024 * 1024;
  var MAX_FILAS = 300000;
  var MAX_RESULTADOS = 60;
  var VERSION_INDICE = 4;
  var COL = {
    c: /^\s*(c[oó]d(igo)?|sku|item|ref(erencia)?|modelo|parte|n[°º]?\s*parte)\b/i,
    d: /(desc|producto|nombre|art[ií]culo|detalle|concepto)/i,
    s: /(stock|cant(idad)?|saldo|disp|exist|unid)/i,
    p: /(precio|pvp|p\.?\s*v\.?|costo|valor|importe|tarifa|super|combo|mayorista|oferta|neto|dscto|desc(t|uento)?\.?\s*\d+\s*%)/i
  };
  var NO_STOCK = /(caja|master|mini|empaque|x\s*\d)/i;
  var COL_CAJA = /(unid.*caja|cant.*caja|caja|mini|empaque)/i;
  var PRECIO_RE = /^(s\/\.?\s*)?(?:\d{1,3}(?:[.,]\d{3})+|\d{1,6})[.,]\d{2}$/i;
  var CODIGO_CAT = /^[A-Z]{1,6}\d[A-Z0-9-]{2,15}$/;

  function clave(c){ return String(c == null ? '' : c).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0'); }
  function esPrecio(t){ return PRECIO_RE.test(String(t == null ? '' : t).trim()); }
  function esCodigoCat(t){
    var s = String(t == null ? '' : t).trim().toUpperCase();
    return s.length >= 5 && CODIGO_CAT.test(s) && (s.match(/\d/g) || []).length >= 3;
  }
  function minimo(lista){
    var v = (lista || []).filter(function(n){ return typeof n === 'number' && n > 0; });
    return v.length ? Math.min.apply(null, v) : '';
  }

  function _txt(v, max){
    return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200);
  }

  function norm(t){
    return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ.\-/ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function num(v){
    if(typeof v === 'number') return isFinite(v) ? Math.round(v * 100) / 100 : '';
    var t = String(v == null ? '' : v).replace(/[^0-9.,-]/g, '');
    if(!/[0-9]/.test(t)) return '';
    if(t.indexOf(',') >= 0 && t.indexOf('.') >= 0){
      t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
    } else if(t.indexOf(',') >= 0){
      t = /,\d{1,2}$/.test(t) ? t.replace(',', '.') : t.replace(/,/g, '');
    }
    var n = parseFloat(t);
    return isFinite(n) ? Math.round(n * 100) / 100 : '';
  }

  function textoCsv(buf){
    try{ return new global.TextDecoder('utf-8', {fatal: true}).decode(buf); }
    catch(e){ return new global.TextDecoder('windows-1252').decode(buf); }
  }

  function tipoArchivo(nombre, tipo){
    var n = String(nombre || '').toLowerCase(), t = String(tipo || '').toLowerCase();
    if(/\.pdf$/.test(n) || t === 'application/pdf') return 'pdf';
    if(/\.(xlsx|xls|csv)$/.test(n)) return 'tabla';
    return '';
  }

  function validarArchivo(f){
    if(!f) return 'Elige un archivo.';
    if(!tipoArchivo(f.name, f.type)) return 'Solo Excel (.xlsx, .xls), CSV o PDF.';
    if(f.size > MAX_BYTES) return 'Máximo 200 MB por archivo.';
    if(!f.size) return 'El archivo está vacío.';
    return '';
  }

  function detectarColumnas(aoa){
    var filas = Array.isArray(aoa) ? aoa : [];
    for(var i = 0; i < Math.min(filas.length, 30); i++){
      var f = filas[i] || [], m = {c: -1, d: -1, s: -1, p: -1, k: -1, ds: [], ps: []}, usadas = {};
      for(var j = 0; j < f.length; j++){
        var t = _txt(f[j], 60);
        if(!t || t.length > 40) continue;
        if(m.c < 0 && COL.c.test(t)){ m.c = j; usadas[j] = 1; continue; }
        if(COL.p.test(t)){ m.ps.push(j); usadas[j] = 1; continue; }
        if(COL.d.test(t)){ m.ds.push(j); usadas[j] = 1; continue; }
        if(m.k < 0 && COL_CAJA.test(t)){ m.k = j; usadas[j] = 1; continue; }
        if(m.s < 0 && COL.s.test(t) && !NO_STOCK.test(t)){ m.s = j; usadas[j] = 1; }
      }
      m.d = m.ds.length ? m.ds[0] : -1;
      m.p = m.ps.length ? m.ps[0] : -1;
      var n = Object.keys(usadas).length;
      if(n >= 2 && (m.c >= 0 || m.d >= 0)) return {fila: i, cols: m};
    }
    return {fila: -1, cols: {c: 0, d: 1, s: -1, p: -1, k: -1, ds: [1], ps: []}};
  }

  function filasDeTabla(aoa){
    var det = detectarColumnas(aoa), m = det.cols, out = [];
    var filas = Array.isArray(aoa) ? aoa : [];
    for(var i = det.fila + 1; i < filas.length && out.length < MAX_FILAS; i++){
      var f = filas[i] || [];
      var c = m.c >= 0 ? _txt(f[m.c], 60) : '';
      var d = _txt(m.ds.map(function(j){ return _txt(f[j], 200); }).filter(Boolean).join(' · '), 200);
      if(!c && !d) continue;
      var vals = m.ps.map(function(j){ return num(f[j]); });
      var nums = vals.filter(function(n){ return typeof n === 'number' && n > 0; });
      out.push([c, d, m.s >= 0 ? num(f[m.s]) : '', minimo(vals), m.k >= 0 ? (num(f[m.k]) || '') : '', nums.length > 1 ? Math.max.apply(null, nums) : '', '']);
    }
    return out;
  }

  function _piezas(items){
    return (items || []).filter(function(it){ return it && typeof it.str === 'string' && it.str.trim(); }).map(function(it){
      var tr = it.transform || [1, 0, 0, 1, 0, 0];
      return {s: it.str.trim(), x: tr[4], y: tr[5], h: Math.abs(tr[3]) || it.height || 10};
    });
  }

  function _lineas(piezas){
    var l = piezas.slice().sort(function(a, b){ return b.y - a.y || a.x - b.x; }), g = [];
    l.forEach(function(it){
      var u = g[g.length - 1];
      if(u && Math.abs(u.y - it.y) <= Math.max(2.5, it.h * 0.3)) u.items.push(it); else g.push({y: it.y, h: it.h, items: [it]});
    });
    g.forEach(function(u){ u.items.sort(function(a, b){ return a.x - b.x; }); u.texto = u.items.map(function(it){ return it.s; }).join(' '); });
    return g;
  }

  function _porColumnas(piezas){
    var cols = [];
    piezas.slice().sort(function(a, b){ return a.x - b.x; }).forEach(function(it){
      var c = cols.filter(function(k){ return Math.abs(k.x - it.x) <= 25; })[0];
      if(c) c.items.push(it); else cols.push({x: it.x, items: [it]});
    });
    return cols.sort(function(a, b){ return a.x - b.x; }).map(function(c){ return c.items; });
  }

  function _ruido(t){ return esPrecio(t) || /^\d+$/.test(t) || /^(cant\.?\s*x|caja|precio|desc(t|to)?\.?\s*\d|s\/\.?$)/i.test(t); }

  function _entero(t){ return /^\d{1,5}$/.test(String(t || '').trim()) ? parseInt(t, 10) : ''; }

  function filasDeCatalogo(items, pag){
    var p = _piezas(items);
    var anclas = p.filter(function(it){ return esCodigoCat(it.s); });
    if(!anclas.length) return null;
    var conPrecio = anclas.filter(function(a){
      return p.some(function(it){ return it.x > a.x && Math.abs(it.y - a.y) <= Math.max(3, a.h * 0.6) && esPrecio(it.s); });
    });
    var out = [];
    var pg = pag || '';
    if(conPrecio.length * 2 >= anclas.length){
      var ord = conPrecio.slice().sort(function(a, b){ return b.y - a.y; });
      ord.forEach(function(a, i){
        var ant = ord[i - 1], sig = ord[i + 1];
        var abajo = sig ? (a.y + sig.y) / 2 : a.y - (ant ? (ant.y - a.y) / 2 : a.h * 8);
        var arriba = ant ? (ant.y + a.y) / 2 : a.y + (a.y - abajo);
        var banda = p.filter(function(it){ return it !== a && it.x > a.x && it.y <= arriba && it.y > abajo && !esCodigoCat(it.s); });
        var enFila = banda.filter(function(it){ return Math.abs(it.y - a.y) <= Math.max(3, a.h * 0.6); });
        var misma = enFila.filter(function(it){ return esPrecio(it.s); });
        var precios = (misma.length ? misma : banda.filter(function(it){ return esPrecio(it.s); })).map(function(it){ return num(it.s); });
        var xPrecio = misma.length ? Math.min.apply(null, misma.map(function(it){ return it.x; })) : Infinity;
        var cols = _porColumnas(banda.filter(function(it){ return !_ruido(it.s); }));
        var texto = cols.length ? _lineas(cols[0]).map(function(l){ return l.texto; }).join(' ') : '';
        var enteros = enFila.filter(function(it){ return it.x > xPrecio && _entero(it.s) !== ''; }).sort(function(x1, x2){ return x1.x - x2.x; }).map(function(it){ return _entero(it.s); });
        var ordenP = (misma.length ? misma : []).slice().sort(function(x1, x2){ return x1.x - x2.x; }).map(function(it){ return num(it.s); });
        out.push([_txt(a.s, 60).toUpperCase(), _txt(texto, 200), '', minimo(precios), enteros.length ? enteros[0] : '', precios.length ? Math.max.apply(null, precios) : '', pg, ordenP.length ? ordenP : precios, enteros]);
      });
      return out;
    }
    var xs = anclas.map(function(a){ return a.x; }).sort(function(a, b){ return a - b; });
    anclas.forEach(function(a){
      var der = xs.filter(function(x){ return x > a.x + 20; })[0];
      var izq = a.x - 8, limDer = der == null ? Infinity : der - 8;
      var debajo = anclas.filter(function(b){ return b !== a && Math.abs(b.x - a.x) <= 20 && b.y < a.y - 1; }).sort(function(b1, b2){ return b2.y - b1.y; })[0];
      var piso = debajo ? debajo.y + debajo.h * 0.8 : -Infinity;
      var tarjeta = p.filter(function(it){ return it !== a && it.x >= izq && it.x < limDer && it.y < a.y - Math.max(2, a.h * 0.4) && it.y > piso; });
      var lineas = _lineas(tarjeta.filter(function(it){ return !_ruido(it.s) && !esCodigoCat(it.s); }));
      var desc = [], prev = a;
      for(var k = 0; k < lineas.length && desc.length < 3; k++){
        var l = lineas[k];
        var lim = desc.length ? Math.min(prev.h, l.h) * 1.8 : a.h * 4;
        if(prev.y - l.y > lim) break;
        desc.push(l.texto); prev = l;
      }
      var pr = tarjeta.filter(function(it){ return esPrecio(it.s); });
      var yPr = pr.length ? pr[0].y : null;
      var cj = yPr == null ? null : tarjeta.filter(function(it){ return _entero(it.s) !== '' && Math.abs(it.y - yPr) <= Math.max(3, it.h * 0.6); }).sort(function(x1, x2){ return x1.x - x2.x; })[0];
      var vals = pr.slice().sort(function(x1, x2){ return x1.x - x2.x; }).map(function(it){ return num(it.s); });
      out.push([_txt(a.s, 60).toUpperCase(), _txt(desc.join(' '), 200), '', minimo(vals), cj ? _entero(cj.s) : '', vals.length ? Math.max.apply(null, vals.filter(function(n){ return typeof n === 'number'; })) : '', pg, vals, cj ? [_entero(cj.s)] : []]);
    });
    return out;
  }

  function limpiarFilas(filas){
    var l = (filas || []).filter(function(f){ return f && (f[0] || typeof f[3] === 'number'); });
    var conCodigo = l.filter(function(f){ return f[0]; }).length;
    return conCodigo * 2 >= l.length ? l.filter(function(f){ return f[0]; }) : l;
  }

  function filasDePagina(items, pag){
    var cat = filasDeCatalogo(items, pag);
    return cat && cat.length ? cat : filasDeLineas(lineasDePagina(items));
  }

  var CODIGO = /^(?=[A-Z0-9.\-/]*\d)[A-Z0-9][A-Z0-9.\-/]{2,24}$/i;

  function filaDeLinea(linea){
    var t = _txt(linea, 300);
    if(t.length < 3) return null;
    var partes = t.split(' ');
    var c = '', i0 = 0;
    if(CODIGO.test(partes[0]) && !/^\d+([.,]\d+)?$/.test(partes[0])){ c = partes[0]; i0 = 1; }
    var resto = partes.slice(i0);
    var p = '', s = '';
    if(resto.length > 1 && /^(s\/\.?)?\d{1,3}([.,]\d{3})*[.,]\d{2}$/i.test(resto[resto.length - 1])){ p = num(resto.pop()); }
    if(resto.length > 1 && /^\d{1,6}$/.test(resto[resto.length - 1])){ s = num(resto.pop()); }
    var d = _txt(resto.join(' '), 200);
    if(!d && !c) return null;
    return [c, d, s, p];
  }

  function filasDeLineas(lineas){
    var out = [];
    (Array.isArray(lineas) ? lineas : []).forEach(function(l){
      if(out.length >= MAX_FILAS) return;
      var f = filaDeLinea(l);
      if(f) out.push(f);
    });
    return out;
  }

  function lineasDePagina(items){
    var l = (items || []).filter(function(it){ return it && typeof it.str === 'string' && it.str.trim(); }).map(function(it){
      return {s: it.str, x: it.transform ? it.transform[4] : 0, y: it.transform ? it.transform[5] : 0};
    }).sort(function(a, b){ return b.y - a.y || a.x - b.x; });
    var grupos = [];
    l.forEach(function(it){
      var g = grupos[grupos.length - 1];
      if(g && Math.abs(g.y - it.y) <= 2.5) g.items.push(it); else grupos.push({y: it.y, items: [it]});
    });
    return grupos.map(function(g){ return g.items.sort(function(a, b){ return a.x - b.x; }).map(function(it){ return it.s; }).join(' '); });
  }

  function buscarSimple(fuentes, q, max){
    var terms = norm(q).split(' ').filter(function(x){ return x.length > 1 || /\d/.test(x); });
    if(!terms.length) return [];
    var out = [];
    (fuentes || []).forEach(function(fu){
      (fu.filas || []).forEach(function(f){
        if(out.length >= (max || MAX_RESULTADOS)) return;
        var h = norm(f[0] + ' ' + f[1]);
        if(terms.every(function(t){ return h.indexOf(t) >= 0; })) out.push({f: f, fuente: fu});
      });
    });
    return out;
  }

  function cargarScript(src, global_){
    if(global[global_]) return Promise.resolve(global[global_]);
    return new Promise(function(ok, mal){
      var s = global.document.createElement('script');
      s.src = src;
      s.onload = function(){ global[global_] ? ok(global[global_]) : mal(new Error(global_)); };
      s.onerror = function(){ mal(new Error(global_)); };
      global.document.head.appendChild(s);
    });
  }

  function _storageUrl(path){
    var base = (global.FBConfig && global.FBConfig.STORAGE_BASE) || 'https://firebasestorage.googleapis.com/v0/b/total-tools-24ce8.firebasestorage.app/o';
    return base + '/' + encodeURIComponent(path);
  }

  async function _token(){
    if(typeof global._authToken !== 'function') throw new Error('Inicia sesión de nuevo');
    return global._authToken();
  }

  async function subir(path, blob, tipo, alAvance){
    var tok = await _token();
    return new Promise(function(ok, mal){
      var x = new global.XMLHttpRequest();
      x.open('POST', _storageUrl(path) + '?uploadType=media&name=' + encodeURIComponent(path));
      x.setRequestHeader('Content-Type', tipo || 'application/octet-stream');
      x.setRequestHeader('Authorization', 'Bearer ' + tok);
      if(x.upload && alAvance) x.upload.onprogress = function(e){ if(e.lengthComputable) alAvance(e.loaded / e.total); };
      x.onload = function(){
        if(!(x.status >= 200 && x.status < 300)) return mal(new Error('No se pudo subir (' + x.status + ')'));
        var j = null; try{ j = JSON.parse(x.responseText || 'null'); }catch(e){}
        ok({llave: j && typeof j.downloadTokens === 'string' ? j.downloadTokens.split(',')[0] : ''});
      };
      x.onerror = function(){ mal(new Error('Sin conexión al subir')); };
      x.send(blob);
    });
  }

  async function bajar(path, llave){
    var fallos = [];
    if(llave && /^[A-Za-z0-9-]{10,80}$/.test(llave)){
      try{
        var r0 = await global.fetch(_storageUrl(path) + '?alt=media&token=' + encodeURIComponent(llave));
        if(r0.ok) return r0;
        fallos.push('llave ' + r0.status);
      }catch(e){ fallos.push('llave: ' + ((e && e.message) || 'error')); }
    }
    var tok = await _token();
    try{
      var r = await global.fetch(_storageUrl(path) + '?alt=media', {headers: {'Authorization': 'Bearer ' + tok}});
      if(r.ok) return r;
      fallos.push('sesión ' + r.status);
    }catch(e){ fallos.push('sesión: ' + ((e && e.message) || 'error')); }
    try{
      var buf = await _bajarXhr(_storageUrl(path) + '?alt=media', tok);
      return new global.Response(buf);
    }catch(e){ fallos.push('xhr: ' + ((e && e.message) || 'error')); }
    throw new Error('No se pudo leer el índice (' + fallos.join(' · ') + ')');
  }

  async function borrarArchivo(path){
    var tok = await _token();
    var r = await global.fetch(_storageUrl(path), {method: 'DELETE', headers: {'Authorization': 'Bearer ' + tok}});
    if(!r.ok && r.status !== 404) throw new Error('No se pudo borrar (' + r.status + ')');
  }

  async function comprimir(texto){
    if(typeof global.CompressionStream !== 'function') return {blob: new Blob([texto], {type: 'application/json'}), gz: false};
    var s = new Blob([texto]).stream().pipeThrough(new global.CompressionStream('gzip'));
    return {blob: await new Response(s).blob(), gz: true};
  }

  async function descomprimir(r, gz){
    if(!gz) return r.text();
    var s = r.body.pipeThrough(new global.DecompressionStream('gzip'));
    return new Response(s).text();
  }

  var DB = 'tt_stock';
  function _db(){
    return new Promise(function(ok, mal){
      try{
        var q = global.indexedDB.open(DB, 1);
        q.onupgradeneeded = function(){ q.result.createObjectStore('indices'); };
        q.onsuccess = function(){ ok(q.result); };
        q.onerror = function(){ mal(q.error); };
      }catch(e){ mal(e); }
    });
  }
  async function cacheLeer(id){
    try{
      var db = await _db();
      return await new Promise(function(ok){ var r = db.transaction('indices').objectStore('indices').get(id); r.onsuccess = function(){ ok(r.result || null); }; r.onerror = function(){ ok(null); }; });
    }catch(e){ return null; }
  }
  async function cacheGuardar(id, valor){
    try{
      var db = await _db();
      await new Promise(function(ok){ var t = db.transaction('indices', 'readwrite'); t.objectStore('indices').put(valor, id); t.oncomplete = ok; t.onerror = ok; });
    }catch(e){}
  }
  async function cacheBorrar(id){
    try{
      var db = await _db();
      await new Promise(function(ok){ var t = db.transaction('indices', 'readwrite'); t.objectStore('indices').delete(id); t.oncomplete = ok; t.onerror = ok; });
    }catch(e){}
  }

  async function leerArchivo(f, alPaso){
    var tipo = tipoArchivo(f.name, f.type);
    var buf = await f.arrayBuffer();
    if(tipo === 'tabla'){
      alPaso && alPaso('Leyendo Excel…');
      var XLSX = await (global.cargarXLSX ? global.cargarXLSX() : cargarScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'XLSX'));
      var csv = /\.csv$/i.test(String(f.name || ''));
      var wb = csv ? XLSX.read(textoCsv(buf), {type: 'string', dense: true, raw: true}) : XLSX.read(buf, {type: 'array', dense: true});
      var filas = [];
      wb.SheetNames.forEach(function(n){
        if(filas.length >= MAX_FILAS) return;
        var aoa = XLSX.utils.sheet_to_json(wb.Sheets[n], {header: 1, raw: true, defval: ''});
        filas = filas.concat(filasDeTabla(aoa)).slice(0, MAX_FILAS);
      });
      return filas;
    }
    alPaso && alPaso('Leyendo PDF…');
    var pdfjs = await cargarScript(PDFJS_SRC, 'pdfjsLib');
    try{ pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; }catch(e){}
    var doc = await pdfjs.getDocument({data: buf}).promise;
    var filasPdf = [];
    for(var i = 1; i <= doc.numPages; i++){
      if(i % 10 === 0 && alPaso) alPaso('Leyendo PDF… página ' + i + ' de ' + doc.numPages);
      var pg = await doc.getPage(i);
      var tc = await pg.getTextContent();
      filasPdf = filasPdf.concat(filasDePagina(tc.items, i));
      if(pg.cleanup) pg.cleanup();
      if(filasPdf.length >= MAX_FILAS) break;
    }
    return limpiarFilas(filasPdf).slice(0, MAX_FILAS);
  }

  function nuevoId(){ return 'st_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  function repetidos(filas){
    var v = {}, n = 0;
    (filas || []).forEach(function(f){ var c = clave(f[0]); if(c.length < 3) return; if(v[c]) n++; v[c] = 1; });
    return n;
  }

  function filasExcel(fuente){
    var m = (fuente && fuente.meta) || {};
    var filas = (fuente && fuente.filas) || [];
    function moda(k, tope){
      var c = {}, mejor = 1, n = 0;
      filas.forEach(function(f){ if(Array.isArray(f[k]) && f[k].length){ var l = Math.min(tope, f[k].length); c[l] = (c[l] || 0) + 1; } });
      Object.keys(c).forEach(function(l){ if(c[l] > n){ n = c[l]; mejor = Number(l); } });
      return mejor;
    }
    var np = moda(7, 6), ne = moda(8, 4);
    var cab = ['Código', 'Descripción', 'Costo (más bajo)'];
    for(var i = 1; i <= np; i++) cab.push('Precio ' + i);
    if(ne === 2) cab.push('Mini', 'Master');
    else { cab.push('Unidades por caja'); for(var j = 2; j <= ne; j++) cab.push('Cantidad ' + j); }
    cab.push('Proveedor', 'Página');
    return [cab].concat(filas.map(function(f){
      var ps = Array.isArray(f[7]) ? f[7] : (f[5] !== undefined && f[5] !== '' ? [f[5]] : []);
      var es = Array.isArray(f[8]) ? f[8] : (f[4] !== undefined && f[4] !== '' ? [f[4]] : []);
      var r = [f[0] || '', f[1] || '', f[3] === '' ? '' : f[3]];
      for(var a = 0; a < np; a++) r.push(ps[a] === undefined ? '' : ps[a]);
      r.push(es[0] === undefined ? '' : es[0]);
      for(var b = 1; b < ne; b++) r.push(es[b] === undefined ? '' : es[b]);
      r.push(m.proveedor || '', f[6] === undefined ? '' : f[6]);
      return r;
    }));
  }

  async function descargarExcel(fuente){
    var XLSX = await (global.cargarXLSX ? global.cargarXLSX() : cargarScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js', 'XLSX'));
    var ws = XLSX.utils.aoa_to_sheet(filasExcel(fuente));
    ws['!cols'] = [{wch: 16}, {wch: 60}, {wch: 12}, {wch: 12}, {wch: 10}, {wch: 16}, {wch: 8}];
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Lista');
    var base = String((fuente.meta && (fuente.meta.proveedor + ' ' + fuente.meta.nombre)) || 'lista').replace(/\.[a-z0-9]+$/i, '').replace(/[^\w\- ]+/g, '').trim().slice(0, 60) || 'lista';
    XLSX.writeFile(wb, base + ' (limpio).xlsx');
    return true;
  }

  function conPrecio(filas){ return (filas || []).filter(function(f){ return typeof f[3] === 'number' && f[3] > 0; }).length; }

  async function _guardarIndice(id, filas, alPaso){
    var c = await comprimir(JSON.stringify({v: VERSION_INDICE, filas: filas}));
    alPaso && alPaso('Guardando índice…');
    var r = await subir('stock/' + id + '/indice.json' + (c.gz ? '.gz' : ''), c.blob, c.gz ? 'application/gzip' : 'application/json');
    return {gz: c.gz, llave: (r && r.llave) || ''};
  }

  async function agregarFilas(filas, proveedor, nombre, extra, alPaso){
    if(!filas.length) throw new Error('No se encontraron productos en el archivo');
    var id = (extra && extra.id) || nuevoId();
    var gi = await _guardarIndice(id, filas, alPaso), gz = gi.gz;
    var meta = Object.assign({id: id, nombre: _txt(nombre, 120), proveedorId: _txt(proveedor && proveedor.id, 80), proveedor: _txt(proveedor && proveedor.name, 80) || 'Sin proveedor',
      tipo: '', filas: filas.length, conPrecio: conPrecio(filas), bytes: 0, gz: gz, version: VERSION_INDICE, subido: Date.now(), original: ''}, extra || {});
    meta.gz = gz; meta.llave = gi.llave; meta.version = VERSION_INDICE; meta.filas = filas.length; meta.conPrecio = conPrecio(filas); meta.repetidos = repetidos(filas);
    if(global._fbStockGuardar) await global._fbStockGuardar(id, meta);
    await cacheGuardar(id, {subido: meta.subido, version: meta.version, filas: filas});
    return {meta: meta, filas: filas};
  }

  async function agregar(f, proveedor, alPaso){
    var mal = validarArchivo(f);
    if(mal) throw new Error(mal);
    var filas = await leerArchivo(f, alPaso);
    if(!filas.length) throw new Error('No se encontraron productos en el archivo');
    var id = nuevoId();
    var ext = (String(f.name).toLowerCase().match(/\.([a-z0-9]+)$/) || ['', 'bin'])[1];
    alPaso && alPaso('Subiendo archivo…');
    await subir('stock/' + id + '/original.' + ext, f, f.type || 'application/octet-stream', function(x){ alPaso && alPaso('Subiendo archivo… ' + Math.round(x * 100) + '%'); });
    return agregarFilas(filas, proveedor, f.name, {id: id, tipo: ext, bytes: f.size, original: 'stock/' + id + '/original.' + ext}, alPaso);
  }

  function _bajarXhr(url, tok, alAvance){
    return new Promise(function(ok, mal){
      var x = new global.XMLHttpRequest();
      x.open('GET', url);
      x.responseType = 'arraybuffer';
      x.timeout = 300000;
      x.setRequestHeader('Authorization', 'Bearer ' + tok);
      x.onprogress = function(e){ if(alAvance && e.lengthComputable) alAvance(e.loaded / e.total); };
      x.onload = function(){ x.status >= 200 && x.status < 300 ? ok(x.response) : mal(new Error('la nube respondió ' + x.status)); };
      x.onerror = function(){ mal(new Error('sin respuesta de la nube')); };
      x.ontimeout = function(){ mal(new Error('tardó demasiado')); };
      x.send();
    });
  }

  async function bajarOriginal(path, alAvance){
    var ultimo = null;
    for(var i = 0; i < 2; i++){
      try{ return await _bajarXhr(_storageUrl(path) + '?alt=media', await _token(), alAvance); }
      catch(e){ ultimo = e; }
    }
    throw ultimo;
  }

  async function reindexar(meta, alPaso){
    if(!meta.original) return null;
    alPaso && alPaso('Actualizando la lectura de ' + meta.nombre + '…');
    var buf = await bajarOriginal(meta.original, function(x){ alPaso && alPaso('Bajando ' + meta.nombre + '… ' + Math.round(x * 100) + '%'); });
    var r = {arrayBuffer: function(){ return Promise.resolve(buf); }};
    alPaso && alPaso('Leyendo ' + meta.nombre + ' (' + _mb(meta.bytes) + ')…');
    var archivo = {name: meta.nombre || ('archivo.' + meta.tipo), type: meta.tipo === 'pdf' ? 'application/pdf' : '', size: meta.bytes || 1,
      arrayBuffer: function(){ return r.arrayBuffer(); }};
    var filas = await leerArchivo(archivo, alPaso);
    if(!filas.length) return null;
    var gi = await _guardarIndice(meta.id, filas, alPaso);
    var nueva = Object.assign({}, meta, {gz: gi.gz, llave: gi.llave, version: VERSION_INDICE, filas: filas.length, conPrecio: conPrecio(filas), indexado: Date.now()});
    if(global._fbStockGuardar) await global._fbStockGuardar(meta.id, nueva);
    Object.assign(meta, nueva);
    await cacheGuardar(meta.id, {subido: meta.subido, version: meta.version, filas: filas});
    return filas;
  }

  async function reemplazar(meta, f, alPaso){
    var mal = validarArchivo(f);
    if(mal) throw new Error(mal);
    var filas = await leerArchivo(f, alPaso);
    if(!filas.length) throw new Error('No se encontraron productos en el archivo');
    var ext = (String(f.name).toLowerCase().match(/\.([a-z0-9]+)$/) || ['', 'bin'])[1];
    var original = 'stock/' + meta.id + '/original.' + ext;
    alPaso && alPaso('Subiendo archivo…');
    await subir(original, f, f.type || 'application/octet-stream', function(x){ alPaso && alPaso('Subiendo archivo… ' + Math.round(x * 100) + '%'); });
    var gi = await _guardarIndice(meta.id, filas, alPaso);
    var nueva = Object.assign({}, meta, {nombre: _txt(f.name, 120), tipo: ext, bytes: f.size, original: original, gz: gi.gz, llave: gi.llave, version: VERSION_INDICE, filas: filas.length, conPrecio: conPrecio(filas), repetidos: repetidos(filas), indexado: Date.now()});
    delete nueva.errorLectura;
    if(global._fbStockGuardar) await global._fbStockGuardar(meta.id, nueva);
    Object.assign(meta, nueva);
    delete meta.errorLectura;
    await cacheGuardar(meta.id, {subido: meta.subido, version: meta.version, filas: filas});
    return filas;
  }

  var _llavesEnCurso = {};
  function ponerLlave(meta, filas){
    if(_llavesEnCurso[meta.id]) return _llavesEnCurso[meta.id];
    _llavesEnCurso[meta.id] = _guardarIndice(meta.id, filas).then(function(gi){
      if(!gi.llave) return false;
      meta.gz = gi.gz; meta.llave = gi.llave;
      return global._fbStockGuardar ? global._fbStockGuardar(meta.id, {gz: gi.gz, llave: gi.llave}).then(function(){ return true; }) : true;
    }).catch(function(){ return false; }).then(function(v){ delete _llavesEnCurso[meta.id]; return v; });
    return _llavesEnCurso[meta.id];
  }

  async function listar(){
    var l = global._fbStockListar ? await global._fbStockListar() : [];
    return (l || []).filter(function(x){ return x && x.id && x.subido; }).sort(function(a, b){ return b.subido - a.subido; });
  }

  async function filasDe(meta, alPaso){
    if(!(meta.version >= VERSION_INDICE) && meta.original){
      var fallo = '';
      var nuevas = await reindexar(meta, alPaso).catch(function(e){ fallo = (e && e.message) || 'error'; return null; });
      if(nuevas) return nuevas;
      meta.errorLectura = 'no se pudo volver a leer (' + (fallo || 'sin productos') + '): muestra la lectura vieja. Toca 📂 y elige el mismo archivo de tu equipo';
    }
    var c = await cacheLeer(meta.id);
    if(c && c.subido === meta.subido && (c.version || 1) === (meta.version || 1) && Array.isArray(c.filas)){
      if(!meta.llave && c.filas.length) ponerLlave(meta, c.filas);
      return c.filas;
    }
    var r = await bajar('stock/' + meta.id + '/indice.json' + (meta.gz ? '.gz' : ''), meta.llave);
    var j = JSON.parse(await descomprimir(r, meta.gz));
    var filas = Array.isArray(j && j.filas) ? j.filas : [];
    await cacheGuardar(meta.id, {subido: meta.subido, version: meta.version || 1, filas: filas});
    return filas;
  }

  async function quitar(meta){
    if(meta.original) await borrarArchivo(meta.original).catch(function(){});
    await borrarArchivo('stock/' + meta.id + '/indice.json' + (meta.gz ? '.gz' : '')).catch(function(){});
    if(global._fbStockBorrar) await global._fbStockBorrar(meta.id);
    await cacheBorrar(meta.id);
  }

  var _estado = {fuentes: [], ms: null, listo: false, porClave: {}};
  var _asegurando = null;

  function indexarClaves(fuentes){
    var m = {};
    (fuentes || []).forEach(function(fu, k){
      (fu.filas || []).forEach(function(f, i){
        var c = clave(f[0]);
        if(c.length >= 3) (m[c] = m[c] || []).push({k: k, i: i});
      });
    });
    return m;
  }

  function ordenarOfertas(l){
    return l.slice().sort(function(a, b){
      var pa = typeof a.costo === 'number' ? a.costo : Infinity, pb = typeof b.costo === 'number' ? b.costo : Infinity;
      return pa - pb || String(a.fuente.meta.proveedor).localeCompare(String(b.fuente.meta.proveedor));
    });
  }

  function ofertas(codigo, est){
    var e = est || _estado, c = clave(codigo);
    if(c.length < 3 || !e.porClave) return [];
    var mejorPorFuente = {};
    (e.porClave[c] || []).forEach(function(r){
      var fu = e.fuentes[r.k], f = fu.filas[r.i];
      var o = {fuente: fu, f: f, costo: typeof f[3] === 'number' && f[3] > 0 ? f[3] : ''};
      var key = fu.meta.proveedorId || fu.meta.id;
      var ya = mejorPorFuente[key];
      if(!ya || (o.costo !== '' && (ya.costo === '' || o.costo < ya.costo))) mejorPorFuente[key] = o;
    });
    return ordenarOfertas(Object.keys(mejorPorFuente).map(function(k){ return mejorPorFuente[k]; }));
  }

  function ofertaDe(proveedorId, codigo, est){
    if(!proveedorId) return null;
    return ofertas(codigo, est).filter(function(o){ return o.fuente.meta.proveedorId === proveedorId; })[0] || null;
  }

  function agrupar(res){
    var orden = [], g = {};
    (res || []).forEach(function(r){
      var c = clave(r.f[0]);
      var valida = c.length >= 3;
      var k = valida ? c : ('d:' + norm(r.f[1]) + ':' + r.fuente.meta.id);
      if(g[k]) return;
      var ofs = valida ? ofertas(r.f[0]) : [];
      if(!ofs.length) ofs = [{fuente: r.fuente, f: r.f, costo: typeof r.f[3] === 'number' && r.f[3] > 0 ? r.f[3] : ''}];
      g[k] = {clave: k, codigo: r.f[0], desc: r.f[1] || (ofs.filter(function(o){ return o.f[1]; })[0] || {f: ['', '']}).f[1], ofertas: ofs};
      orden.push(k);
    });
    return orden.map(function(k){ return g[k]; });
  }

  function _num1(t){ var n = parseFloat(String(t || '').replace(',', '.')); return isFinite(n) ? n : null; }

  function sugerirRamas(desc, codigo){
    var d = norm(desc);
    if(!d || !_estado.listo) return [];
    var v = (d.match(/(\d{1,2})\s*v\b/) || [])[1] || '';
    var ah = _num1((d.match(/(\d+(?:[.,]\d)?)\s*ah\b/) || [])[1]);
    var tipos = [];
    if(/\bbat|bateria/.test(d)) tipos.push('bateria');
    if(/cargador/.test(d)) tipos.push('cargador');
    var propio = clave(codigo), out = [], vistos = {};
    tipos.forEach(function(t){
      var q = t + (v ? ' ' + v + 'v' : '');
      var g = agrupar(buscar(q)).filter(function(x){
        var nd = norm(x.desc);
        if(clave(x.codigo) === propio || vistos[x.clave] || nd.indexOf(t) !== 0 || String(x.desc).indexOf('+') >= 0 || /\b(set|kit|combo)\b/.test(nd) || (/bateria/.test(nd) && /cargador/.test(nd))) return false;
        if(t === 'bateria' && ah !== null){ var a2 = _num1((nd.match(/(\d+(?:[.,]\d)?)\s*ah\b/) || [])[1]); if(a2 !== null && a2 !== ah) return false; }
        return true;
      }).slice(0, 3);
      g.forEach(function(x){ vistos[x.clave] = 1; var o = x.ofertas[0] || {}; out.push({codigo: x.codigo, desc: x.desc, costo: o.costo === undefined ? '' : o.costo, tipo: t}); });
    });
    return out;
  }

  function ahorro(ofs){
    var p = (ofs || []).map(function(o){ return o.costo; }).filter(function(n){ return typeof n === 'number'; });
    return p.length >= 2 ? Math.round((p[1] - p[0]) * 100) / 100 : 0;
  }

  function asegurar(alPaso){
    if(_estado.listo) return Promise.resolve(_estado);
    if(!_asegurando) _asegurando = preparar(alPaso).catch(function(e){ _asegurando = null; throw e; });
    return _asegurando;
  }

  async function preparar(alPaso){
    var metas = await listar();
    var fuentes = [];
    for(var i = 0; i < metas.length; i++){
      alPaso && alPaso('Cargando ' + metas[i].nombre + '…');
      try{ var fl = await filasDe(metas[i], alPaso); fuentes.push({meta: metas[i], filas: fl, error: metas[i].errorLectura || ''}); }catch(e){ fuentes.push({meta: metas[i], filas: [], error: e.message}); }
    }
    _estado.fuentes = fuentes;
    _estado.porClave = indexarClaves(fuentes);
    _estado.ms = null;
    try{
      var MiniSearch = await cargarScript(MS_URL, 'MiniSearch');
      var ms = new MiniSearch({fields: ['c', 'd'], storeFields: ['k', 'i'], idField: 'id',
        processTerm: function(t){ var n = norm(t); return n ? n : null; },
        searchOptions: {prefix: true, fuzzy: 0.2, combineWith: 'AND', boost: {c: 3}}});
      var docs = [];
      fuentes.forEach(function(fu, k){ fu.filas.forEach(function(f, i){ docs.push({id: k + ':' + i, k: k, i: i, c: f[0], d: f[1]}); }); });
      alPaso && alPaso('Preparando búsqueda de ' + docs.length + ' productos…');
      ms.addAll(docs);
      _estado.ms = ms;
    }catch(e){ _estado.ms = null; }
    _estado.listo = true;
    return _estado;
  }

  function buscar(q){
    if(!String(q || '').trim()) return [];
    if(_estado.ms){
      return _estado.ms.search(q).slice(0, MAX_RESULTADOS).map(function(r){
        var fu = _estado.fuentes[r.k];
        return {f: fu.filas[r.i], fuente: fu};
      });
    }
    return buscarSimple(_estado.fuentes, q, MAX_RESULTADOS);
  }


  var ESTILOS = '.stk-hoja{position:fixed;inset:0;z-index:9990;display:none;align-items:flex-end;justify-content:center;background:color-mix(in srgb,var(--negro) 55%,transparent)}.stk-hoja.on{display:flex}.stk-cuerpo{width:min(560px,100vw);max-height:92vh;overflow:auto;background:var(--superficie);color:var(--texto);border-radius:16px 16px 0 0;padding:14px 16px 18px;border:1px solid var(--borde-fuerte)}.stk-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}.stk-x{min-width:36px;min-height:36px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.stk-buscar{width:100%;min-height:44px;border-radius:12px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:15px;padding:8px 12px;box-sizing:border-box}.stk-msg{font-size:12px;color:var(--text2);margin:8px 0}.stk-res{list-style:none;margin:6px 0 0;padding:0}.stk-res li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:9px 0;border-bottom:1px solid var(--borde)}.stk-res b{font-size:13px}.stk-g{display:grid;gap:4px;grid-column:1/-1}.stk-of{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:8px;align-items:center;padding:4px 6px;border-radius:8px}.stk-of.mejor{background:color-mix(in srgb,var(--green) 12%,transparent)}.stk-of em{font-style:normal;font-size:11px;font-weight:700;color:var(--green)}.stk-prov{font-size:12px}.stk-precio{font-variant-numeric:tabular-nums}.stk-res small{color:var(--text2);font-size:11px}.stk-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:3px}.stk-chip{font-size:11px;padding:1px 7px;border-radius:999px;border:1px solid var(--borde);color:var(--texto)}.stk-pedir{align-self:center;min-height:34px;padding:4px 10px;border-radius:9px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;cursor:pointer}.stk-sec{margin-top:16px;border-top:1px solid var(--borde);padding-top:12px}.stk-sec h4{margin:0 0 8px;font-size:13px}.stk-arch{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;padding:7px 0;border-bottom:1px solid var(--borde);font-size:12px}.stk-arch small{color:var(--text2)}.stk-acc{display:flex;gap:6px;align-self:center}.stk-muestra{font-size:11px;color:var(--text2);margin-top:3px;font-family:monospace;overflow-wrap:anywhere}.stk-subir{display:grid;gap:8px;margin-top:10px}.stk-subir select,.stk-subir button{min-height:40px;border-radius:10px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:13px;padding:6px 10px}.stk-subir .stk-ir{background:var(--accion);color:var(--sobre-accion);border:none;font-weight:700;cursor:pointer}.stk-rp{grid-column:1/-1;display:flex;align-items:center;justify-content:center;min-height:40px;border-radius:10px;background:var(--accion);color:var(--sobre-accion);font-weight:700;font-size:13px;cursor:pointer}';

  var _vista = {q: '', timer: null, ocupado: false};
  function _el(id){ return global.document.getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _soles(n){ return n === '' || n == null ? '' : 'S/ ' + Number(n).toFixed(2); }
  function _mb(b){ return (Number(b || 0) / 1048576).toFixed(1) + ' MB'; }

  function proveedores(){
    var l = (global.S && Array.isArray(global.S.suppliers)) ? global.S.suppliers : [];
    return l.filter(function(x){ return x && x.id; }).map(function(x){ return {id: x.id, name: x.name || 'Proveedor'}; });
  }

  function _puedePedir(m){ return !!(m.proveedorId && proveedores().some(function(p){ return p.id === m.proveedorId; })); }

  function grupoHtml(g, base){
    var ofs = g.ofertas || [], ah = ahorro(ofs);
    var filas = ofs.map(function(o, j){
      var m = o.fuente.meta, mejor = j === 0 && typeof o.costo === 'number' && ofs.length > 1;
      var pedirB = _puedePedir(m) ? '<button type="button" class="stk-pedir" data-i="' + (base + j) + '" aria-label="Agregar al pedido de ' + _esc(m.proveedor) + '" title="Agregar al pedido de ' + _esc(m.proveedor) + '">➕ Pedir</button>' : '<span></span>';
      return '<div class="stk-of' + (mejor ? ' mejor' : '') + '"><span class="stk-prov">' + _esc(m.proveedor) + (mejor ? ' <em>más barato' + (ah > 0 ? ' · ahorras ' + _esc(_soles(ah)) : '') + '</em>' : '') + '</span>' +
        '<b class="stk-precio">' + (o.costo !== '' ? _esc(_soles(o.costo)) : 'sin precio') + '</b>' + pedirB + '</div>';
    }).join('');
    return '<li><div class="stk-g"><div><b>' + _esc(g.codigo || '—') + '</b> ' + _esc(g.desc) + '</div><small>' + ofs.length + (ofs.length === 1 ? ' proveedor lo tiene' : ' proveedores lo tienen') + '</small>' + filas + '</div></li>';
  }

  function _pintarResultados(){
    var box = _el('stkRes'), msg = _el('stkMsg');
    if(!box) return;
    var est = _estado;
    if(!est.listo){ box.innerHTML = ''; return; }
    var total = est.fuentes.reduce(function(a, fu){ return a + fu.filas.length; }, 0);
    if(!_vista.q.trim()){
      box.innerHTML = '';
      if(msg) msg.textContent = total ? 'Escribe código o producto para buscar en ' + total.toLocaleString('es-PE') + ' productos de ' + est.fuentes.length + ' archivo(s).' : 'Todavía no hay archivos de stock. Sube uno abajo.';
      return;
    }
    var grupos = agrupar(buscar(_vista.q));
    _vista.ofs = [];
    var html = grupos.map(function(g){ var b = _vista.ofs.length; _vista.ofs = _vista.ofs.concat(g.ofertas); return grupoHtml(g, b); }).join('');
    if(msg) msg.textContent = grupos.length ? grupos.length + ' producto(s) · el precio es tu costo (el más bajo de la lista)' : 'Sin resultados para «' + _vista.q + '».';
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll('.stk-pedir'), function(b){ b.onclick = function(){ pedir(Number(b.getAttribute('data-i'))); }; });
  }

  function itemPedido(o){
    return {text: [o.f[0], o.f[1]].filter(Boolean).join(' · ').slice(0, 200), done: false, codigo: _txt(o.f[0], 60), costo: o.costo === '' ? '' : o.costo, cant: 1, agregado: Date.now()};
  }

  function pedir(i){
    var o = _vista.ofs && _vista.ofs[i];
    if(!o) return false;
    var m = o.fuente.meta;
    var sup = (global.S && global.S.suppliers || []).find(function(x){ return x.id === m.proveedorId; });
    if(!sup){ _toast('Ese proveedor ya no existe'); return false; }
    if(!Array.isArray(sup.items)) sup.items = [];
    sup.items.push(itemPedido(o));
    if(typeof global.save === 'function') global.save('supp:' + sup.id);
    if(typeof global.render === 'function') global.render();
    _toast('➕ Agregado al pedido de ' + (sup.name || 'proveedor'));
    return true;
  }

  function _pintarArchivos(){
    var box = _el('stkArch'); if(!box) return;
    var l = _estado.fuentes;
    box.innerHTML = l.length ? l.map(function(fu, k){
      var m = fu.meta;
      var cp = conPrecio(fu.filas);
      var muestra = fu.filas.slice(0, 2).map(function(f){ return _esc(f[0] || '—') + ' ' + _esc(String(f[1]).slice(0, 40)) + (f[3] !== '' ? ' → ' + _esc(_soles(f[3])) : ''); }).join('<br>');
      return '<div class="stk-arch"><div><b>' + _esc(m.nombre) + '</b><br><small>' + _esc(m.proveedor) + ' · ' + Number(fu.filas.length || m.filas || 0).toLocaleString('es-PE') + ' productos (' + cp.toLocaleString('es-PE') + ' con precio) · ' + _mb(m.bytes) + ' · ' + new Date(m.subido).toLocaleDateString('es-PE') + (fu.error ? ' · ⚠️ ' + _esc(fu.error) : '') + '</small>' +
        (muestra ? '<div class="stk-muestra">' + muestra + '</div>' : '') + '</div>' +
        (fu.error ? '<label class="stk-rp">📂 Elegir el mismo archivo de tu equipo<input type="file" data-rp="' + k + '" accept=".xlsx,.xls,.csv,.pdf,application/pdf" hidden></label>' : '') +
        '<span class="stk-acc"><button type="button" class="stk-x" data-re="' + k + '" aria-label="Volver a leer el archivo" title="Volver a leer el archivo">🔄</button><button type="button" class="stk-x" data-xl="' + k + '" aria-label="Descargar Excel limpio" title="Descargar Excel limpio">📊</button>' +
        '<button type="button" class="stk-x" data-k="' + k + '" aria-label="Borrar archivo de stock" title="Borrar archivo de stock">🗑️</button></span></div>';
    }).join('') : '<div class="stk-msg">Sin archivos todavía.</div>';
    Array.prototype.forEach.call(box.querySelectorAll('.stk-x[data-k]'), function(b){ b.onclick = function(){ borrar(Number(b.getAttribute('data-k'))); }; });
    Array.prototype.forEach.call(box.querySelectorAll('.stk-x[data-xl]'), function(b){ b.onclick = function(){
      var fu = _estado.fuentes[Number(b.getAttribute('data-xl'))];
      if(!fu) return;
      if(fu.error){ _toast('⚠️ Esta lista tiene la lectura vieja: toca 📂 primero'); return; }
      descargarExcel(fu).catch(function(){ _toast('⚠️ No se pudo armar el Excel'); });
    }; });
    Array.prototype.forEach.call(box.querySelectorAll('input[data-rp]'), function(inp){ inp.onchange = function(){
      var fu = _estado.fuentes[Number(inp.getAttribute('data-rp'))];
      var f = inp.files && inp.files[0];
      if(fu && f) releerLocal(fu, f);
    }; });
    Array.prototype.forEach.call(box.querySelectorAll('.stk-x[data-re]'), function(b){ b.onclick = function(){
      var fu = _estado.fuentes[Number(b.getAttribute('data-re'))];
      if(fu) releer(fu);
    }; });
  }

  async function releerLocal(fu, f){
    if(_vista.ocupado) return;
    var msg = _el('stkMsg');
    _vista.ocupado = true;
    try{
      var filas = await reemplazar(fu.meta, f, function(t){ if(msg) msg.textContent = '⏳ ' + t; });
      _toast('✅ ' + fu.meta.nombre + ': ' + filas.length + ' productos');
      _vista.ocupado = false;
      await recargar();
    }catch(e){
      _vista.ocupado = false;
      if(msg) msg.textContent = '⚠️ No se pudo leer ' + f.name + ': ' + ((e && e.message) || 'error');
    }
  }

  async function releer(fu){
    if(_vista.ocupado) return;
    var msg = _el('stkMsg');
    _vista.ocupado = true;
    try{
      var filas = await reindexar(fu.meta, function(t){ if(msg) msg.textContent = '⏳ ' + t; });
      if(!filas) throw new Error('no se encontraron productos');
      _toast('✅ ' + fu.meta.nombre + ': ' + filas.length + ' productos');
      _vista.ocupado = false;
      await recargar();
    }catch(e){
      _vista.ocupado = false;
      if(msg) msg.textContent = '⚠️ No se pudo volver a leer ' + fu.meta.nombre + ': ' + ((e && e.message) || 'error');
    }
  }

  function borrar(k){
    var fu = _estado.fuentes[k]; if(!fu) return;
    var hacer = async function(){
      await quitar(fu.meta);
      await recargar();
      _toast('🗑️ Archivo de stock borrado');
    };
    if(typeof global.confirmar === 'function'){
      global.confirmar({texto: '¿Borrar «' + fu.meta.nombre + '» del stock? Se borra el archivo y su búsqueda.', textoSi: 'Borrar', alConfirmar: hacer});
    }
  }

  async function recargar(){
    var msg = _el('stkMsg');
    _estado.listo = false;
    _asegurando = null;
    _pintarResultados();
    await preparar(function(t){ if(msg) msg.textContent = t; });
    _pintarArchivos();
    _pintarLocales();
    _pintarResultados();
  }

  async function subirElegido(){
    if(_vista.ocupado) return;
    var inp = _el('stkArchivo'), sel = _el('stkProv'), msg = _el('stkSubeMsg');
    var f = inp && inp.files && inp.files[0];
    var mal = validarArchivo(f);
    if(mal){ if(msg) msg.textContent = '⚠️ ' + mal; return; }
    var prov = proveedores().find(function(p){ return p.id === (sel && sel.value); }) || null;
    _vista.ocupado = true;
    try{
      var r = await agregar(f, prov, function(t){ if(msg) msg.textContent = '⏳ ' + t; });
      if(msg) msg.textContent = reporte(r.filas);
      if(inp) inp.value = '';
      await recargar();
    }catch(e){
      if(msg) msg.textContent = '⚠️ ' + ((e && e.message) || 'No se pudo');
    }finally{ _vista.ocupado = false; }
  }

  function reporte(filas){
    var n = (filas || []).length, cp = conPrecio(filas), rp = repetidos(filas);
    return '✅ ' + n.toLocaleString('es-PE') + ' productos · ' + cp.toLocaleString('es-PE') + ' con precio' + (n - cp ? ' · ⚠️ ' + (n - cp) + ' sin precio' : '') + (rp ? ' · ' + rp + ' códigos repetidos' : '') + '. Revisa la muestra y descarga el Excel limpio con 📊.';
  }

  function locales(ls){
    var out = [], st = ls || global.localStorage;
    try{
      for(var i = 0; i < st.length; i++){
        var k = st.key(i);
        if(!/^tt_stock_/.test(k)) continue;
        var d = JSON.parse(st.getItem(k) || 'null');
        if(!d || !d.catalog || typeof d.catalog !== 'object') continue;
        var filas = Object.keys(d.catalog).slice(0, MAX_FILAS).map(function(c){
          var x = d.catalog[c] || {};
          return [_txt(c, 60), _txt(x.desc, 200), num(x.stock), num(x.precio)];
        });
        if(filas.length) out.push({clave: k, proveedorId: k.slice(9), nombre: d.fileName || 'Stock guardado en este equipo', filas: filas});
      }
    }catch(e){}
    return out;
  }

  async function subirLocales(){
    if(_vista.ocupado) return;
    var l = locales(), msg = _el('stkSubeMsg');
    if(!l.length) return;
    _vista.ocupado = true;
    try{
      for(var i = 0; i < l.length; i++){
        var x = l[i];
        var sup = ((global.S && global.S.suppliers) || []).find(function(p){ return p.id === x.proveedorId; });
        var prov = sup ? {id: sup.id, name: sup.name || 'Proveedor'} : {id: x.proveedorId, name: x.proveedorId === 'sup_tienda' ? 'Mi tienda' : 'Proveedor'};
        await agregarFilas(x.filas, prov, x.nombre, null, function(t){ if(msg) msg.textContent = '⏳ ' + t; });
        try{ global.localStorage.removeItem(x.clave); }catch(e){}
      }
      if(msg) msg.textContent = '✅ Ya está en la nube: lo ven todos tus equipos';
      await recargar();
    }catch(e){
      if(msg) msg.textContent = '⚠️ ' + ((e && e.message) || 'No se pudo');
    }finally{ _vista.ocupado = false; }
  }

  function _pintarLocales(){
    var b = _el('stkLocal'); if(!b) return;
    var l = locales();
    var n = l.reduce(function(a, x){ return a + x.filas.length; }, 0);
    b.style.display = l.length ? '' : 'none';
    b.textContent = '☁️ Subir a la nube el stock guardado en este equipo (' + n.toLocaleString('es-PE') + ' productos)';
  }

  function _hoja(){
    var h = _el('stkHoja'); if(h) return h;
    if(!_el('stkEstilos')){ var st = global.document.createElement('style'); st.id = 'stkEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st); }
    h = global.document.createElement('div');
    h.id = 'stkHoja'; h.className = 'stk-hoja';
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-labelledby', 'stkTitulo');
    h.innerHTML = '<div class="stk-cuerpo"><div class="stk-cab"><b id="stkTitulo">📦 Stock de proveedores</b><span><button type="button" class="stk-x" onclick="if(window.Ayuda)Ayuda.abrir(\'stock\')" aria-label="Ayuda del stock" title="Ayuda del stock">📖</button> <button type="button" class="stk-x" id="stkCerrar" aria-label="Cerrar" title="Cerrar">✕</button></span></div>' +
      '<input class="stk-buscar" id="stkQ" type="search" placeholder="Buscar código o producto…" aria-label="Buscar en el stock" autocomplete="off">' +
      '<div class="stk-msg" id="stkMsg" aria-live="polite"></div><ul class="stk-res" id="stkRes"></ul>' +
      '<div class="stk-sec"><h4>Archivos de stock</h4><div id="stkArch"></div>' +
      '<div class="stk-subir"><select id="stkProv" aria-label="Proveedor del archivo"></select>' +
      '<input type="file" id="stkArchivo" accept=".xlsx,.xls,.csv,.pdf,application/pdf" aria-label="Archivo de stock">' +
      '<button type="button" class="stk-ir" id="stkLocal" style="display:none"></button>' +
      '<button type="button" class="stk-ir" id="stkSubir">⬆️ Subir (Excel, CSV o PDF · hasta 200 MB)</button><div class="stk-msg" id="stkSubeMsg" aria-live="polite"></div></div></div></div>';
    global.document.body.appendChild(h);
    h.addEventListener('click', function(e){ if(e.target === h) cerrar(); });
    h.addEventListener('keydown', function(e){ if(e.key === 'Escape') cerrar(); });
    _el('stkCerrar').onclick = cerrar;
    _el('stkSubir').onclick = subirElegido;
    _el('stkLocal').onclick = subirLocales;
    _el('stkQ').oninput = function(){ _vista.q = this.value; clearTimeout(_vista.timer); _vista.timer = setTimeout(_pintarResultados, 120); };
    return h;
  }

  function cerrar(){ var h = _el('stkHoja'); if(h) h.classList.remove('on'); }

  async function abrir(){
    var h = _hoja();
    var sel = _el('stkProv');
    sel.innerHTML = '<option value="">Sin proveedor</option>' + proveedores().map(function(p){ return '<option value="' + _esc(p.id) + '">' + _esc(p.name) + '</option>'; }).join('');
    h.classList.add('on');
    var q = _el('stkQ'); if(q && q.focus) q.focus();
    await recargar();
  }

  global.StockUI = {releer: releer, releerLocal: releerLocal, reporte: reporte, locales: locales, subirLocales: subirLocales, abrir: abrir, cerrar: cerrar, pedir: pedir, grupoHtml: grupoHtml, itemPedido: itemPedido, _vista: _vista, proveedores: proveedores, borrar: borrar, subirElegido: subirElegido};

  global.StockMotor = {sugerirRamas: sugerirRamas, limpiarFilas: limpiarFilas, repetidos: repetidos, filasExcel: filasExcel, descargarExcel: descargarExcel, ofertas: ofertas, ofertaDe: ofertaDe, agrupar: agrupar, ahorro: ahorro, asegurar: asegurar, indexarClaves: indexarClaves, agregarFilas: agregarFilas, reindexar: reindexar, reemplazar: reemplazar, bajarOriginal: bajarOriginal, bajar: bajar, ponerLlave: ponerLlave, cacheGuardar: cacheGuardar, conPrecio: conPrecio, VERSION_INDICE: VERSION_INDICE, norm: norm, num: num, textoCsv: textoCsv, clave: clave, esPrecio: esPrecio, esCodigoCat: esCodigoCat, minimo: minimo, filasDeCatalogo: filasDeCatalogo, filasDePagina: filasDePagina, tipoArchivo: tipoArchivo, validarArchivo: validarArchivo, detectarColumnas: detectarColumnas,
    filasDeTabla: filasDeTabla, filaDeLinea: filaDeLinea, filasDeLineas: filasDeLineas, lineasDePagina: lineasDePagina, buscarSimple: buscarSimple,
    agregar: agregar, listar: listar, filasDe: filasDe, quitar: quitar, preparar: preparar, buscar: buscar, comprimir: comprimir, descomprimir: descomprimir,
    MAX_BYTES: MAX_BYTES, MAX_FILAS: MAX_FILAS, MS_URL: MS_URL, estado: function(){ return _estado; }};
})(window);
