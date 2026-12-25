(function(global){
  'use strict';

  var MS_URL = 'https://cdn.jsdelivr.net/npm/minisearch@7.1.2/dist/umd/index.js';
  var PDFJS_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var MAX_BYTES = 200 * 1024 * 1024;
  var MAX_FILAS = 300000;
  var MAX_RESULTADOS = 60;
  var VERSION_INDICE = 1;
  var COL = {
    c: /^\s*(c[oó]d(igo)?|sku|item|ref(erencia)?|modelo|parte|n[°º]?\s*parte)\b/i,
    d: /(desc|producto|nombre|art[ií]culo|detalle|concepto)/i,
    s: /(stock|cant(idad)?|saldo|disp|exist|unid)/i,
    p: /(precio|pvp|p\.?\s*v\.?|costo|valor|importe|tarifa)/i
  };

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
      var f = filas[i] || [], m = {c: -1, d: -1, s: -1, p: -1}, n = 0;
      for(var j = 0; j < f.length; j++){
        var t = _txt(f[j], 60);
        if(!t || t.length > 40) continue;
        ['c', 'd', 's', 'p'].forEach(function(k){
          if(m[k] < 0 && COL[k].test(t) && Object.keys(m).every(function(o){ return m[o] !== j; })){ m[k] = j; n++; }
        });
      }
      if(n >= 2 && (m.c >= 0 || m.d >= 0)) return {fila: i, cols: m};
    }
    return {fila: -1, cols: {c: 0, d: 1, s: -1, p: -1}};
  }

  function filasDeTabla(aoa){
    var det = detectarColumnas(aoa), m = det.cols, out = [];
    var filas = Array.isArray(aoa) ? aoa : [];
    for(var i = det.fila + 1; i < filas.length && out.length < MAX_FILAS; i++){
      var f = filas[i] || [];
      var c = m.c >= 0 ? _txt(f[m.c], 60) : '';
      var d = m.d >= 0 ? _txt(f[m.d], 200) : '';
      if(!c && !d) continue;
      out.push([c, d, m.s >= 0 ? num(f[m.s]) : '', m.p >= 0 ? num(f[m.p]) : '']);
    }
    return out;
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
      x.onload = function(){ x.status >= 200 && x.status < 300 ? ok(true) : mal(new Error('No se pudo subir (' + x.status + ')')); };
      x.onerror = function(){ mal(new Error('Sin conexión al subir')); };
      x.send(blob);
    });
  }

  async function bajar(path){
    var tok = await _token();
    var r = await global.fetch(_storageUrl(path) + '?alt=media', {headers: {'Authorization': 'Bearer ' + tok}});
    if(!r.ok) throw new Error('No se pudo leer el índice (' + r.status + ')');
    return r;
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
    var lineas = [];
    for(var i = 1; i <= doc.numPages; i++){
      if(i % 10 === 0 && alPaso) alPaso('Leyendo PDF… página ' + i + ' de ' + doc.numPages);
      var pg = await doc.getPage(i);
      var tc = await pg.getTextContent();
      lineas = lineas.concat(lineasDePagina(tc.items));
      if(lineas.length > MAX_FILAS * 1.5) break;
    }
    return filasDeLineas(lineas);
  }

  function nuevoId(){ return 'st_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  async function agregar(f, proveedor, alPaso){
    var mal = validarArchivo(f);
    if(mal) throw new Error(mal);
    var filas = await leerArchivo(f, alPaso);
    if(!filas.length) throw new Error('No se encontraron productos en el archivo');
    var id = nuevoId();
    var ext = (String(f.name).toLowerCase().match(/\.([a-z0-9]+)$/) || ['', 'bin'])[1];
    alPaso && alPaso('Subiendo archivo…');
    await subir('stock/' + id + '/original.' + ext, f, f.type || 'application/octet-stream', function(x){ alPaso && alPaso('Subiendo archivo… ' + Math.round(x * 100) + '%'); });
    var c = await comprimir(JSON.stringify({v: VERSION_INDICE, filas: filas}));
    alPaso && alPaso('Guardando índice…');
    await subir('stock/' + id + '/indice.json' + (c.gz ? '.gz' : ''), c.blob, c.gz ? 'application/gzip' : 'application/json');
    var meta = {id: id, nombre: _txt(f.name, 120), proveedorId: _txt(proveedor && proveedor.id, 80), proveedor: _txt(proveedor && proveedor.name, 80) || 'Sin proveedor',
      tipo: ext, filas: filas.length, bytes: f.size, gz: c.gz, version: VERSION_INDICE, subido: Date.now(), original: 'stock/' + id + '/original.' + ext};
    if(global._fbStockGuardar) await global._fbStockGuardar(id, meta);
    await cacheGuardar(id, {subido: meta.subido, filas: filas});
    return {meta: meta, filas: filas};
  }

  async function listar(){
    var l = global._fbStockListar ? await global._fbStockListar() : [];
    return (l || []).filter(function(x){ return x && x.id && x.subido; }).sort(function(a, b){ return b.subido - a.subido; });
  }

  async function filasDe(meta){
    var c = await cacheLeer(meta.id);
    if(c && c.subido === meta.subido && Array.isArray(c.filas)) return c.filas;
    var r = await bajar('stock/' + meta.id + '/indice.json' + (meta.gz ? '.gz' : ''));
    var j = JSON.parse(await descomprimir(r, meta.gz));
    var filas = Array.isArray(j && j.filas) ? j.filas : [];
    await cacheGuardar(meta.id, {subido: meta.subido, filas: filas});
    return filas;
  }

  async function quitar(meta){
    await borrarArchivo(meta.original).catch(function(){});
    await borrarArchivo('stock/' + meta.id + '/indice.json' + (meta.gz ? '.gz' : '')).catch(function(){});
    if(global._fbStockBorrar) await global._fbStockBorrar(meta.id);
    await cacheBorrar(meta.id);
  }

  var _estado = {fuentes: [], ms: null, listo: false};

  async function preparar(alPaso){
    var metas = await listar();
    var fuentes = [];
    for(var i = 0; i < metas.length; i++){
      alPaso && alPaso('Cargando ' + metas[i].nombre + '…');
      try{ fuentes.push({meta: metas[i], filas: await filasDe(metas[i])}); }catch(e){ fuentes.push({meta: metas[i], filas: [], error: e.message}); }
    }
    _estado.fuentes = fuentes;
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


  var ESTILOS = '.stk-hoja{position:fixed;inset:0;z-index:9990;display:none;align-items:flex-end;justify-content:center;background:color-mix(in srgb,var(--negro) 55%,transparent)}.stk-hoja.on{display:flex}.stk-cuerpo{width:min(560px,100vw);max-height:92vh;overflow:auto;background:var(--superficie);color:var(--texto);border-radius:16px 16px 0 0;padding:14px 16px 18px;border:1px solid var(--borde-fuerte)}.stk-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px}.stk-x{min-width:36px;min-height:36px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.stk-buscar{width:100%;min-height:44px;border-radius:12px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:15px;padding:8px 12px;box-sizing:border-box}.stk-msg{font-size:12px;color:var(--text2);margin:8px 0}.stk-res{list-style:none;margin:6px 0 0;padding:0}.stk-res li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;padding:9px 0;border-bottom:1px solid var(--borde)}.stk-res b{font-size:13px}.stk-res small{color:var(--text2);font-size:11px}.stk-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:3px}.stk-chip{font-size:11px;padding:1px 7px;border-radius:999px;border:1px solid var(--borde);color:var(--texto)}.stk-pedir{align-self:center;min-height:34px;padding:4px 10px;border-radius:9px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;cursor:pointer}.stk-sec{margin-top:16px;border-top:1px solid var(--borde);padding-top:12px}.stk-sec h4{margin:0 0 8px;font-size:13px}.stk-arch{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 8px;padding:7px 0;border-bottom:1px solid var(--borde);font-size:12px}.stk-arch small{color:var(--text2)}.stk-subir{display:grid;gap:8px;margin-top:10px}.stk-subir select,.stk-subir button{min-height:40px;border-radius:10px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:13px;padding:6px 10px}.stk-subir .stk-ir{background:var(--accion);color:var(--sobre-accion);border:none;font-weight:700;cursor:pointer}';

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

  function resultadoHtml(r, i){
    var f = r.f, m = r.fuente.meta;
    var chips = [f[2] !== '' ? 'Stock ' + f[2] : '', f[3] !== '' ? _soles(f[3]) : ''].filter(Boolean).map(function(t){ return '<span class="stk-chip">' + _esc(t) + '</span>'; }).join('');
    var pedir = m.proveedorId && proveedores().some(function(p){ return p.id === m.proveedorId; }) ?
      '<button type="button" class="stk-pedir" data-i="' + i + '" aria-label="Agregar al pedido de ' + _esc(m.proveedor) + '" title="Agregar al pedido de ' + _esc(m.proveedor) + '">➕ Pedir</button>' : '<span></span>';
    return '<li><div><b>' + _esc(f[0] || '—') + '</b> ' + _esc(f[1]) + '<div class="stk-chips">' + chips + '<small>' + _esc(m.proveedor) + ' · ' + _esc(m.nombre) + '</small></div></div>' + pedir + '</li>';
  }

  function _pintarResultados(){
    var box = _el('stkRes'), msg = _el('stkMsg');
    if(!box) return;
    var est = _estado;
    if(!est.listo){ box.innerHTML = ''; return; }
    var total = est.fuentes.reduce(function(a, fu){ return a + fu.filas.length; }, 0);
    if(!_vista.q.trim()){
      box.innerHTML = '';
      if(msg) msg.textContent = total ? 'Escribe código o descripción para buscar en ' + total.toLocaleString('es-PE') + ' productos de ' + est.fuentes.length + ' archivo(s).' : 'Todavía no hay archivos de stock. Sube uno abajo.';
      return;
    }
    var res = buscar(_vista.q);
    _vista.res = res;
    if(msg) msg.textContent = res.length ? res.length + (res.length >= MAX_RESULTADOS ? '+' : '') + ' resultado(s)' : 'Sin resultados para «' + _vista.q + '».';
    box.innerHTML = res.map(resultadoHtml).join('');
    Array.prototype.forEach.call(box.querySelectorAll('.stk-pedir'), function(b){ b.onclick = function(){ pedir(Number(b.getAttribute('data-i'))); }; });
  }

  function pedir(i){
    var r = _vista.res && _vista.res[i];
    if(!r) return false;
    var m = r.fuente.meta;
    var sup = (global.S && global.S.suppliers || []).find(function(x){ return x.id === m.proveedorId; });
    if(!sup){ _toast('Ese proveedor ya no existe'); return false; }
    if(!Array.isArray(sup.items)) sup.items = [];
    var texto = [r.f[0], r.f[1]].filter(Boolean).join(' · ').slice(0, 200);
    sup.items.push({text: texto, done: false});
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
      return '<div class="stk-arch"><div><b>' + _esc(m.nombre) + '</b><br><small>' + _esc(m.proveedor) + ' · ' + Number(m.filas || 0).toLocaleString('es-PE') + ' productos · ' + _mb(m.bytes) + ' · ' + new Date(m.subido).toLocaleDateString('es-PE') + (fu.error ? ' · ⚠️ ' + _esc(fu.error) : '') + '</small></div>' +
        '<button type="button" class="stk-x" data-k="' + k + '" aria-label="Borrar archivo de stock" title="Borrar archivo de stock">🗑️</button></div>';
    }).join('') : '<div class="stk-msg">Sin archivos todavía.</div>';
    Array.prototype.forEach.call(box.querySelectorAll('.stk-x[data-k]'), function(b){ b.onclick = function(){ borrar(Number(b.getAttribute('data-k'))); }; });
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
    _pintarResultados();
    await preparar(function(t){ if(msg) msg.textContent = t; });
    _pintarArchivos();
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
      await agregar(f, prov, function(t){ if(msg) msg.textContent = '⏳ ' + t; });
      if(msg) msg.textContent = '✅ Listo';
      if(inp) inp.value = '';
      await recargar();
    }catch(e){
      if(msg) msg.textContent = '⚠️ ' + ((e && e.message) || 'No se pudo');
    }finally{ _vista.ocupado = false; }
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
      '<button type="button" class="stk-ir" id="stkSubir">⬆️ Subir (Excel, CSV o PDF · hasta 200 MB)</button><div class="stk-msg" id="stkSubeMsg" aria-live="polite"></div></div></div></div>';
    global.document.body.appendChild(h);
    h.addEventListener('click', function(e){ if(e.target === h) cerrar(); });
    h.addEventListener('keydown', function(e){ if(e.key === 'Escape') cerrar(); });
    _el('stkCerrar').onclick = cerrar;
    _el('stkSubir').onclick = subirElegido;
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

  global.StockUI = {abrir: abrir, cerrar: cerrar, pedir: pedir, resultadoHtml: resultadoHtml, proveedores: proveedores, borrar: borrar, subirElegido: subirElegido};

  global.StockMotor = {norm: norm, num: num, textoCsv: textoCsv, tipoArchivo: tipoArchivo, validarArchivo: validarArchivo, detectarColumnas: detectarColumnas,
    filasDeTabla: filasDeTabla, filaDeLinea: filaDeLinea, filasDeLineas: filasDeLineas, lineasDePagina: lineasDePagina, buscarSimple: buscarSimple,
    agregar: agregar, listar: listar, filasDe: filasDe, quitar: quitar, preparar: preparar, buscar: buscar, comprimir: comprimir, descomprimir: descomprimir,
    MAX_BYTES: MAX_BYTES, MAX_FILAS: MAX_FILAS, MS_URL: MS_URL, estado: function(){ return _estado; }};
})(window);
