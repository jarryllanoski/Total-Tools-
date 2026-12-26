(function(global){
  'use strict';

  var ZXING_SRC = 'https://cdn.jsdelivr.net/npm/@zxing/library@0.21.3/umd/index.min.js';
  var MAX_ITEMS = 8000;
  var CODIGO_NORMAL = /^[A-Z]{2,7}[0-9][A-Z0-9]*$/i;
  var POLL_MS = 15000;

  function _txt(v, max){ return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200); }
  function clave(c){ return String(c == null ? '' : c).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0'); }
  function parecido(k){ return k.replace(/S/g, '5').replace(/[IL]/g, '1').replace(/B/g, '8').replace(/Z/g, '2').replace(/G/g, '6'); }
  function num(v){
    if(typeof v === 'number') return isFinite(v) ? Math.round(v * 100) / 100 : '';
    var t = String(v == null ? '' : v).replace(/s\/\.?/i, '').replace(/\s+/g, '');
    if(!t) return '';
    if(/,\d{3}(\.|$)/.test(t)) t = t.replace(/,/g, ''); else t = t.replace(',', '.');
    var n = parseFloat(t);
    return isFinite(n) ? Math.round(n * 100) / 100 : '';
  }
  function entero(v){ var n = parseInt(String(v == null ? '' : v).replace(/[^\d-]/g, ''), 10); return isFinite(n) ? n : ''; }

  var CAB = {c: /^c[oó]d(igo)?(\s*total)?$/i, n: /producto|nombre|descrip/i, p: /proveedor/i, s: /c[oó]d(igo)?\s*sfr/i, u: /ubicaci/i, k: /stock\s*sistema|^stock$/i, costo: /costo\s*aplicado|^costo/i};

  function leerExcel(aoa){
    var filas = Array.isArray(aoa) ? aoa : [];
    var h = -1, col = {};
    for(var i = 0; i < Math.min(filas.length, 40) && h < 0; i++){
      var r = filas[i] || [];
      for(var j = 0; j < r.length; j++){ if(CAB.c.test(_txt(r[j], 40))){ h = i; break; } }
    }
    if(h < 0) return {items: [], raros: [], repetidos: [], error: 'No encontré la columna «Código»'};
    (filas[h] || []).forEach(function(v, j){
      var t = _txt(v, 60);
      Object.keys(CAB).forEach(function(k){
        if(col[k] !== undefined) return;
        if(k === 'c' && CAB.s.test(t)) return;
        if(k === 'n' && CAB.c.test(t)) return;
        if(CAB[k].test(t)) col[k] = j;
      });
    });
    var vistos = {}, items = [], raros = [], repetidos = [];
    for(var f = h + 1; f < filas.length && items.length < MAX_ITEMS; f++){
      var row = filas[f] || [];
      var c = _txt(row[col.c], 60).toUpperCase();
      if(!c || !/[0-9]/.test(c) || !/[A-Z]/.test(c)) continue;
      var k = clave(c);
      if(vistos[k]){ repetidos.push(c); continue; }
      vistos[k] = 1;
      var it = {c: c, n: _txt(row[col.n], 80), p: _txt(row[col.p], 30), s: _txt(row[col.s], 20), u: _txt(row[col.u], 40), k: col.k !== undefined ? entero(row[col.k]) : '', costo: col.costo !== undefined ? num(row[col.costo]) : ''};
      if(!CODIGO_NORMAL.test(c)) raros.push(c);
      items.push(it);
    }
    return {items: items, raros: raros, repetidos: repetidos};
  }

  var CAMPOS = ['c', 'n', 'p', 's', 'u', 'k', 'costo'];
  function aTexto(items){
    return items.map(function(it){ return CAMPOS.map(function(k){ return String(it[k] == null ? '' : it[k]).replace(/[\t\n\r]+/g, ' '); }).join('\t'); }).join('\n');
  }
  function deTexto(t){
    return String(t || '').split('\n').filter(Boolean).map(function(l){
      var p = l.split('\t'), it = {};
      CAMPOS.forEach(function(k, i){ it[k] = p[i] || ''; });
      it.k = it.k === '' ? '' : entero(it.k);
      it.costo = it.costo === '' ? '' : num(it.costo);
      return it;
    }).filter(function(it){ return it.c; });
  }

  function indice(items){
    var m = {}, mp = {};
    (items || []).forEach(function(it){ var k = clave(it.c); m[k] = it; mp[parecido(k)] = mp[parecido(k)] || it; });
    return {exacto: m, parecido: mp};
  }

  function buscar(q, items, max){
    var t = _txt(q, 80);
    if(!t) return [];
    var k = clave(t), out = [], palabras = t.toLowerCase().split(' ').filter(Boolean);
    (items || []).forEach(function(it){
      var kc = clave(it.c), puntos = 0;
      if(k && kc === k) puntos = 100;
      else if(k.length >= 3 && kc.indexOf(k) === 0) puntos = 60;
      else if(k.length >= 4 && kc.indexOf(k) >= 0) puntos = 40;
      else if(palabras.length && palabras.every(function(p){ return it.n.toLowerCase().indexOf(p) >= 0; })) puntos = 20;
      if(puntos) out.push({it: it, p: puntos});
    });
    out.sort(function(a, b){ return b.p - a.p || a.it.c.localeCompare(b.it.c); });
    return out.slice(0, max || 8).map(function(x){ return x.it; });
  }

  function resolverTexto(texto, ind){
    var tokens = String(texto || '').toUpperCase().split(/[^A-Z0-9.\-/]+/).filter(function(x){ return x.length >= 5 && /[A-Z]/.test(x) && /[0-9]/.test(x); });
    for(var i = 0; i < tokens.length; i++){
      var k = clave(tokens[i]);
      if(ind.exacto[k]) return {it: ind.exacto[k], leido: tokens[i], exacto: true};
    }
    for(var j = 0; j < tokens.length; j++){
      var p = parecido(clave(tokens[j]));
      if(ind.parecido[p]) return {it: ind.parecido[p], leido: tokens[j], exacto: false};
    }
    return null;
  }

  function validar(n, modo){
    var v = parseInt(n, 10);
    if(!isFinite(v) || String(n).trim() === '' || v < 0) return {ok: false, msg: 'Escribe una cantidad (0 o más)'};
    if(v > 100000) return {ok: false, msg: 'Cantidad demasiado grande'};
    if(v === 0 && modo !== 'sumar') return {ok: true, confirmar: '¿Confirmas que hay 0 (no hay stock de este producto)?'};
    if(v === 0 && modo === 'sumar') return {ok: false, msg: 'Para sumar, escribe una cantidad mayor que 0'};
    if(v > 200) return {ok: true, confirmar: '¿Seguro? Son ' + v + ' unidades.'};
    return {ok: true};
  }

  function aplicar(conteos, c){
    if(!c || !c.c) return conteos;
    var k = clave(c.c), prev = conteos[k];
    if(!prev || (Number(c.t) || 0) >= (Number(prev.t) || 0)) conteos[k] = c;
    return conteos;
  }

  function nuevoConteo(item, prev, n, modo, quien, ubic, dev, ahora){
    var antes = prev ? (Number(prev.n) || 0) : 0;
    var cant = parseInt(n, 10) || 0;
    var despues = modo === 'sumar' ? antes + cant : cant;
    var a = item.fuera ? 'nuevo' : (!prev ? 'contar' : modo);
    var t = ahora || Date.now();
    var conteo = {c: item.c, n: modo === 'sumar' ? cant : despues, ubic: _txt(ubic, 40), u: _txt(quien, 40), t: t, dev: _txt(dev, 40)};
    if(item.fuera) conteo.fuera = true;
    return {conteo: conteo, local: Object.assign({}, conteo, {n: despues}), mov: {c: item.c, a: a, antes: antes, despues: despues, ubic: conteo.ubic, u: conteo.u, t: t, dev: conteo.dev}, modo: modo === 'sumar' && prev ? 'sumar' : 'reemplazar'};
  }

  function eansDe(codigo, mapa){
    var k = clave(codigo);
    return Object.keys(mapa || {}).filter(function(e){ return /^e\d{8,14}$/.test(e) && clave(mapa[e]) === k; }).map(function(e){ return e.slice(1); });
  }

  function planVincular(ean, codigo, mapa){
    var e = String(ean == null ? '' : ean).replace(/\s+/g, '');
    if(!/^\d{8,14}$/.test(e)) return {ok: false, motivo: 'Eso no es un código de barras de producto (deben ser 8 a 14 números)'};
    if(!/^[A-Z0-9-]{3,30}$/.test(String(codigo || ''))) return {ok: false, motivo: 'Este código tiene una forma rara y no se puede vincular; corrígelo en la lista'};
    var actual = (mapa || {})['e' + e];
    if(!actual) return {ok: true, ean: e, tipo: 'nuevo'};
    if(clave(actual) === clave(codigo)) return {ok: true, ean: e, tipo: 'ya'};
    return {ok: true, ean: e, tipo: 'cambio', antes: actual};
  }

  function conBarras(items, mapa){
    var tiene = {};
    Object.keys(mapa || {}).forEach(function(e){ if(/^e\d{8,14}$/.test(e)) tiene[clave(mapa[e])] = 1; });
    return (items || []).filter(function(it){ return tiene[clave(it.c)]; }).length;
  }

  var FILTROS = {todos: 'Todos', contados: 'Contados', pendientes: 'Pendientes', sinbarras: 'Sin código de barras', fuera: 'No están en la lista'};
  function listar(items, conteos, mapa, filtro, q, pagina, porPagina){
    var barras = {};
    Object.keys(mapa || {}).forEach(function(e){ if(/^e\d{8,14}$/.test(e)){ var k = clave(mapa[e]); (barras[k] = barras[k] || []).push(e.slice(1)); } });
    var filas;
    if(filtro === 'fuera'){
      filas = Object.keys(conteos || {}).map(function(k){ return conteos[k]; }).filter(function(c){ return c.fuera; }).map(function(c){ return {it: {c: c.c, n: 'No estaba en la lista', p: '', costo: '', fuera: true}, c: c, barras: barras[clave(c.c)] || []}; });
    } else {
      filas = (items || []).map(function(it){ var k = clave(it.c); return {it: it, c: conteos[k] || null, barras: barras[k] || []}; }).filter(function(f){
        return filtro === 'contados' ? !!f.c : filtro === 'pendientes' ? !f.c : filtro === 'sinbarras' ? !f.barras.length : true;
      });
    }
    var t = _txt(q, 80);
    if(t){
      var k = clave(t), pal = t.toLowerCase().split(' ').filter(Boolean);
      filas = filas.filter(function(f){ return (k.length >= 2 && clave(f.it.c).indexOf(k) >= 0) || pal.every(function(p){ return String(f.it.n).toLowerCase().indexOf(p) >= 0 || String((f.c && f.c.ubic) || '').toLowerCase().indexOf(p) >= 0; }); });
    }
    if(filtro === 'contados' || filtro === 'fuera') filas.sort(function(a, b){ return (b.c.t || 0) - (a.c.t || 0); });
    var pp = porPagina || 30, hasta = Math.max(1, pagina || 1) * pp;
    return {filas: filas.slice(0, hasta), total: filas.length, hayMas: filas.length > hasta};
  }

  function resumen(items, conteos){
    var r = {total: (items || []).length, contados: 0, unidades: 0, valor: 0, ceros: 0, porUbic: {}, porPersona: {}, porProv: {}, fuera: [], sinCosto: [], diferencias: []};
    var ind = {};
    (items || []).forEach(function(it){
      ind[clave(it.c)] = it;
      var pv = it.p || 'Sin proveedor';
      r.porProv[pv] = r.porProv[pv] || {total: 0, contados: 0};
      r.porProv[pv].total++;
      if(it.costo === '' || it.costo === 0) r.sinCosto.push(it);
    });
    Object.keys(conteos || {}).forEach(function(k){
      var c = conteos[k], it = ind[k], n = Number(c.n) || 0;
      if(!it){ r.fuera.push(c); return; }
      r.contados++;
      r.unidades += n;
      if(n === 0) r.ceros++;
      if(it.costo !== '') r.valor += n * it.costo;
      var ub = c.ubic || 'Sin ubicación';
      r.porUbic[ub] = (r.porUbic[ub] || 0) + 1;
      var q = c.u || '—';
      r.porPersona[q] = (r.porPersona[q] || 0) + 1;
      r.porProv[it.p || 'Sin proveedor'].contados++;
      if(it.k !== '' && it.k !== n) r.diferencias.push({it: it, sistema: it.k, conteo: n, dif: n - it.k});
    });
    r.valor = Math.round(r.valor * 100) / 100;
    r.pendientes = r.total - r.contados;
    r.pct = r.total ? Math.round(r.contados * 1000 / r.total) / 10 : 0;
    return r;
  }

  function filasExcel(items, conteos){
    var cab = ['Código TOTAL', 'Producto / nombre', 'Proveedor(es)', 'Código SFR', 'Ubicación', 'Stock sistema', 'Conteo físico', 'Diferencia', 'Costo aplicado (S/)', 'Valor stock (S/)', 'Estado', 'Responsable', 'Último cambio'];
    var out = [cab];
    (items || []).forEach(function(it){
      var c = conteos[clave(it.c)], n = c ? Number(c.n) || 0 : '';
      out.push([it.c, it.n, it.p, it.s, c ? c.ubic || it.u : it.u, it.k, n, c && it.k !== '' ? n - it.k : '', it.costo, c && it.costo !== '' ? Math.round(n * it.costo * 100) / 100 : '',
        c ? 'CONTADO' : 'PENDIENTE', c ? c.u : '', c ? new Date(c.t).toLocaleString('es-PE') : '']);
    });
    Object.keys(conteos || {}).forEach(function(k){
      var c = conteos[k];
      if(c.fuera) out.push([c.c, '(encontrado, no estaba en el inventario)', '', '', c.ubic, '', Number(c.n) || 0, '', '', '', 'NO ESTÁ EN LA LISTA', c.u, new Date(c.t).toLocaleString('es-PE')]);
    });
    return out;
  }

  function _nube(){
    var N = global._fbBase;
    if(!N || N._inv) return N;
    N._inv = true;
    const _invId = (c) => 'c_' + String(c).replace(/[^A-Za-z0-9_-]/g, (x) => '~' + x.charCodeAt(0).toString(16));
    N.invId = _invId;
    N.invMeta = async () => N.fsGet(`${N.RAIZ}/inventario`);
    N.invCat = async () => N.fsGet(`${N.RAIZ}/inventarioCat`);
    N.invGuardarCat = async (tsv, meta) => {
      if(typeof tsv !== 'string' || tsv.length > 950000) throw new Error('lista muy grande');
      await N.fsPatch(`${N.RAIZ}/inventarioCat`, {t: tsv, ts: Number(meta.catTs) || Date.now()});
      return N.fsPatch(`${N.RAIZ}/inventario`, {catTs: Number(meta.catTs) || Date.now(), catN: Number(meta.catN) || 0, catNombre: String(meta.catNombre || '').slice(0, 120), catU: String(meta.catU || '').slice(0, 40)});
    };
    const _invQuery = async (col, campo, desde, dir, limite, igual) => {
      const h = await N.autorizar(); h['Content-Type'] = 'application/json';
      const q = {from: [{collectionId: col}], limit: limite};
      if(!igual) q.orderBy = [{field: {fieldPath: campo}, direction: dir}];
      const filtros = [];
      if(desde) filtros.push({fieldFilter: {field: {fieldPath: campo}, op: dir === 'DESCENDING' ? 'LESS_THAN' : 'GREATER_THAN', value: N.toFs(desde)}});
      if(igual) filtros.push({fieldFilter: {field: {fieldPath: igual[0]}, op: 'EQUAL', value: N.toFs(igual[1])}});
      if(filtros.length === 1) q.where = filtros[0]; else if(filtros.length) q.where = {compositeFilter: {op: 'AND', filters: filtros}};
      const r = await global.fetch(`${N.BASE}/${N.RAIZ}/inventario:runQuery?key=${N.KEY}`, {method: 'POST', headers: h, body: JSON.stringify({structuredQuery: q})});
      if(!r.ok) throw N.error(r, await r.text());
      const l = await r.json();
      return (Array.isArray(l) ? l : []).filter((x) => x.document).map((x) => { const o = {}; Object.keys(x.document.fields || {}).forEach((k) => { o[k] = N.fromFs(x.document.fields[k]); }); o._id = String(x.document.name || '').split('/').pop(); return o; });
    };
    N.invConteos = async (desde) => _invQuery('conteos', 't', Number(desde) || 0, 'ASCENDING', 3000);
    N.invMovs = async (limite, codigo, antesDe) => (await _invQuery('movs', 't', codigo ? 0 : (Number(antesDe) || 0), 'DESCENDING', Math.min(300, Number(limite) || 100), codigo ? ['c', String(codigo)] : null)).sort((x, y) => (y.t || 0) - (x.t || 0));
    N.invMov = async (mov) => {
      if(!mov || !mov.c || mov.a !== 'barras') throw new Error('dato');
      const h = await N.autorizar(); h['Content-Type'] = 'application/json';
      const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const m = {c: String(mov.c).slice(0, 60), a: 'barras', antes: 0, despues: 0, ubic: String(mov.ubic || '').slice(0, 40), u: String(mov.u || '').slice(0, 40), t: Number(mov.t) || Date.now(), dev: String(mov.dev || '').slice(0, 40)};
      const w = {update: {name: N.docName(`${N.RAIZ}/inventario/movs/${id}`), fields: {}}, currentDocument: {exists: false}};
      Object.keys(m).forEach((k) => { w.update.fields[k] = N.toFs(m[k]); });
      const r = await global.fetch(`${N.BASE}:commit?key=${N.KEY}`, {method: 'POST', headers: h, body: JSON.stringify({writes: [w]})});
      if(!r.ok) throw N.error(r, await r.text());
      return id;
    };
    N.invGuardar = async (conteo, mov, modo) => {
      if(!conteo || !conteo.c || !mov || ['contar', 'sumar', 'reemplazar', 'nuevo', 'ubicacion'].indexOf(mov.a) < 0) throw new Error('dato');
      const h = await N.autorizar(); h['Content-Type'] = 'application/json';
      const campos = {c: String(conteo.c).slice(0, 60), ubic: String(conteo.ubic || '').slice(0, 40), u: String(conteo.u || '').slice(0, 40), t: Number(conteo.t) || Date.now(), dev: String(conteo.dev || '').slice(0, 40)};
      if(conteo.fuera) campos.fuera = true;
      const mascara = Object.keys(campos);
      const w1 = {update: {name: N.docName(`${N.RAIZ}/inventario/conteos/${_invId(conteo.c)}`), fields: {}}, updateMask: {fieldPaths: mascara}};
      if(modo === 'sumar') w1.updateTransforms = [{fieldPath: 'n', increment: {integerValue: String(parseInt(conteo.n, 10) || 0)}}];
      else { campos.n = Math.max(0, parseInt(conteo.n, 10) || 0); w1.updateMask.fieldPaths.push('n'); }
      Object.keys(campos).forEach((k) => { w1.update.fields[k] = N.toFs(campos[k]); });
      const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      const m = {c: String(mov.c).slice(0, 60), a: mov.a, antes: Number(mov.antes) || 0, despues: Number(mov.despues) || 0, ubic: String(mov.ubic || '').slice(0, 40), u: String(mov.u || '').slice(0, 40), t: Number(mov.t) || Date.now(), dev: String(mov.dev || '').slice(0, 40)};
      const w2 = {update: {name: N.docName(`${N.RAIZ}/inventario/movs/${id}`), fields: {}}, currentDocument: {exists: false}};
      Object.keys(m).forEach((k) => { w2.update.fields[k] = N.toFs(m[k]); });
      const r = await global.fetch(`${N.BASE}:commit?key=${N.KEY}`, {method: 'POST', headers: h, body: JSON.stringify({writes: [w1, w2]})});
      if(!r.ok) throw N.error(r, await r.text());
      return id;
    };
    return N;
  }

  function _api(){ return _nube() || {}; }

  var _v = {items: [], ind: indice([]), conteos: {}, meta: null, sel: null, tab: 'contar', max: 0, cola: [], movs: [], hist: [], aviso: null, timer: 0, cam: null, cargado: false};
  function _el(id){ return global.document.getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _ls(k, v){ try{ if(v === undefined) return global.localStorage.getItem(k); global.localStorage.setItem(k, v); }catch(e){} return null; }
  function _quien(){ return String(_ls('tt_email') || '').split('@')[0].slice(0, 40) || 'equipo'; }
  function _dev(){ var d = _ls('inv_dev'); if(!d){ d = (/Mobi|Android|iPhone/i.test((global.navigator && global.navigator.userAgent) || '') ? 'cel-' : 'pc-') + Math.random().toString(36).slice(2, 6); _ls('inv_dev', d); } return d; }
  function _soles(n){ return 'S/ ' + Number(n || 0).toLocaleString('es-PE', {minimumFractionDigits: 2, maximumFractionDigits: 2}); }
  function _hace(t){ var m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'recién' : m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.round(m / 60) + ' h' : new Date(t).toLocaleDateString('es-PE'); }
  function _vibrar(p){ try{ if(global.navigator.vibrate) global.navigator.vibrate(p); }catch(e){} }

  function _guardarCache(){
    _ls('inv_conteos', JSON.stringify({max: _v.max, l: _v.conteos}));
    _ls('inv_cola', JSON.stringify(_v.cola));
  }

  async function sincronizar(){
    if(!_api().invConteos) return;
    var l = await _api().invConteos(_v.max);
    l.forEach(function(c){ aplicar(_v.conteos, c); if((c.t || 0) > _v.max) _v.max = c.t; });
    if(l.length) _guardarCache();
    return l.length;
  }

  async function subirCola(){
    if(!_v.cola.length || !_api().invGuardar) return 0;
    var hechos = 0;
    while(_v.cola.length){
      var x = _v.cola[0];
      try{ await _api().invGuardar(x.conteo, x.mov, x.modo); }catch(e){ if(e && /dato/.test(e.message)) _v.cola.shift(); break; }
      _v.cola.shift(); hechos++;
    }
    _guardarCache();
    return hechos;
  }

  async function cargar(){
    try{ var cc = JSON.parse(_ls('inv_conteos') || 'null'); if(cc && cc.l){ _v.conteos = cc.l; _v.max = cc.max || 0; } }catch(e){}
    try{ _v.cola = JSON.parse(_ls('inv_cola') || '[]') || []; }catch(e){ _v.cola = []; }
    var meta = _api().invMeta ? await _api().invMeta() : null;
    _v.meta = meta;
    var cat = null;
    try{ cat = JSON.parse(_ls('inv_cat') || 'null'); }catch(e){}
    if(meta && meta.catTs && (!cat || cat.ts !== meta.catTs)){
      var d = await _api().invCat();
      cat = {ts: meta.catTs, t: (d && d.t) || ''};
      _ls('inv_cat', JSON.stringify(cat));
    }
    _v.items = cat && cat.t ? deTexto(cat.t) : [];
    _v.ind = indice(_v.items);
    if(global._fbEanLeer) _v.eans = await global._fbEanLeer().catch(function(){ return _v.eans || {}; });
    await subirCola().catch(function(){});
    await sincronizar().catch(function(){});
    _v.cargado = true;
  }

  async function guardar(modo){
    var it = _v.sel; if(!it) return;
    var inp = _el('invCant'), n = inp ? inp.value : '';
    var val = validar(n, modo);
    if(!val.ok){ _aviso('error', val.msg); _vibrar(120); return; }
    if(val.confirmar && !global.confirm(val.confirmar)) return;
    var prev = _v.conteos[clave(it.c)];
    var ubic = (_el('invUbic') || {}).value || '';
    _ls('inv_ubic', ubic);
    var x = nuevoConteo(it, prev, n, modo, _quien(), ubic, _dev());
    aplicar(_v.conteos, x.local);
    _v.cola.push({conteo: x.conteo, mov: x.mov, modo: x.modo});
    _guardarCache();
    var n2 = await subirCola().catch(function(){ return 0; });
    _aviso('ok', '✅ ' + it.c + ': ' + x.local.n + ' und' + (ubic ? ' · ' + ubic : '') + (n2 ? '' : ' · ⏳ se subirá al volver la conexión'));
    _vibrar(40);
    _v.sel = null;
    pintar();
    var b = _el('invBuscar'); if(b){ b.value = ''; b.focus(); }
  }

  function _aviso(tipo, msg){ _v.aviso = {tipo: tipo, msg: msg}; var a = _el('invAviso'); if(a){ a.className = 'inv-aviso ' + tipo; a.textContent = msg; } }

  function elegir(it){
    _v.sel = it; _v.hist = [];
    pintar();
    if(it && !it.fuera && _api().invMovs) _api().invMovs(10, it.c).then(function(l){ if(_v.sel === it){ _v.hist = l; pintar(); } }).catch(function(){});
    var c = _el('invCant'); if(c){ c.focus(); c.select && c.select(); }
  }

  function noEsta(leido){
    _vibrar([200, 80, 200]);
    _aviso('error', '⛔ ' + (leido || 'Ese código') + ' no está en el inventario');
    _v.sel = null; _v.fuera = leido || '';
    pintar();
  }

  async function vincular(ean){
    var it = _v.sel;
    cerrarCam();
    if(!it || it.fuera){ _aviso('error', 'Primero elige el producto'); return false; }
    var m = global._fbEanLeer ? await global._fbEanLeer().catch(function(){ return _v.eans || {}; }) : (_v.eans || {});
    _v.eans = m || {};
    var pl = planVincular(ean, it.c, _v.eans);
    if(!pl.ok){ _aviso('error', '⚠️ ' + pl.motivo); _vibrar(120); return false; }
    if(pl.tipo === 'ya'){ _aviso('ok', '✅ Ese código de barras ya era de ' + it.c); pintar(); return true; }
    if(pl.tipo === 'cambio' && !global.confirm('Ese código de barras está vinculado a ' + pl.antes + '. ¿Cambiarlo a ' + it.c + '?')) return false;
    try{ await global._fbEanGuardar(pl.ean, it.c); }catch(e){ _aviso('error', '⚠️ No se pudo guardar: revisa la conexión y vuelve a intentar'); return false; }
    _v.eans['e' + pl.ean] = it.c;
    var mv = {c: it.c, a: 'barras', antes: 0, despues: 0, ubic: pl.ean, u: _quien(), t: Date.now(), dev: _dev()};
    if(_api().invMov) _api().invMov(mv).catch(function(){});
    _v.hist.unshift(mv);
    _aviso('ok', '📎 Código de barras ' + pl.ean + ' vinculado a ' + it.c + (pl.tipo === 'cambio' ? ' (antes era de ' + pl.antes + ')' : '') + '. La próxima vez solo escanéalo');
    _vibrar(40);
    pintar();
    return true;
  }

  async function alEscanear(ean){
    if(_v.cam && _v.cam.modo === 'vincular') return vincular(ean);
    var m = global._fbEanLeer ? await global._fbEanLeer().catch(function(){ return {}; }) : {};
    _v.eans = m || {};
    var cod = m && m['e' + ean];
    if(cod){
      var it = _v.ind.exacto[clave(cod)];
      cerrarCam();
      if(it){ _aviso('ok', '📷 ' + it.c); return elegir(it); }
      return noEsta(cod);
    }
    cerrarCam();
    _v.eanNuevo = ean;
    _aviso('info', '📷 Código de barras nuevo (' + ean + '): busca el producto abajo y tócalo para que se recuerde');
    pintar();
    var b = _el('invBuscar'); if(b) b.focus();
  }

  async function aprenderEan(it){
    var ean = _v.eanNuevo; _v.eanNuevo = '';
    if(!ean || !global._fbEanGuardar) return;
    try{ await global._fbEanGuardar(ean, it.c); _toast('📷 Código de barras guardado para ' + it.c); }catch(e){}
  }

  function _cargarZxing(){
    if(global.ZXing) return Promise.resolve(global.ZXing);
    return new Promise(function(ok, mal){ var s = global.document.createElement('script'); s.src = ZXING_SRC; s.onload = function(){ global.ZXing ? ok(global.ZXing) : mal(new Error('lector')); }; s.onerror = function(){ mal(new Error('lector')); }; global.document.head.appendChild(s); });
  }

  async function abrirCam(modo){
    var ov = _el('invCam'); if(!ov) return;
    ov.classList.add('on');
    var msg = _el('invCamMsg'); if(msg) msg.textContent = modo === 'buscar' ? '📷 Buscando código de barras o código escrito…' : modo === 'etiqueta' ? 'Apunta al código escrito (ej. TPBXS101) y toca «Leer»' : modo === 'vincular' ? 'Apunta al código de barras de ' + (_v.sel ? _v.sel.c : 'este producto') : 'Apunta al código de barras';
    _el('invLeer').style.display = modo === 'etiqueta' ? '' : 'none';
    _el('invLeer').textContent = modo === 'buscar' ? '🔤 Leer con Google' : '🔤 Leer';
    var gu = _el('invGuia'); if(gu) gu.style.display = modo === 'buscar' ? '' : 'none';
    var lt = _el('invLinterna'); if(lt) lt.style.display = 'none';
    try{
      var st = await global.navigator.mediaDevices.getUserMedia({video: {facingMode: 'environment'}});
      var v = _el('invVideo'); v.srcObject = st; await v.play();
      _v.cam = {st: st, modo: modo, vistos: {}, inicio: Date.now()};
      _linterna(st);
      if(modo === 'barras' || modo === 'vincular' || modo === 'buscar') _bucle();
      if(modo === 'buscar'){
        var cam = _v.cam;
        setTimeout(function(){ if(_v.cam === cam) _ocrBucle(cam); }, 1500);
        setTimeout(function(){ if(_v.cam === cam){ _el('invLeer').style.display = ''; _camMsg('¿No lo encuentra? Acércate al código o usa «Leer con Google»'); } }, 5000);
      }
    }catch(e){ cerrarCam(); _aviso('error', '⚠️ No se pudo abrir la cámara: revisa el permiso'); }
  }

  async function _bucle(){
    var v = _el('invVideo');
    var det = null;
    if('BarcodeDetector' in global){ try{ det = new global.BarcodeDetector({formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39']}); }catch(e){} }
    var zx = null;
    if(!det){ try{ var Z = await _cargarZxing(); zx = new Z.BrowserMultiFormatReader(); }catch(e){ if(_el('invCamMsg')) _el('invCamMsg').textContent = 'Este equipo no lee códigos de barras: usa «Leer etiqueta» o busca el código'; return; } }
    var paso = async function(){
      if(!_v.cam || (_v.cam.modo !== 'barras' && _v.cam.modo !== 'vincular' && _v.cam.modo !== 'buscar')) return;
      try{
        var leido = '';
        if(det){ var r = await det.detect(v); if(r && r[0] && r[0].rawValue) leido = String(r[0].rawValue); }
        else { var c = global.document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0); var res = zx.decodeFromCanvas ? zx.decodeFromCanvas(c) : null; if(res && res.text) leido = String(res.text); }
        if(leido){
          if(_v.cam && _v.cam.modo === 'buscar'){ if(await buscarPorEan(leido)) return; }
          else return alEscanear(leido);
        }
      }catch(e){}
      setTimeout(paso, 250);
    };
    paso();
  }

  async function leerEtiqueta(){
    var v = _el('invVideo'); if(!v || !v.videoWidth) return;
    var esc = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
    var c = global.document.createElement('canvas'); c.width = Math.round(v.videoWidth * esc); c.height = Math.round(v.videoHeight * esc);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    var b64 = c.toDataURL('image/jpeg', 0.75).split(',')[1];
    var msg = _el('invCamMsg'); if(msg) msg.textContent = '⏳ Leyendo…';
    if(!global.Shalom || !global.Shalom.leerEtiqueta){ if(msg) msg.textContent = 'Sin conexión con el servidor'; return; }
    var r = await global.Shalom.leerEtiqueta(b64, []).catch(function(){ return null; });
    if(!r || !r.ok){ if(msg) msg.textContent = r && r.motivo === 'VISION_APAGADA' ? 'Google Cloud Vision no está activado' : r && r.motivo === 'TOPE_DIA' ? 'Se llegó al tope de lecturas de hoy: súbelo en Configuración → 🛡 Seguridad' : 'No se pudo leer: acércate y prueba otra vez'; return; }
    var m = resolverTexto(r.texto || '', _v.ind);
    if(_v.cam && _v.cam.modo === 'buscar'){
      if(m) return encontrado(m.it, 'google', m.exacto, r.eans && r.eans[0]);
      var tk = (String(r.texto || '').toUpperCase().match(/[A-Z]{2,7}[0-9][A-Z0-9]{2,}/) || [])[0];
      _vibrar([200, 80, 200]);
      return _camMsg(tk ? '⛔ ' + tk + ' no está en el inventario' : 'No encontré un código: acércate y prueba otra vez');
    }
    cerrarCam();
    if(!m){
      var tok = (String(r.texto || '').toUpperCase().match(/[A-Z]{2,7}[0-9][A-Z0-9]{2,}/) || [])[0];
      return noEsta(tok || 'El código leído');
    }
    _aviso('ok', '🔤 ' + m.it.c + (m.exacto ? '' : ' (leído como ' + m.leido + ', revisa)'));
    elegir(m.it);
    var pv = r.eans && r.eans[0] ? planVincular(r.eans[0], m.it.c, _v.eans || {}) : null;
    if(pv && pv.ok && pv.tipo === 'nuevo' && m.exacto){ _v.cam = {modo: 'vincular'}; vincular(pv.ean); }
  }

  function _camMsg(t){ var m = _el('invCamMsg'); if(m) m.textContent = t; }

  function _linterna(st){
    var b = _el('invLinterna'); if(!b) return;
    try{
      var tr = st.getVideoTracks()[0], caps = tr.getCapabilities ? tr.getCapabilities() : {};
      if(!caps.torch) return;
      var on = false;
      b.style.display = '';
      b.onclick = function(){ on = !on; tr.applyConstraints({advanced: [{torch: on}]}).catch(function(){}); b.setAttribute('aria-pressed', String(on)); };
    }catch(e){}
  }

  function _bip(){
    try{
      var C = global.AudioContext || global.webkitAudioContext; if(!C) return;
      var a = _v.audio || (_v.audio = new C()), o = a.createOscillator(), g = a.createGain();
      o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(a.destination);
      o.start(); o.stop(a.currentTime + 0.12);
    }catch(e){}
  }

  async function buscarPorEan(ean){
    var cam = _v.cam;
    if(!cam || cam.vistos[ean]) return false;
    cam.vistos[ean] = 1;
    if(!_v.eans || !_v.eans['e' + ean]) _v.eans = global._fbEanLeer ? await global._fbEanLeer().catch(function(){ return _v.eans || {}; }) : (_v.eans || {});
    var cod = _v.eans['e' + ean];
    if(cod){
      var it = _v.ind.exacto[clave(cod)];
      if(it){ encontrado(it, 'barras', true); return true; }
      _vibrar([200, 80, 200]);
      _camMsg('⛔ Ese código de barras es de ' + cod + ', que no está en el inventario');
      return false;
    }
    if(/^\d{8,14}$/.test(ean)){ cam.eanNuevo = ean; _camMsg('📎 Código de barras nuevo: apunta ahora al código escrito del producto para reconocerlo (y se vinculará solo)'); }
    return false;
  }

  async function _ocrBucle(cam){
    if(typeof global._getTessWorker !== 'function') return _camMsg('Este equipo no lee texto: usa «Leer con Google»');
    var w;
    try{ _camMsg('🔤 Leyendo el código escrito…'); w = await global._getTessWorker(); }catch(e){ if(_v.cam === cam) _camMsg('No se pudo cargar el lector de texto: usa «Leer con Google»'); return; }
    var v = _el('invVideo'), previo = '', fueraPrevio = '';
    while(_v.cam === cam){
      try{
        if(v.videoWidth){
          var cw = Math.round(v.videoWidth * 0.8), ch = Math.round(v.videoHeight * 0.4), esc = Math.min(2, 1400 / cw);
          var c = global.document.createElement('canvas'); c.width = Math.round(cw * esc); c.height = Math.round(ch * esc);
          c.getContext('2d').drawImage(v, (v.videoWidth - cw) / 2, (v.videoHeight - ch) / 2, cw, ch, 0, 0, c.width, c.height);
          var res = await w.recognize(c), texto = (res && res.data && res.data.text) || '';
          if(_v.cam !== cam) return;
          var m = resolverTexto(texto, _v.ind);
          if(m && (m.exacto || clave(m.it.c) === previo)) return encontrado(m.it, 'texto', m.exacto);
          previo = m ? clave(m.it.c) : '';
          var tk = (texto.toUpperCase().match(/\b[A-Z]{2,7}[0-9][A-Z0-9]{3,}\b/) || [])[0];
          if(!m && tk){ if(tk === fueraPrevio) _camMsg('⛔ ' + tk + ' no está en el inventario (sigo buscando)'); fueraPrevio = tk; }
        }
      }catch(e){}
      await new Promise(function(ok){ setTimeout(ok, 700); });
    }
  }

  async function encontrado(it, via, exacto, eanLeido){
    var cam = _v.cam, ean = eanLeido || (cam && cam.eanNuevo);
    cerrarCam();
    _vibrar(60); _bip();
    var extra = '';
    if(ean && exacto && via !== 'barras'){
      var pl = planVincular(ean, it.c, _v.eans || {});
      if(pl.ok && pl.tipo === 'nuevo' && global._fbEanGuardar){
        try{
          await global._fbEanGuardar(pl.ean, it.c);
          _v.eans = _v.eans || {}; _v.eans['e' + pl.ean] = it.c;
          if(_api().invMov) _api().invMov({c: it.c, a: 'barras', antes: 0, despues: 0, ubic: pl.ean, u: _quien(), t: Date.now(), dev: _dev()}).catch(function(){});
          extra = ' · 📎 código de barras ' + pl.ean + ' vinculado: la próxima vez es al instante';
        }catch(e){}
      }
    }
    _v.tab = 'productos'; _v.filtro = 'todos'; _v.qLista = it.c; _v.pagLista = 1;
    _v.avisoLista = (via === 'barras' ? '📷 ' : via === 'google' ? '🔤 ' : '🔤 ') + it.c + (exacto === false ? ' (revisa que sea el correcto)' : '') + extra;
    pintar();
    return true;
  }

  function cerrarCam(){
    var ov = _el('invCam'); if(ov) ov.classList.remove('on');
    if(_v.cam && _v.cam.st) _v.cam.st.getTracks().forEach(function(t){ t.stop(); });
    _v.cam = null;
  }

  function contarHtml(){
    if(!_v.items.length) return '<div class="inv-vacio">Todavía no hay lista de inventario. Súbela en la pestaña <b>⚙️ Ajustes</b> (tu Excel de inventario).</div>';
    var ubic = _ls('inv_ubic') || '';
    var ubics = {}; Object.keys(_v.conteos).forEach(function(k){ var u = _v.conteos[k].ubic; if(u) ubics[u] = 1; });
    var h = '<label class="inv-lbl">Ubicación (estante, zona…)<input id="invUbic" class="inv-in" list="invUbics" value="' + _esc(ubic) + '" placeholder="Ej. Estante A3" autocomplete="off"></label><datalist id="invUbics">' +
      Object.keys(ubics).slice(0, 50).map(function(u){ return '<option value="' + _esc(u) + '">'; }).join('') + '</datalist>' +
      '<div class="inv-acc"><button type="button" class="inv-b pri" data-cam="barras">📷 Escanear</button><button type="button" class="inv-b" data-cam="etiqueta">🔤 Leer etiqueta</button></div>' +
      '<input id="invBuscar" class="inv-in" placeholder="O escribe el código o el nombre" autocomplete="off" aria-label="Buscar producto">' +
      '<div id="invAviso" class="inv-aviso ' + (_v.aviso ? _v.aviso.tipo : '') + '" role="status" aria-live="polite">' + (_v.aviso ? _esc(_v.aviso.msg) : '') + '</div><div id="invRes"></div>';
    if(_v.fuera !== undefined && !_v.sel){
      h += '<div class="inv-card inv-fuera"><b>⛔ No está en el inventario</b><small>Revisa que el código esté bien. Si el producto sí está en tu almacén, anótalo para revisarlo después.</small>' +
        '<input id="invFueraCod" class="inv-in" value="' + _esc(_v.fuera) + '" placeholder="Código o descripción" aria-label="Código encontrado"><div class="inv-acc"><button type="button" class="inv-b" data-fuera>📝 Anotar como encontrado</button><button type="button" class="inv-b" data-cancelar>Cancelar</button></div></div>';
    }
    if(_v.sel){
      var it = _v.sel, prev = _v.conteos[clave(it.c)];
      h += '<div class="inv-card"><div class="inv-cod">' + _esc(it.c) + (it.fuera ? ' <small>(no está en la lista)</small>' : '') + '</div><div>' + _esc(it.n) + '</div><small>' + _esc([it.p, it.costo !== '' ? 'costo ' + _soles(it.costo) : 'sin costo', it.u ? 'ubicación de lista: ' + it.u : ''].filter(Boolean).join(' · ')) + '</small>' +
        (it.fuera ? '' : (function(){ var es = eansDe(it.c, _v.eans); return es.length ? '<div class="inv-ean">📎 Código de barras: ' + es.map(_esc).join(', ') + ' <button type="button" class="inv-mini" data-vincular aria-label="Vincular otro código de barras" title="Vincular otro código de barras">➕</button></div>' :
          '<div class="inv-ean nudge">📎 Sin código de barras todavía. Vincúlalo una vez y la próxima vez solo escaneas.<div class="inv-acc"><button type="button" class="inv-b" data-vincular>📷 Escanear su código de barras</button></div>' +
          '<div class="inv-acc"><input id="invEanMano" class="inv-in" inputmode="numeric" placeholder="o escribe los números de abajo del código" aria-label="Números del código de barras"><button type="button" class="inv-b" data-eanmano>Vincular</button></div></div>'; })()) +
        (prev ? '<div class="inv-ya">⚠️ Ya contado: <b>' + prev.n + '</b> por ' + _esc(prev.u || '—') + (prev.ubic ? ' · ' + _esc(prev.ubic) : '') + ' · ' + _hace(prev.t) + '</div>' : '') +
        '<div class="inv-cant"><button type="button" class="inv-b" data-mas="-1" aria-label="Menos uno" title="Menos uno">−</button><input id="invCant" class="inv-in inv-num" type="number" inputmode="numeric" min="0" value="1" aria-label="Cantidad"><button type="button" class="inv-b" data-mas="1" aria-label="Más uno" title="Más uno">+</button></div>' +
        '<div class="inv-acc">' + (prev ? '<button type="button" class="inv-b pri" data-guardar="sumar">➕ Sumar a ' + prev.n + '</button><button type="button" class="inv-b" data-guardar="reemplazar">✏️ Reemplazar</button>' : '<button type="button" class="inv-b pri" data-guardar="contar">✅ Guardar conteo</button>') +
        '<button type="button" class="inv-b" data-cancelar>Cancelar</button></div>' +
        (_v.hist.length ? '<div class="inv-hist">' + _v.hist.slice(0, 5).map(movLinea).join('') + '</div>' : '') + '</div>';
    }
    if(_v.cola.length) h += '<div class="inv-cola">⏳ ' + _v.cola.length + ' conteo' + (_v.cola.length > 1 ? 's' : '') + ' sin subir: se suben solos al volver la conexión</div>';
    return h;
  }

  var ACCION = {contar: 'contó', sumar: 'sumó', reemplazar: 'corrigió', nuevo: 'anotó (no estaba en la lista)', ubicacion: 'cambió ubicación', barras: 'vinculó código de barras'};
  function movLinea(m){
    return '<div class="inv-mov"><span><b>' + _esc(m.c) + '</b> · ' + _esc(m.u || '—') + ' ' + (ACCION[m.a] || m.a) + ': ' + (m.a === 'barras' ? _esc(m.ubic) : (m.a === 'contar' || m.a === 'nuevo' ? m.despues : m.antes + ' → ' + m.despues) + (m.ubic ? ' · ' + _esc(m.ubic) : '')) + '</span><small>' + _hace(m.t) + ' · ' + _esc(m.dev || '') + '</small></div>';
  }

  function _barras(obj, total){
    return Object.keys(obj).sort(function(a, b){ return (obj[b].contados !== undefined ? obj[b].contados : obj[b]) - (obj[a].contados !== undefined ? obj[a].contados : obj[a]); }).slice(0, 8).map(function(k){
      var v = obj[k], n = v.contados !== undefined ? v.contados : v, t = v.total !== undefined ? v.total : total;
      var pct = t ? Math.round(n * 100 / t) : 0;
      return '<div class="inv-fila"><span>' + _esc(k) + '</span><span class="inv-barra" aria-hidden="true"><i style="width:' + Math.min(100, pct) + '%"></i></span><b>' + n + (v.total !== undefined ? '/' + v.total : '') + '</b></div>';
    }).join('');
  }

  function resumenHtml(){
    var r = resumen(_v.items, _v.conteos);
    if(!r.total) return '<div class="inv-vacio">Sube la lista de inventario para ver el resumen.</div>';
    return '<div class="inv-kpis"><div><b>' + r.pct + '%</b><small>avance</small></div><div><b>' + r.contados + '</b><small>contados</small></div><div><b>' + r.pendientes + '</b><small>pendientes</small></div><div><b>' + r.unidades + '</b><small>unidades</small></div></div>' +
      '<div class="inv-barra grande" role="progressbar" aria-valuenow="' + r.pct + '" aria-valuemin="0" aria-valuemax="100" aria-label="Avance del inventario"><i style="width:' + Math.min(100, r.pct) + '%"></i></div>' +
      '<div class="inv-valor">💰 Valor contado: <b>' + _soles(r.valor) + '</b>' + (r.ceros ? ' · ' + r.ceros + ' en 0' : '') + '</div>' +
      (function(){ var cb = conBarras(_v.items, _v.eans); return '<div class="inv-fila"><span>📎 Con código de barras (se escanean al toque)</span><span class="inv-barra" aria-hidden="true"><i style="width:' + Math.min(100, r.total ? Math.round(cb * 100 / r.total) : 0) + '%"></i></span><b>' + cb + '/' + r.total + '</b></div>'; })() +
      '<div class="inv-sec">Por proveedor</div>' + _barras(r.porProv) +
      '<div class="inv-sec">Por ubicación</div>' + (Object.keys(r.porUbic).length ? _barras(r.porUbic, r.contados) : '<div class="inv-vacio">Aún no hay conteos.</div>') +
      '<div class="inv-sec">Por persona</div>' + (Object.keys(r.porPersona).length ? _barras(r.porPersona, r.contados) : '<div class="inv-vacio">Aún no hay conteos.</div>') +
      '<div class="inv-sec">⚠️ Para revisar</div>' +
      '<div class="inv-fila"><span>No estaban en el inventario</span><b>' + r.fuera.length + '</b></div>' +
      (r.fuera.length ? '<div class="inv-chips">' + r.fuera.slice(0, 30).map(function(c){ return '<span class="inv-chip">' + _esc(c.c) + ' × ' + (Number(c.n) || 0) + '</span>'; }).join('') + '</div>' : '') +
      '<div class="inv-fila"><span>Diferencias con el stock del sistema</span><b>' + r.diferencias.length + '</b></div>' +
      (r.diferencias.length ? '<div class="inv-chips">' + r.diferencias.slice(0, 30).map(function(d){ return '<span class="inv-chip">' + _esc(d.it.c) + ' ' + (d.dif > 0 ? '+' : '') + d.dif + '</span>'; }).join('') + '</div>' : '') +
      '<div class="inv-fila"><span>Sin costo en la lista</span><b>' + r.sinCosto.length + '</b></div>' +
      '<div class="inv-acc"><button type="button" class="inv-b pri" data-excel>📊 Descargar Excel del inventario</button></div>';
  }

  function productosHtml(){
    if(!_v.items.length) return '<div class="inv-vacio">Sube la lista de inventario en ⚙️ Ajustes.</div>';
    var f = _v.filtro || 'todos';
    var r = listar(_v.items, _v.conteos, _v.eans, f, _v.qLista || '', _v.pagLista || 1, 30);
    var chips = Object.keys(FILTROS).map(function(k){ return '<button type="button" class="inv-fil" data-filtro="' + k + '" aria-pressed="' + (k === f) + '">' + FILTROS[k] + '</button>'; }).join('');
    var filas = r.filas.map(function(x, i){
      var c = x.c;
      return '<button type="button" class="inv-prod" data-prod="' + i + '"><span class="inv-prod-a"><b>' + _esc(x.it.c) + '</b><small>' + _esc(x.it.n) + '</small></span>' +
        '<span class="inv-prod-b"><b>' + (c ? Number(c.n) || 0 : '—') + '</b><small>' + (c ? _esc(c.ubic || 'sin ubicación') : 'pendiente') + '</small></span>' +
        '<span class="inv-prod-c" title="' + (x.barras.length ? 'Código de barras ' + _esc(x.barras.join(', ')) : 'Sin código de barras') + '">' + (x.barras.length ? '📎' : '·') + '</span></button>';
    }).join('');
    _v.filasLista = r.filas;
    return '<div class="inv-fils" role="group" aria-label="Filtrar productos">' + chips + '</div>' +
      '<div class="inv-buscam"><input id="invQLista" class="inv-in" placeholder="Buscar en la lista (código, nombre o ubicación)" value="' + _esc(_v.qLista || '') + '" aria-label="Buscar en la lista"><button type="button" class="inv-b pri" data-camprod aria-label="Buscar con la cámara" title="Buscar con la cámara (código de barras o código escrito)">📷</button></div>' +
      (_v.avisoLista ? '<div class="inv-aviso ok" role="status">' + _esc(_v.avisoLista) + '</div>' : '') +
      '<div class="inv-res-n">' + r.total + ' producto' + (r.total === 1 ? '' : 's') + (r.total > r.filas.length ? ' · mostrando ' + r.filas.length : '') + '</div>' +
      '<div class="inv-prod-cab" aria-hidden="true"><span>Código / producto</span><span>Cant. / ubicación</span><span>📎</span></div>' +
      (filas || '<div class="inv-vacio">Nada con ese filtro.</div>') +
      (r.hayMas ? '<button type="button" class="inv-b" data-mas-lista>Ver 30 más</button>' : '');
  }

  function movsHtml(){
    return '<div class="inv-acc"><button type="button" class="inv-b" data-movs>🔄 Actualizar</button></div>' + (_v.movs.length ? _v.movs.map(movLinea).join('') : '<div class="inv-vacio">Aún no hay movimientos (o toca 🔄).</div>') +
      (_v.movsMas ? '<button type="button" class="inv-b" data-movs-mas>Ver 25 anteriores</button>' : '') +
      '<small class="inv-nota">Cada conteo, suma y corrección queda guardado en la nube con quién, cuándo, desde qué equipo y el número de antes y de después. Desde el panel no se puede borrar.</small>';
  }

  function listaHtml(){
    var m = _v.meta || {};
    var raros = _v.items.filter(function(it){ return !CODIGO_NORMAL.test(it.c); });
    return '<div class="inv-card"><b>Lista actual</b><small>' + (m.catN ? m.catN + ' códigos · ' + _esc(m.catNombre || '') + ' · subida por ' + _esc(m.catU || '—') + ' ' + (m.catTs ? _hace(m.catTs) : '') : 'Sin lista todavía') + '</small></div>' +
      (raros.length ? '<div class="inv-card"><b>⚠️ ' + raros.length + ' códigos con forma rara</b><small>Revisa si son variantes reales o un error del Excel:</small><div class="inv-chips">' + raros.slice(0, 40).map(function(it){ return '<span class="inv-chip">' + _esc(it.c) + '</span>'; }).join('') + '</div></div>' : '') +
      '<label class="inv-b pri inv-subir">📤 Subir Excel de inventario<input type="file" id="invArchivo" accept=".xlsx,.xls,.csv" hidden></label>' +
      '<small class="inv-nota">Se usa la hoja «Inventario» (o la primera). Columnas: Código, Producto, Proveedor, Código SFR, Ubicación, Stock sistema y Costo. Volver a subir reemplaza la lista; los conteos se conservan.</small><div id="invSubeMsg" class="inv-aviso" role="status" aria-live="polite"></div>';
  }

  async function subirExcel(f){
    var msg = _el('invSubeMsg');
    try{
      if(!f || f.size > 30 * 1024 * 1024) throw new Error('Archivo muy grande');
      if(msg) msg.textContent = '⏳ Leyendo…';
      var XLSX = global.cargarXLSX ? await global.cargarXLSX() : global.XLSX;
      var wb = XLSX.read(await f.arrayBuffer(), {type: 'array'});
      var hoja = wb.SheetNames.find(function(n){ return /inventario/i.test(n); }) || wb.SheetNames[0];
      var r = leerExcel(XLSX.utils.sheet_to_json(wb.Sheets[hoja], {header: 1, raw: true, defval: ''}));
      if(!r.items.length) throw new Error(r.error || 'No encontré códigos');
      var texto = aTexto(r.items);
      if(!global.confirm('Subir ' + r.items.length + ' códigos de la hoja «' + hoja + '»' + (r.repetidos.length ? ' (' + r.repetidos.length + ' repetidos ignorados)' : '') + (r.raros.length ? ' · ' + r.raros.length + ' con forma rara' : '') + '?')) { if(msg) msg.textContent = ''; return; }
      var meta = {catTs: Date.now(), catN: r.items.length, catNombre: f.name, catU: _quien()};
      await _api().invGuardarCat(texto, meta);
      _ls('inv_cat', JSON.stringify({ts: meta.catTs, t: texto}));
      _v.meta = Object.assign({}, _v.meta || {}, meta);
      _v.items = r.items; _v.ind = indice(r.items);
      _toast('✅ Lista de inventario: ' + r.items.length + ' códigos');
      pintar();
    }catch(e){ if(msg) msg.textContent = '⚠️ ' + ((e && e.message) || 'No se pudo subir'); }
  }

  async function descargarExcel(){
    var XLSX = global.cargarXLSX ? await global.cargarXLSX() : global.XLSX;
    var ws = XLSX.utils.aoa_to_sheet(filasExcel(_v.items, _v.conteos));
    ws['!cols'] = [{wch: 16}, {wch: 40}, {wch: 14}, {wch: 10}, {wch: 14}, {wch: 10}, {wch: 10}, {wch: 10}, {wch: 12}, {wch: 12}, {wch: 12}, {wch: 14}, {wch: 18}];
    var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Inventario');
    var d = new Date();
    XLSX.writeFile(wb, 'INVENTARIO_' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '.xlsx');
  }

  var ESTILOS = '.inv-hoja{position:fixed;inset:0;z-index:9990;display:none;align-items:flex-end;justify-content:center;background:color-mix(in srgb,var(--negro) 55%,transparent)}.inv-hoja.on{display:flex}.inv-cuerpo{width:min(640px,100vw);height:94vh;overflow:auto;background:var(--superficie);color:var(--texto);border-radius:16px 16px 0 0;padding:14px 16px 20px;border:1px solid var(--borde-fuerte);box-sizing:border-box}.inv-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.inv-cab h3{margin:0;font-size:16px}.inv-x{min-width:36px;min-height:36px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.inv-tabs{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin-bottom:10px}.inv-tab{padding:4px 2px;min-height:48px;line-height:1.25;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:11px;font-weight:700;cursor:pointer;overflow:hidden;text-overflow:ellipsis}.inv-tab[aria-selected="true"]{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.inv-in{width:100%;min-height:44px;border-radius:12px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:15px;padding:8px 12px;box-sizing:border-box;margin:4px 0}.inv-lbl{display:block;font-size:12px;color:var(--text2)}.inv-acc{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.inv-b{flex:1;min-height:44px;padding:6px 12px;border-radius:12px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:14px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}.inv-b.pri{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.inv-aviso{font-size:14px;font-weight:700;padding:0;margin:6px 0;border-radius:10px}.inv-aviso.ok,.inv-aviso.error,.inv-aviso.info{padding:10px 12px}.inv-aviso.ok{background:color-mix(in srgb,var(--green) 16%,transparent)}.inv-aviso.error{background:color-mix(in srgb,var(--peligro) 18%,transparent);border:1px solid var(--peligro)}.inv-aviso.info{background:color-mix(in srgb,var(--accion) 14%,transparent)}.inv-res{border-bottom:1px solid var(--borde)}.inv-res button{width:100%;text-align:left;min-height:44px;background:transparent;border:none;border-bottom:1px solid var(--borde);color:var(--texto);font:inherit;padding:6px 4px;cursor:pointer}.inv-res small{display:block;color:var(--text2);font-size:11px}.inv-card{border:1px solid var(--borde-fuerte);border-radius:12px;padding:12px;margin:8px 0;display:grid;gap:4px}.inv-card small{color:var(--text2);font-size:12px}.inv-cod{font-size:20px;font-weight:800}.inv-fuera{border-color:var(--peligro)}.inv-ya{font-size:13px;padding:6px 8px;border-radius:8px;background:color-mix(in srgb,var(--amber) 16%,transparent)}.inv-cant{display:grid;grid-template-columns:56px 1fr 56px;gap:6px;align-items:center}.inv-num{text-align:center;font-size:22px;font-weight:800}.inv-hist{border-top:1px solid var(--borde);margin-top:6px;padding-top:4px}.inv-mov{display:grid;gap:1px;padding:6px 0;border-bottom:1px solid var(--borde);font-size:13px}.inv-mov small{color:var(--text2);font-size:11px}.inv-ean{font-size:13px;padding:6px 8px;border-radius:8px;border:1px solid var(--borde)}.inv-ean.nudge{border-style:dashed;border-color:var(--accion)}.inv-mini{min-width:28px;min-height:28px;border-radius:7px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.inv-fils{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin-bottom:4px}.inv-fil{flex:0 0 auto;min-height:34px;padding:0 10px;border-radius:99px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;font-weight:700;cursor:pointer}.inv-fil[aria-pressed="true"]{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.inv-res-n{font-size:12px;color:var(--text2);margin:4px 0}.inv-prod-cab,.inv-prod{display:grid;grid-template-columns:minmax(0,1fr) 92px 28px;gap:8px;align-items:center}.inv-prod-cab{font-size:11px;color:var(--text2);padding:4px 2px;border-bottom:1px solid var(--borde)}.inv-prod{width:100%;text-align:left;min-height:48px;background:transparent;border:none;border-bottom:1px solid var(--borde);color:var(--texto);font:inherit;padding:6px 2px;cursor:pointer}.inv-prod small{display:block;font-size:11px;color:var(--text2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.inv-prod-a{min-width:0}.inv-prod-b{text-align:right}.inv-prod-c{text-align:center}.inv-cola{font-size:12px;padding:8px;border-radius:8px;background:color-mix(in srgb,var(--amber) 14%,transparent);margin-top:8px}.inv-vacio{font-size:13px;color:var(--text2);padding:12px 0}.inv-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.inv-kpis div{border:1px solid var(--borde-fuerte);border-radius:12px;padding:8px;text-align:center}.inv-kpis b{display:block;font-size:20px}.inv-kpis small{font-size:11px;color:var(--text2)}.inv-barra{display:block;height:8px;border-radius:99px;background:var(--borde);overflow:hidden}.inv-barra i{display:block;height:100%;background:var(--accion)}.inv-barra.grande{height:12px;margin:10px 0}.inv-valor{font-size:14px;margin:6px 0}.inv-sec{font-size:12px;font-weight:700;margin:14px 0 6px;text-transform:uppercase;letter-spacing:.5px;color:var(--text2)}.inv-fila{display:grid;grid-template-columns:minmax(0,1fr) 30% auto;gap:8px;align-items:center;font-size:13px;padding:4px 0}.inv-fila span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.inv-chips{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0}.inv-chip{font-size:11px;padding:2px 8px;border-radius:99px;border:1px solid var(--borde-fuerte)}.inv-nota{display:block;color:var(--text2);font-size:11px;margin-top:8px}.inv-subir{width:100%;box-sizing:border-box}.inv-cam{position:fixed;inset:0;z-index:9995;background:var(--negro);display:none;flex-direction:column}.inv-cam.on{display:flex}.inv-vid{position:relative;flex:1;min-height:0;display:flex}.inv-cam video{flex:1;width:100%;object-fit:cover;min-height:0}.inv-guia{position:absolute;left:10%;right:10%;top:30%;height:40%;border:3px solid var(--blanco);border-radius:14px;box-shadow:0 0 0 999px color-mix(in srgb,var(--negro) 35%,transparent);display:flex;align-items:flex-end;justify-content:center;pointer-events:none}.inv-guia span{background:var(--negro);color:var(--blanco);font-size:12px;font-weight:700;padding:2px 8px;border-radius:99px;margin-bottom:-12px}.inv-linterna{position:absolute;top:12px;right:12px;min-width:48px;min-height:48px;border-radius:50%;border:none;background:var(--superficie);color:var(--texto);font-size:20px;cursor:pointer}.inv-linterna[aria-pressed="true"]{background:var(--accion);color:var(--sobre-accion)}.inv-buscam{display:grid;grid-template-columns:1fr 52px;gap:6px;align-items:center}.inv-buscam .inv-b{min-height:44px;margin:4px 0}.inv-cam-pie{padding:12px;display:grid;gap:8px;background:var(--superficie);color:var(--texto)}';

  function _hoja(){
    var h = _el('invHoja'); if(h) return h;
    if(!_el('invEstilos')){ var st = global.document.createElement('style'); st.id = 'invEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st); }
    h = global.document.createElement('div');
    h.id = 'invHoja'; h.className = 'inv-hoja';
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Inventario');
    h.innerHTML = '<div class="inv-cuerpo"><div class="inv-cab"><h3>📋 Inventario</h3><button type="button" class="inv-x" data-cerrar aria-label="Cerrar" title="Cerrar">✕</button></div>' +
      '<div class="inv-tabs" role="tablist"><button type="button" class="inv-tab" role="tab" data-tab="contar">📷<br>Contar</button><button type="button" class="inv-tab" role="tab" data-tab="productos">📦<br>Productos</button><button type="button" class="inv-tab" role="tab" data-tab="resumen">📊<br>Resumen</button><button type="button" class="inv-tab" role="tab" data-tab="movs">🕐<br>Historial</button><button type="button" class="inv-tab" role="tab" data-tab="lista">⚙️<br>Ajustes</button></div>' +
      '<div id="invCont"></div></div>' +
      '<div id="invCam" class="inv-cam" role="dialog" aria-label="Cámara"><div class="inv-vid"><video id="invVideo" playsinline muted></video><div id="invGuia" class="inv-guia" aria-hidden="true"><span>Pon el código aquí</span></div><button type="button" id="invLinterna" class="inv-linterna" aria-label="Linterna" title="Linterna" aria-pressed="false">💡</button></div><div class="inv-cam-pie"><div id="invCamMsg"></div><div class="inv-acc"><button type="button" class="inv-b pri" id="invLeer">🔤 Leer</button><button type="button" class="inv-b" data-camcerrar>Cerrar</button></div></div></div>';
    global.document.body.appendChild(h);
    h.addEventListener('click', function(e){
      var b = e.target.closest('button'); if(!b) return;
      if(b.hasAttribute('data-cerrar')) return cerrar();
      if(b.hasAttribute('data-tab')){ _v.tab = b.getAttribute('data-tab'); if(_v.tab === 'movs') _cargarMovs(); return pintar(); }
      if(b.hasAttribute('data-cam')) return abrirCam(b.getAttribute('data-cam'));
      if(b.hasAttribute('data-camcerrar')) return cerrarCam();
      if(b.id === 'invLeer') return leerEtiqueta();
      if(b.hasAttribute('data-guardar')) return guardar(b.getAttribute('data-guardar'));
      if(b.hasAttribute('data-cancelar')){ _v.sel = null; _v.fuera = undefined; return pintar(); }
      if(b.hasAttribute('data-mas')){ var c = _el('invCant'); if(c) c.value = Math.max(0, (parseInt(c.value, 10) || 0) + Number(b.getAttribute('data-mas'))); return; }
      if(b.hasAttribute('data-elegir')){ var it = _v.resultados[Number(b.getAttribute('data-elegir'))]; if(it){ if(_v.eanNuevo) aprenderEan(it); elegir(it); } return; }
      if(b.hasAttribute('data-fuera')){ var t = _txt((_el('invFueraCod') || {}).value, 60).toUpperCase(); if(!t){ _aviso('error', 'Escribe el código o una descripción'); return; } _v.fuera = undefined; elegir({c: t, n: 'Encontrado, no estaba en el inventario', p: '', costo: '', u: '', fuera: true}); return; }
      if(b.hasAttribute('data-vincular')) return abrirCam('vincular');
      if(b.hasAttribute('data-camprod')){ _v.avisoLista = ''; return abrirCam('buscar'); }
      if(b.hasAttribute('data-filtro') || b.hasAttribute('data-tab')) _v.avisoLista = '';
      if(b.hasAttribute('data-eanmano')){ _v.cam = {modo: 'vincular'}; return vincular((_el('invEanMano') || {}).value); }
      if(b.hasAttribute('data-excel')) return descargarExcel().catch(function(){ _toast('⚠️ No se pudo armar el Excel'); });
      if(b.hasAttribute('data-movs')) return _cargarMovs();
      if(b.hasAttribute('data-movs-mas')) return _cargarMovs(true);
      if(b.hasAttribute('data-filtro')){ _v.filtro = b.getAttribute('data-filtro'); _v.pagLista = 1; return pintar(); }
      if(b.hasAttribute('data-mas-lista')){ _v.pagLista = (_v.pagLista || 1) + 1; return pintar(); }
      if(b.hasAttribute('data-prod')){ var fx = (_v.filasLista || [])[Number(b.getAttribute('data-prod'))]; if(fx){ _v.tab = 'contar'; _v.fuera = undefined; elegir(fx.it); } return; }
    });
    h.addEventListener('input', function(e){
      if(e.target.id === 'invUbic'){ _ls('inv_ubic', _txt(e.target.value, 40)); return; }
      if(e.target.id === 'invQLista'){ _v.qLista = e.target.value; _v.pagLista = 1; clearTimeout(_v.tq); _v.tq = setTimeout(function(){ pintar(); var q = _el('invQLista'); if(q){ q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 250); return; }
      if(e.target.id !== 'invBuscar') return;
      var l = buscar(e.target.value, _v.items, 8);
      _v.resultados = l;
      var res = _el('invRes');
      if(res) res.innerHTML = l.length ? '<div class="inv-res">' + l.map(function(it, i){ var c = _v.conteos[clave(it.c)]; return '<button type="button" data-elegir="' + i + '"><b>' + _esc(it.c) + '</b> ' + _esc(it.n) + '<small>' + _esc(it.p) + (c ? ' · ✅ contado: ' + c.n : '') + '</small></button>'; }).join('') + '</div>' :
        (e.target.value.trim().length >= 4 ? '<div class="inv-aviso error">⛔ No hay nada en el inventario con «' + _esc(e.target.value.trim()) + '»</div>' : '');
    });
    h.addEventListener('keydown', function(e){
      if(e.key === 'Enter' && e.target.id === 'invBuscar'){ var l = _v.resultados || []; if(l.length === 1 || (l[0] && clave(l[0].c) === clave(e.target.value))){ if(_v.eanNuevo) aprenderEan(l[0]); elegir(l[0]); } else if(!l.length && e.target.value.trim()) noEsta(e.target.value.trim().toUpperCase()); }
      if(e.key === 'Enter' && e.target.id === 'invCant'){ var p = h.querySelector('[data-guardar]'); if(p) p.click(); }
      if(e.key === 'Escape'){ if(_v.cam) cerrarCam(); else cerrar(); }
    });
    h.addEventListener('change', function(e){ if(e.target.id === 'invArchivo' && e.target.files[0]) subirExcel(e.target.files[0]); });
    return h;
  }

  var MOVS_PAG = 25;
  async function _cargarMovs(mas){
    if(!_api().invMovs) return;
    try{
      var antes = mas && _v.movs.length ? _v.movs[_v.movs.length - 1].t : 0;
      var l = await _api().invMovs(MOVS_PAG, '', antes);
      _v.movs = mas ? _v.movs.concat(l) : l;
      if(_v.movs.length > 500) _v.movs = _v.movs.slice(0, 500);
      _v.movsMas = l.length === MOVS_PAG && _v.movs.length < 500;
    }catch(e){ _toast('⚠️ No se pudo leer el historial'); }
    if(_v.tab === 'movs') pintar();
  }

  function pintar(){
    var h = _el('invHoja'); if(!h) return;
    Array.prototype.forEach.call(h.querySelectorAll('[data-tab]'), function(b){ b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === _v.tab)); });
    var buscarAntes = _el('invBuscar') ? _el('invBuscar').value : '';
    _el('invCont').innerHTML = !_v.cargado ? '<div class="inv-vacio">⏳ Cargando inventario…</div>' : _v.tab === 'resumen' ? resumenHtml() : _v.tab === 'movs' ? movsHtml() : _v.tab === 'productos' ? productosHtml() : _v.tab === 'lista' ? listaHtml() : contarHtml();
    var b = _el('invBuscar'); if(b && buscarAntes && !_v.sel) b.value = buscarAntes;
  }

  async function abrir(){
    _hoja().classList.add('on');
    pintar();
    try{ await cargar(); }catch(e){ _v.cargado = true; _aviso('error', '⚠️ Sin conexión: se muestra lo guardado en este equipo'); }
    pintar();
    clearInterval(_v.timer);
    _v.timer = setInterval(function(){
      var h = _el('invHoja'); if(!h || !h.classList.contains('on')){ clearInterval(_v.timer); return; }
      subirCola().catch(function(){}).then(sincronizar).then(function(n){ if(n && !_v.sel && _v.tab !== 'contar') pintar(); }).catch(function(){});
    }, POLL_MS);
  }
  function cerrar(){ cerrarCam(); var h = _el('invHoja'); if(h) h.classList.remove('on'); clearInterval(_v.timer); }

  global.Inventario = {abrir: abrir, cerrar: cerrar, clave: clave, leerExcel: leerExcel, aTexto: aTexto, deTexto: deTexto, indice: indice, buscar: buscar, resolverTexto: resolverTexto, validar: validar, aplicar: aplicar,
    nuevoConteo: nuevoConteo, listar: listar, encontrado: encontrado, buscarPorEan: buscarPorEan, eansDe: eansDe, planVincular: planVincular, conBarras: conBarras, vincular: vincular, resumen: resumen, filasExcel: filasExcel, alEscanear: alEscanear, cargar: cargar, sincronizar: sincronizar, subirCola: subirCola, _v: _v};
})(window);
