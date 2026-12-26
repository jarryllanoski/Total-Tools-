(function(global){
  'use strict';

  var ACTIVOS_PEND = {'NUEVO PEDIDO': 1, 'EN PROCESO': 1, 'POR ALISTAR': 1};
  var DIAS_SEM = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  function _pad(n){ return (n < 10 ? '0' : '') + n; }
  function fechaDe(v){
    if(v == null || v === '') return '';
    var d = typeof v === 'number' ? new Date(v) : new Date(String(v));
    if(isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + _pad(d.getMonth() + 1) + '-' + _pad(d.getDate());
  }
  function hoy(ahora){ return fechaDe(ahora || Date.now()); }
  function mesDe(fecha){ return String(fecha || '').slice(0, 7); }
  function corta(fecha){ var p = String(fecha || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] : ''; }
  function _txt(v, max){ return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200); }
  function _clave(c){ return String(c == null ? '' : c).toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0'); }
  function _num(n){ return typeof n === 'number' && isFinite(n) && n > 0 ? n : ''; }
  function _soles(n){ return 'S/ ' + Number(n || 0).toFixed(2); }

  function proveedores(S){ return ((S && S.suppliers) || []).filter(function(p){ return p && p.id && p.tipo !== 'tienda'; }); }

  function _descManual(x){
    var t = _txt(x.text, 200), c = _txt(x.codigo, 60);
    if(c && t.indexOf(c) === 0) t = t.slice(c.length).replace(/^\s*·\s*/, '');
    return t;
  }

  function armarDia(S, ofertaFn){
    var provs = proveedores(S), grupos = {}, orden = [], sin = [], pend = [];
    function nombre(pid){ var p = provs.find(function(x){ return x.id === pid; }); return p ? (p.name || 'Proveedor') : 'Proveedor'; }
    function grupo(pid){
      if(!grupos[pid]){
        var p = provs.find(function(x){ return x.id === pid; }) || {};
        grupos[pid] = {proveedorId: pid, proveedor: p.name || 'Proveedor', phone: p.phone || '', items: [], total: 0};
        orden.push(pid);
      }
      return grupos[pid];
    }
    ((S && S.shipments) || []).forEach(function(s){
      if(!s || !Array.isArray(s.cotizItems)) return;
      s.cotizItems.forEach(function(r, idx){
        if(!r || r.enTienda || r.quitado || !(r.codigo || r.desc)) return;
        var it = {codigo: _txt(r.codigo, 60), desc: _txt(r.desc, 200), cant: parseInt(r.cant, 10) || 1, cliente: _txt(s.name, 60), pedidoId: s.id, idx: idx, origen: 'pedido'};
        if(r.compra && r.compra.fecha){
          if(!r.compra.recibido && ACTIVOS_PEND[s.status]) pend.push(Object.assign(it, {fecha: r.compra.fecha, proveedorId: r.compra.prov, proveedor: nombre(r.compra.prov), costo: _num(r.costo), recibidos: Number(r.compra.recibidos) || 0}));
          return;
        }
        if(s.status !== 'EN PROCESO' && !(s.status === 'POR ALISTAR' && r.alistado && r.alistado.falta)) return;
        if(r.alistado && r.alistado.falta) it.falta = r.alistado.falta;
        var pid = r.proveedor || '', costo = _num(r.costo);
        if(r.rama) it.de = _txt(r.de, 60);
        if(!pid && ofertaFn){ var o = ofertaFn(r.codigo); if(o){ pid = o.proveedorId; costo = _num(o.costo); it.sugerido = true; if(o.caja > 1) it.caja = o.caja; } }
        else if(pid && ofertaFn){ var o2 = ofertaFn(r.codigo, pid); if(o2){ if(costo === '') costo = _num(o2.costo); if(o2.caja > 1) it.caja = o2.caja; } }
        it.costo = costo;
        if(pid && provs.some(function(p){ return p.id === pid; })) grupo(pid).items.push(it); else sin.push(it);
      });
    });
    provs.forEach(function(p){
      (Array.isArray(p.items) ? p.items : []).forEach(function(x, k){
        if(!x || x.done || !(x.text || x.codigo)) return;
        var it = {codigo: _txt(x.codigo, 60), desc: _descManual(x), cant: parseInt(x.cant, 10) || 1, costo: _num(x.costo), cliente: '', supIdx: k, origen: 'manual'};
        if(x.compra && x.compra.fecha){ pend.push(Object.assign(it, {fecha: x.compra.fecha, proveedorId: p.id, proveedor: p.name || 'Proveedor', recibidos: Number(x.recibidos) || 0})); return; }
        grupo(p.id).items.push(it);
      });
    });
    var lista = orden.map(function(pid){
      var g = grupos[pid];
      g.total = Math.round(g.items.reduce(function(a, it){ return a + (it.costo === '' ? 0 : it.costo * it.cant); }, 0) * 100) / 100;
      g.sinPrecio = g.items.filter(function(it){ return it.costo === ''; }).length;
      return g;
    }).filter(function(g){ return g.items.length; });
    pend.sort(function(a, b){ return String(a.fecha).localeCompare(String(b.fecha)); });
    return {grupos: lista, sinProveedor: sin, pendientes: pend,
      total: Math.round(lista.reduce(function(a, g){ return a + g.total; }, 0) * 100) / 100};
  }

  function consolidar(items){
    var m = {}, orden = [];
    (items || []).forEach(function(it){
      var k = _clave(it.codigo) || ('d:' + String(it.desc).toLowerCase());
      if(!m[k]){ m[k] = {codigo: it.codigo, desc: it.desc, cant: 0, clientes: []}; orden.push(k); }
      m[k].cant += it.cant || 1;
      if(it.cliente && m[k].clientes.indexOf(it.cliente) < 0) m[k].clientes.push(it.cliente);
    });
    return orden.map(function(k){ return m[k]; });
  }

  function numeroOrden(fecha, proveedor){
    var ini = _txt(proveedor, 40).toUpperCase().replace(/[^A-Z0-9 ]/g, '').split(/\s+/).filter(Boolean).map(function(w){ return w.slice(0, 3); }).join('').slice(0, 6) || 'PROV';
    return 'OC-' + String(fecha || '').replace(/-/g, '') + '-' + ini;
  }

  function cajaAviso(items){
    var l = consolidar(items), avisos = [];
    l.forEach(function(x){
      var c = 0;
      (items || []).forEach(function(it){ if(_clave(it.codigo) === _clave(x.codigo) && it.caja > 1) c = it.caja; });
      if(c > 1 && x.cant % c !== 0) avisos.push(x.codigo + ' se vende por caja de ' + c + ' (pides ' + x.cant + ')');
    });
    return avisos;
  }

  function descCorta(desc, codigo){
    var t = _txt(desc, 200);
    if(codigo && t.toUpperCase().indexOf(String(codigo).toUpperCase()) === 0) t = t.slice(String(codigo).length).replace(/^[\s·:-]+/, '');
    if(t.length > 45){ t = t.slice(0, 45); var e = t.lastIndexOf(' '); if(e > 25) t = t.slice(0, e); }
    t = t.replace(/[\s,;/+-]+$/, '');
    if(t === t.toUpperCase()) t = t.toLowerCase().replace(/\b(\d+(?:[.,]\d+)?)(v|ah|nm|w|mm|cm|kg|rpm|bpm|psi|l)\b/gi, function(m, n, u){ return n + u.toUpperCase(); });
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
  }

  function mensaje(grupo, fecha, negocio){
    var l = consolidar(grupo.items);
    var unidades = l.reduce(function(a, x){ return a + (parseInt(x.cant, 10) || 1); }, 0);
    var prov = _txt(grupo.proveedor, 60);
    if(prov === prov.toLowerCase()) prov = prov.replace(/(^|\s)(\S)/g, function(m, a, b){ return a + b.toUpperCase(); });
    var lineas = l.map(function(x, i){
      var cab = (i + 1) + '°.- ' + (x.codigo ? '*' + x.codigo + '*' : '*' + (descCorta(x.desc) || 'Producto') + '*') + ' ...... ' + x.cant + ' und';
      var d = x.codigo ? descCorta(x.desc, x.codigo) : '';
      return cab + (d ? '\n(' + d + ')' : '');
    });
    return 'Hola' + (prov && prov !== 'Proveedor' ? ' ' + prov : '') + ', te escribe ' + (_txt(negocio, 60) || 'nuestra tienda') + '.\n' +
      'Te envío nuestro pedido del ' + corta(fecha) + ' (' + numeroOrden(fecha, grupo.proveedor) + '):\n\n' +
      lineas.join('\n\n') +
      '\n\nTotal: ' + l.length + ' producto' + (l.length === 1 ? '' : 's') + ', ' + unidades + ' unidad' + (unidades === 1 ? '' : 'es') + '.\n' +
      '¿Me confirmas stock y precio, por favor? Muchas gracias.';
  }

  function ordenDe(grupo, ahora){
    return {numero: numeroOrden(fechaDe(ahora || Date.now()), grupo.proveedor), proveedorId: grupo.proveedorId, proveedor: grupo.proveedor, enviado: ahora || Date.now(), total: grupo.total,
      items: grupo.items.map(function(it){
        var o = {codigo: it.codigo, desc: it.desc, cant: it.cant, costo: it.costo, cliente: it.cliente, origen: it.origen, recibido: false};
        if(it.origen === 'pedido'){ o.pedidoId = it.pedidoId; o.idx = it.idx; } else o.supIdx = it.supIdx;
        return o;
      })};
  }

  function juntarOrden(previa, nueva){
    if(!previa || !Array.isArray(previa.items)) return nueva;
    var items = previa.items.concat(nueva.items);
    return Object.assign({}, previa, {items: items, enviado: nueva.enviado,
      total: Math.round(((Number(previa.total) || 0) + (Number(nueva.total) || 0)) * 100) / 100});
  }

  function marcar(S, grupo, fecha, valor){
    var cambiados = {pedidos: [], provs: []};
    grupo.items.forEach(function(it){
      if(it.origen === 'pedido'){
        var s = ((S && S.shipments) || []).find(function(x){ return x.id === it.pedidoId; });
        var r = s && s.cotizItems && s.cotizItems[it.idx];
        if(!r) return;
        if(valor){ r.compra = {fecha: fecha, prov: grupo.proveedorId}; r.proveedor = grupo.proveedorId; if(it.costo !== '') r.costo = it.costo; if(global._histAgregar) global._histAgregar(s, 'compra', (r.codigo || '') + ' x' + (parseInt(r.cant, 10) || 1) + ' a ' + grupo.proveedor + ' (' + numeroOrden(fecha, grupo.proveedor) + ')'); }
        else delete r.compra;
        if(cambiados.pedidos.indexOf(s.id) < 0) cambiados.pedidos.push(s.id);
      } else {
        var p = proveedores(S).find(function(x){ return x.id === grupo.proveedorId; });
        var x = p && p.items && p.items[it.supIdx];
        if(!x) return;
        if(valor) x.compra = {fecha: fecha, prov: grupo.proveedorId}; else delete x.compra;
        if(cambiados.provs.indexOf(p.id) < 0) cambiados.provs.push(p.id);
      }
    });
    return cambiados;
  }

  function marcarRecibido(S, fecha, item, provId, valor){
    if(item.origen === 'pedido'){
      var s = ((S && S.shipments) || []).find(function(x){ return x.id === item.pedidoId; });
      var lista = (s && s.cotizItems) || [];
      var r = lista[item.idx];
      if(!(r && r.compra && r.compra.fecha === fecha && _clave(r.codigo) === _clave(item.codigo))){
        r = lista.find(function(c){ return c && c.compra && c.compra.fecha === fecha && _clave(c.codigo) === _clave(item.codigo) && String(c.desc || '') === String(item.desc || ''); }) ||
          lista.find(function(c){ return c && c.compra && c.compra.fecha === fecha && _clave(c.codigo) === _clave(item.codigo); });
      }
      if(!r) return null;
      var cant = parseInt(r.cant, 10) || 1;
      var n = valor === true ? cant : valor === false ? 0 : Math.max(0, parseInt(valor, 10) || 0);
      r.compra.recibidos = n;
      r.compra.recibido = n >= cant;
      if(global._histAgregar) global._histAgregar(s, 'recibido', (r.codigo || '') + ' ' + n + '/' + cant);
      if(n > cant) r.compra.sobra = n - cant; else delete r.compra.sobra;
      return {pedido: s.id, n: n, cant: cant};
    }
    var p = proveedores(S).find(function(x){ return x.id === provId; });
    var its = (p && p.items) || [];
    var x = its[item.supIdx];
    if(!(x && x.compra && x.compra.fecha === fecha)) x = its.find(function(c){ return c && c.compra && c.compra.fecha === fecha && _clave(c.codigo) === _clave(item.codigo); });
    if(!x) return null;
    var c2 = parseInt(x.cant, 10) || 1;
    var n2 = valor === true ? c2 : valor === false ? 0 : Math.max(0, parseInt(valor, 10) || 0);
    x.recibidos = n2;
    x.done = n2 >= c2;
    return {prov: p.id, n: n2, cant: c2};
  }

  function diasDelMes(mes){
    var y = parseInt(mes.slice(0, 4), 10), m = parseInt(mes.slice(5, 7), 10);
    var n = new Date(y, m, 0).getDate();
    var primero = (new Date(y, m - 1, 1).getDay() + 6) % 7;
    var out = [];
    for(var i = 1; i <= n; i++) out.push(mes + '-' + _pad(i));
    return {dias: out, desfase: primero};
  }

  function mesVecino(mes, delta){
    var y = parseInt(mes.slice(0, 4), 10), m = parseInt(mes.slice(5, 7), 10) - 1 + delta;
    var d = new Date(y, m, 1);
    return d.getFullYear() + '-' + _pad(d.getMonth() + 1);
  }

  function eventos(mes, doc, pedidos){
    var ev = {};
    function dia(f){ return ev[f] = ev[f] || {compras: [], gasto: 0, items: 0, recibidos: 0, nuevos: [], enviados: [], finalizados: [], alistados: [], faltas: [], diferencias: []}; }
    Object.keys(doc || {}).forEach(function(f){
      if(mesDe(f) !== mes || !doc[f] || typeof doc[f] !== 'object') return;
      Object.keys(doc[f]).forEach(function(pid){
        var o = doc[f][pid];
        if(!o || !Array.isArray(o.items)) return;
        var d = dia(f);
        d.compras.push(Object.assign({proveedorId: pid}, o));
        d.gasto = Math.round((d.gasto + (Number(o.total) || 0)) * 100) / 100;
        d.items += o.items.length;
        d.recibidos += o.items.filter(function(it){ return it && it.recibido; }).length;
        o.items.forEach(function(it){
          if(it && typeof it.recibidos === 'number' && it.recibidos !== (parseInt(it.cant, 10) || 1)) d.diferencias.push({codigo: it.codigo, proveedor: o.proveedor, recibidos: it.recibidos, cant: parseInt(it.cant, 10) || 1});
        });
      });
    });
    (pedidos || []).forEach(function(s){
      if(!s) return;
      var fe = s.fechas || {};
      var c = fechaDe(s.createdAt);
      if(mesDe(c) === mes) dia(c).nuevos.push(s);
      var e = fechaDe(fe['ENVIADO'] || s.shalomRegistradoEn);
      if(mesDe(e) === mes) dia(e).enviados.push(s);
      var fin = fechaDe(fe['FINALIZADO'] || s._dlvFecha);
      if(mesDe(fin) === mes) dia(fin).finalizados.push(s);
      var al = fechaDe(fe['ALISTADO']);
      if(mesDe(al) === mes) dia(al).alistados.push(s);
      (Array.isArray(s.hist) ? s.hist : []).forEach(function(h){
        if(!h || h.e !== 'falta') return;
        var fh = fechaDe(h.t);
        if(mesDe(fh) === mes) dia(fh).faltas.push({nombre: s.name, d: h.d, u: h.u});
      });
    });
    return ev;
  }

  function resumenMes(ev){
    var porProv = {}, envios = 0, gasto = 0;
    Object.keys(ev).forEach(function(f){
      var d = ev[f];
      envios += d.enviados.length;
      gasto += d.gasto;
      d.compras.forEach(function(o){ porProv[o.proveedor || 'Proveedor'] = Math.round(((porProv[o.proveedor || 'Proveedor'] || 0) + (Number(o.total) || 0)) * 100) / 100; });
    });
    return {gasto: Math.round(gasto * 100) / 100, envios: envios, porProveedor: porProv};
  }

  var _cache = {};
  async function leerMes(mes, forzar){
    if(!forzar && _cache[mes]) return _cache[mes];
    var d = global._fbComprasMes ? await global._fbComprasMes(mes) : null;
    _cache[mes] = d && typeof d === 'object' ? d : {};
    return _cache[mes];
  }

  async function guardarDia(fecha, fn){
    var mes = mesDe(fecha);
    var doc = await leerMes(mes, true);
    var dia = Object.assign({}, doc[fecha] || {});
    fn(dia);
    if(global._fbComprasDia) await global._fbComprasDia(mes, fecha, dia);
    doc[fecha] = dia;
    _cache[mes] = doc;
    return dia;
  }

  function _ofertaFn(){
    var M = global.StockMotor;
    if(!M || !M.estado || !M.estado().listo) return null;
    var ids = proveedores(global.S).map(function(p){ return p.id; });
    return function(codigo, pid){
      var l = M.ofertas(codigo).filter(function(o){ return ids.indexOf(o.fuente.meta.proveedorId) >= 0 && (!pid || o.fuente.meta.proveedorId === pid); });
      var o = l[0];
      return o ? {proveedorId: o.fuente.meta.proveedorId, costo: o.costo, caja: Number(o.f[4]) || 0} : null;
    };
  }

  function _guardar(c){
    if(typeof global.save !== 'function') return;
    if(c.pedidos && c.pedidos.length) global.save(c.pedidos);
    (c.provs || []).forEach(function(pid){ global.save('supp:' + pid); });
  }

  async function enviar(grupo, ahora){
    var fecha = hoy(ahora);
    var S = global.S;
    var negocio = (S && S.config && S.config.name) || '';
    var msg = mensaje(grupo, fecha, negocio);
    if(grupo.phone && typeof global.waOpen === 'function') global.waOpen(grupo.phone, msg);
    else { try{ await global.navigator.clipboard.writeText(msg); }catch(e){} }
    var orden = ordenDe(grupo, ahora);
    var c = marcar(S, grupo, fecha, true);
    _guardar(c);
    try{
      await guardarDia(fecha, function(dia){ dia[grupo.proveedorId] = juntarOrden(dia[grupo.proveedorId], orden); });
    }catch(e){
      _guardar(marcar(S, grupo, fecha, false));
      throw new Error('No se pudo guardar el historial: no se marcó como enviado');
    }
    if(global.Avisos) global.Avisos.anotar({k: 'compra', i: '📤', t: 'Pedido a ' + grupo.proveedor + ' (' + orden.items.length + ' productos)'}, {silencio: true});
    return {fecha: fecha, orden: orden, mensaje: msg, sinTelefono: !grupo.phone};
  }

  async function deshacer(grupo, fecha, orden){
    var S = global.S;
    _guardar(marcar(S, grupo, fecha, false));
    await guardarDia(fecha, function(dia){
      var o = dia[grupo.proveedorId];
      if(!o || !Array.isArray(o.items)) return;
      var resto = o.items.slice(0, Math.max(0, o.items.length - orden.items.length));
      if(resto.length) dia[grupo.proveedorId] = Object.assign({}, o, {items: resto, total: Math.round(((Number(o.total) || 0) - (Number(orden.total) || 0)) * 100) / 100});
      else delete dia[grupo.proveedorId];
    });
  }

  async function recibir(fecha, provId, item, valor){
    var S = global.S;
    var c = marcarRecibido(S, fecha, item, provId, valor);
    if(c){ _guardar({pedidos: c.pedido ? [c.pedido] : [], provs: c.prov ? [c.prov] : []}); }
    await guardarDia(fecha, function(dia){
      var o = dia[provId];
      if(!o || !Array.isArray(o.items)) return;
      var j = o.items.findIndex(function(it){
        return it && _clave(it.codigo) === _clave(item.codigo) && String(it.desc || '') === String(item.desc || '') &&
          (item.origen === 'pedido' ? it.pedidoId === item.pedidoId : it.origen === 'manual');
      });
      if(j < 0) return;
      var items = o.items.slice();
      var cant = parseInt(items[j].cant, 10) || 1;
      var n = c ? c.n : (valor === true ? cant : valor === false ? 0 : Math.max(0, parseInt(valor, 10) || 0));
      items[j] = Object.assign({}, items[j], {recibido: n >= cant, recibidos: n, recibidoEn: Date.now()});
      dia[provId] = Object.assign({}, o, {items: items});
    });
    return !!c;
  }

  function asignar(item, pid){
    var S = global.S;
    var s = ((S && S.shipments) || []).find(function(x){ return x.id === item.pedidoId; });
    var r = s && s.cotizItems && s.cotizItems[item.idx];
    if(!r) return false;
    r.proveedor = pid || null;
    r.enTienda = false;
    if(typeof global.save === 'function') global.save(s.id);
    return true;
  }

  var ESTILOS = '.cmp-hoja{position:fixed;inset:0;z-index:9990;display:none;align-items:flex-end;justify-content:center;background:color-mix(in srgb,var(--negro) 55%,transparent)}.cmp-hoja.on{display:flex}.cmp-cuerpo{width:min(620px,100vw);max-height:94vh;overflow:auto;background:var(--superficie);color:var(--texto);border-radius:16px 16px 0 0;padding:14px 16px 20px;border:1px solid var(--borde-fuerte);box-sizing:border-box}.cmp-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.cmp-x{min-width:36px;min-height:36px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.cmp-tabs{display:flex;gap:6px;margin-bottom:10px}.cmp-tab{flex:1;min-height:38px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:13px;font-weight:700;cursor:pointer}.cmp-tab[aria-selected="true"]{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.cmp-res{font-size:12px;color:var(--text2);margin:2px 0 10px}.cmp-card{border:1px solid var(--borde-fuerte);border-radius:12px;padding:10px 12px;margin-bottom:10px}.cmp-card h4{margin:0;font-size:14px;display:flex;justify-content:space-between;gap:8px}.cmp-it{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:6px 0;border-bottom:1px solid var(--borde);font-size:12px}.cmp-it:last-of-type{border-bottom:none}.cmp-it small{color:var(--text2);font-size:11px}.cmp-it .cmp-p{font-variant-numeric:tabular-nums;text-align:right}.cmp-ir{width:100%;min-height:40px;margin-top:8px;border-radius:10px;border:none;background:var(--accion);color:var(--sobre-accion);font:inherit;font-size:13px;font-weight:700;cursor:pointer}.cmp-sec{font-size:12px;font-weight:700;margin:14px 0 6px;text-transform:uppercase;letter-spacing:.5px;color:var(--text2)}.cmp-it select{min-height:32px;border-radius:8px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:12px;max-width:160px}.cmp-chk{display:flex;align-items:center;gap:8px;cursor:pointer;min-height:32px}.cmp-chk input{width:20px;height:20px}.cmp-nav{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.cmp-nav b{text-transform:capitalize}.cmp-cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.cmp-dsem{font-size:10px;text-align:center;color:var(--text2);font-weight:700}.cmp-dia{min-height:54px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);font:inherit;padding:4px;display:flex;flex-direction:column;align-items:flex-start;gap:1px;cursor:pointer;text-align:left}.cmp-dia.hoy{border-color:var(--accion)}.cmp-dia[aria-pressed="true"]{background:color-mix(in srgb,var(--accion) 14%,transparent)}.cmp-dia b{font-size:12px}.cmp-dia span{font-size:10px;line-height:1.2;color:var(--text2);white-space:nowrap}.cmp-det{margin-top:12px}.cmp-cant{display:flex;align-items:center;gap:6px;justify-content:flex-end;margin-top:4px}.cmp-cant button{min-width:32px;min-height:32px;border-radius:8px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:14px;cursor:pointer}.cmp-cant .cmp-todo{font-size:11px;padding:0 8px}.cmp-dif{display:block;text-align:right;color:var(--amber);font-size:11px}.cmp-caja{color:var(--amber)}.cmp-sec-btn{width:100%;min-height:36px;margin-top:6px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;font-weight:700;cursor:pointer}.cmp-vacio{font-size:12px;color:var(--text2);padding:10px 0}@media (max-width:480px){.cmp-dia{min-height:48px}.cmp-dia span{font-size:9px}}';

  var _v = {tab: 'hoy', mes: '', dia: '', dato: null, ocupado: false};
  function _el(id){ return global.document.getElementById(id); }
  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }

  function _itemHtml(it, extra){
    var titulo = [it.codigo, it.desc].filter(Boolean).join(' · ');
    var sub = [it.cant + ' und', it.de ? 'va con ' + it.de : '', it.cliente ? '👤 ' + it.cliente : (it.origen === 'manual' ? 'agregado a mano' : ''), it.sugerido ? '⭐ sugerido (más barato)' : '', it.falta ? '⚠️ ' + (it.falta === 'danado' ? 'llegó dañado' : 'faltó al alistar') : ''].filter(Boolean).join(' · ');
    return '<div class="cmp-it"><div>' + _esc(titulo) + '<br><small>' + _esc(sub) + '</small></div><div class="cmp-p">' + (it.costo !== '' && it.costo != null ? _esc(_soles(it.costo * it.cant)) : '<small>sin precio</small>') + (extra || '') + '</div></div>';
  }

  function cantHtml(ref, n, cant){
    var dif = n > cant ? ' · ' + (n - cant) + ' de más' : (n > 0 && n < cant ? ' · faltan ' + (cant - n) : '');
    return '<div class="cmp-cant" aria-label="Unidades que llegaron">' +
      '<button type="button" data-cant="' + _esc(ref) + ':' + Math.max(0, n - 1) + '" aria-label="Una menos" title="Una menos">−</button>' +
      '<b>' + n + '/' + cant + '</b>' +
      '<button type="button" data-cant="' + _esc(ref) + ':' + (n + 1) + '" aria-label="Una más" title="Una más">+</button>' +
      (n === cant ? '<span class="cmp-ok">✅</span>' : '<button type="button" class="cmp-todo" data-cant="' + _esc(ref) + ':' + cant + '">Llegó todo</button>') +
      '</div>' + (dif ? '<small class="cmp-dif">' + _esc(dif.slice(3)) + '</small>' : '');
  }

  async function excelOrden(g, ahora){
    var XLSX = global.cargarXLSX ? await global.cargarXLSX() : global.XLSX;
    if(!XLSX) throw new Error('excel');
    var fecha = hoy(ahora);
    var l = consolidar(g.items);
    var costo = {};
    g.items.forEach(function(it){ if(it.costo !== '' && it.costo != null) costo[_clave(it.codigo)] = it.costo; });
    var filas = [['Orden', numeroOrden(fecha, g.proveedor)], ['Proveedor', g.proveedor], ['Fecha', fecha], [], ['Código', 'Descripción', 'Cantidad', 'Costo', 'Subtotal']];
    var total = 0;
    l.forEach(function(x){ var c = costo[_clave(x.codigo)]; var st = c ? Math.round(c * x.cant * 100) / 100 : ''; if(st) total += st; filas.push([x.codigo, x.desc, x.cant, c || '', st]); });
    filas.push([], ['', '', '', 'Total', Math.round(total * 100) / 100]);
    var ws = XLSX.utils.aoa_to_sheet(filas);
    ws['!cols'] = [{wch: 16}, {wch: 50}, {wch: 10}, {wch: 10}, {wch: 12}];
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Orden');
    XLSX.writeFile(wb, numeroOrden(fecha, g.proveedor) + '.xlsx');
    return filas;
  }

  function hoyHtml(d, enviadosHoy){
    var h = '<div class="cmp-res">' + d.grupos.length + ' proveedor' + (d.grupos.length === 1 ? '' : 'es') + ' · total aprox. <b>' + _esc(_soles(d.total)) + '</b> · costo = el precio más bajo de su lista</div>';
    if(!d.grupos.length && !d.sinProveedor.length) h += '<div class="cmp-vacio">No hay nada por pedir hoy. Los faltantes de las cotizaciones en EN PROCESO y lo que agregas con ➕ Pedir aparecen aquí.</div>';
    d.grupos.forEach(function(g, i){
      h += '<div class="cmp-card"><h4><span>🏭 ' + _esc(g.proveedor) + '</span><span>' + _esc(_soles(g.total)) + '</span></h4>' +
        g.items.map(function(it){ return _itemHtml(it); }).join('') +
        (g.sinPrecio ? '<div class="cmp-res">' + g.sinPrecio + ' sin precio en su lista</div>' : '') +
        cajaAviso(g.items).map(function(a){ return '<div class="cmp-res cmp-caja">📦 ' + _esc(a) + '</div>'; }).join('') +
        '<button type="button" class="cmp-ir" data-enviar="' + i + '">📤 ' + (g.phone ? 'Enviar a ' + _esc(g.proveedor) + ' por WhatsApp' : 'Copiar pedido (sin teléfono)') + '</button>' +
        '<button type="button" class="cmp-sec-btn" data-excel="' + i + '" aria-label="Descargar la orden en Excel" title="Descargar la orden en Excel">📊 Orden en Excel</button></div>';
    });
    if(d.sinProveedor.length){
      var provs = proveedores(global.S);
      h += '<div class="cmp-sec">⚠️ Sin proveedor (' + d.sinProveedor.length + ')</div><div class="cmp-card">' + d.sinProveedor.map(function(it, k){
        return _itemHtml(it, '<br><select data-asignar="' + k + '" aria-label="Elegir proveedor"><option value="">Elegir…</option>' + provs.map(function(p){ return '<option value="' + _esc(p.id) + '">' + _esc(p.name || 'Proveedor') + '</option>'; }).join('') + '</select>');
      }).join('') + '<div class="cmp-res">Nadie lo tiene en sus listas: elige a quién pedirlo.</div></div>';
    }
    if(d.pendientes.length){
      h += '<div class="cmp-sec">⏳ Pedidos que aún no llegan (' + d.pendientes.length + ')</div><div class="cmp-card">' + d.pendientes.map(function(it, k){
        return _itemHtml(Object.assign({}, it, {cliente: (it.cliente ? it.cliente + ' · ' : '') + it.proveedor + ' desde el ' + corta(it.fecha)}),
          cantHtml('p:' + k, it.recibidos || 0, it.cant));
      }).join('') + '</div>';
    }
    if(enviadosHoy && enviadosHoy.length){
      h += '<div class="cmp-sec">✅ Ya enviados hoy</div>' + enviadosHoy.map(function(o){
        return '<div class="cmp-card"><h4><span>🏭 ' + _esc(o.proveedor) + '</span><span>' + _esc(_soles(o.total)) + '</span></h4><div class="cmp-res">' + o.items.length + ' ítems · ' + o.items.filter(function(x){ return x.recibido; }).length + ' recibidos</div></div>';
      }).join('');
    }
    return h;
  }

  function calendarioHtml(mes, ev, sel, hoyF){
    var dm = diasDelMes(mes), r = resumenMes(ev);
    var y = parseInt(mes.slice(0, 4), 10), m = parseInt(mes.slice(5, 7), 10);
    var h = '<div class="cmp-nav"><button type="button" class="cmp-x" data-mes="-1" aria-label="Mes anterior" title="Mes anterior">‹</button><b>' + MESES[m - 1] + ' ' + y + '</b><button type="button" class="cmp-x" data-mes="1" aria-label="Mes siguiente" title="Mes siguiente">›</button></div>' +
      '<div class="cmp-res">Compras del mes <b>' + _esc(_soles(r.gasto)) + '</b> · ' + r.envios + ' envíos' + (Object.keys(r.porProveedor).length ? ' · ' + Object.keys(r.porProveedor).map(function(p){ return _esc(p) + ' ' + _esc(_soles(r.porProveedor[p])); }).join(' · ') : '') + '</div>' +
      '<div class="cmp-cal">' + DIAS_SEM.map(function(d){ return '<div class="cmp-dsem">' + d + '</div>'; }).join('');
    for(var i = 0; i < dm.desfase; i++) h += '<div></div>';
    dm.dias.forEach(function(f){
      var e = ev[f], n = parseInt(f.slice(8), 10);
      var marcas = e ? [e.compras.length ? '🛒' + e.compras.length : '', e.alistados.length ? '📋' + e.alistados.length : '', e.enviados.length ? '🚚' + e.enviados.length : '', e.finalizados.length ? '🏁' + e.finalizados.length : '', e.faltas.length + e.diferencias.length ? '⚠️' + (e.faltas.length + e.diferencias.length) : ''].filter(Boolean) : [];
      var nombre = n + ' de ' + MESES[m - 1] + (e ? ': ' + e.compras.length + ' compras, ' + e.enviados.length + ' envíos, ' + e.finalizados.length + ' finalizados' : '');
      h += '<button type="button" class="cmp-dia' + (f === hoyF ? ' hoy' : '') + '" data-dia="' + f + '" aria-pressed="' + (f === sel) + '" aria-label="' + _esc(nombre) + '" title="' + _esc(nombre) + '"><b>' + n + '</b>' + marcas.map(function(x){ return '<span>' + x + '</span>'; }).join('') + '</button>';
    });
    h += '</div><div class="cmp-det" id="cmpDet">' + (sel ? detalleHtml(sel, ev[sel]) : '<div class="cmp-vacio">Toca un día para ver qué se pidió y qué se envió.</div>') + '</div>';
    return h;
  }

  function detalleHtml(f, e){
    var p = f.split('-'), t = '<div class="cmp-sec">' + parseInt(p[2], 10) + ' de ' + MESES[parseInt(p[1], 10) - 1] + '</div>';
    if(!e) return t + '<div class="cmp-vacio">Sin movimientos este día.</div>';
    var h = t;
    if(e.compras.length){
      h += e.compras.map(function(o){
        return '<div class="cmp-card"><h4><span>🛒 ' + _esc(o.proveedor) + '</span><span>' + _esc(_soles(o.total)) + '</span></h4>' +
          o.items.map(function(it, j){
            var nr = typeof it.recibidos === 'number' ? it.recibidos : (it.recibido ? it.cant : 0);
            return _itemHtml(it, cantHtml('r:' + o.proveedorId + ':' + j, nr, it.cant));
          }).join('') + '</div>';
      }).join('');
    }
    function lista(titulo, l, fn){ return l.length ? '<div class="cmp-sec">' + titulo + ' (' + l.length + ')</div><div class="cmp-card">' + l.map(fn).join('') + '</div>' : ''; }
    h += lista('⚠️ Faltas y diferencias', e.faltas.concat(e.diferencias), function(x){
      return x.proveedor ? '<div class="cmp-it"><div>' + _esc(x.codigo) + '<br><small>' + _esc(x.proveedor) + '</small></div><div class="cmp-p">llegaron ' + x.recibidos + ' de ' + x.cant + '</div></div>' :
        '<div class="cmp-it"><div>' + _esc(x.d) + '<br><small>' + _esc(x.nombre) + (x.u ? ' · ' + _esc(x.u) : '') + '</small></div><div class="cmp-p">al alistar</div></div>';
    });
    h += lista('📋 Alistados', e.alistados, function(s){ return '<div class="cmp-it"><div>' + _esc(s.name) + '</div><div class="cmp-p">' + _esc(s.status) + '</div></div>'; });
    h += lista('🚚 Enviados', e.enviados, function(s){ return '<div class="cmp-it"><div>' + _esc(s.name) + '<br><small>' + _esc([s.courier, s.shalomGuia || s.trackingOrderNumber].filter(Boolean).join(' · ')) + '</small></div><div class="cmp-p">' + _esc(s.status) + '</div></div>'; });
    h += lista('🆕 Pedidos nuevos', e.nuevos, function(s){ return '<div class="cmp-it"><div>' + _esc(s.name) + '</div><div class="cmp-p">' + _esc(s.status) + '</div></div>'; });
    h += lista('🏁 Finalizados', e.finalizados, function(s){ return '<div class="cmp-it"><div>' + _esc(s.name) + '</div><div class="cmp-p"></div></div>'; });
    return h;
  }

  function _hoja(){
    var h = _el('cmpHoja'); if(h) return h;
    if(!_el('cmpEstilos')){ var st = global.document.createElement('style'); st.id = 'cmpEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st); }
    h = global.document.createElement('div');
    h.id = 'cmpHoja'; h.className = 'cmp-hoja';
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-labelledby', 'cmpTitulo');
    h.innerHTML = '<div class="cmp-cuerpo"><div class="cmp-cab"><b id="cmpTitulo">🛒 Compras a proveedores</b><span><button type="button" class="cmp-x" onclick="if(window.Ayuda)Ayuda.abrir(\'compras\')" aria-label="Ayuda de compras" title="Ayuda de compras">📖</button> <button type="button" class="cmp-x" id="cmpCerrar" aria-label="Cerrar" title="Cerrar">✕</button></span></div>' +
      '<div class="cmp-tabs" role="tablist"><button type="button" class="cmp-tab" role="tab" data-tab="hoy">🛒 Pedido del día</button><button type="button" class="cmp-tab" role="tab" data-tab="cal">📅 Calendario</button></div>' +
      '<div id="cmpCuerpo" aria-live="polite"></div></div>';
    global.document.body.appendChild(h);
    h.addEventListener('click', function(e){
      if(e.target === h) return cerrar();
      var t = e.target.closest ? e.target.closest('[data-tab],[data-enviar],[data-mes],[data-dia],[data-cant],[data-excel]') : null;
      if(!t) return;
      if(t.hasAttribute('data-cant')) return _cantUI(t.getAttribute('data-cant'));
      if(t.hasAttribute('data-excel')){ var gx = _v.dato && _v.dato.grupos[Number(t.getAttribute('data-excel'))]; if(gx) excelOrden(gx).catch(function(){ _toast('⚠️ No se pudo armar el Excel'); }); return; }
      if(t.hasAttribute('data-tab')) return mostrar(t.getAttribute('data-tab'));
      if(t.hasAttribute('data-enviar')) return _enviarUI(Number(t.getAttribute('data-enviar')));
      if(t.hasAttribute('data-mes')){ _v.mes = mesVecino(_v.mes, Number(t.getAttribute('data-mes'))); _v.dia = ''; return mostrar('cal'); }
      if(t.hasAttribute('data-dia')){ _v.dia = t.getAttribute('data-dia'); return mostrar('cal'); }
    });
    h.addEventListener('change', function(e){
      var t = e.target;
      if(t.hasAttribute('data-asignar')) _asignarUI(Number(t.getAttribute('data-asignar')), t.value);
      else if(t.hasAttribute('data-pend')) _pendUI(Number(t.getAttribute('data-pend')), t.checked);
      else if(t.hasAttribute('data-rec')) _recUI(t.getAttribute('data-rec'), t.checked);
    });
    h.addEventListener('keydown', function(e){ if(e.key === 'Escape') cerrar(); });
    _el('cmpCerrar').onclick = cerrar;
    return h;
  }

  async function mostrar(tab){
    _v.tab = tab || _v.tab;
    Array.prototype.forEach.call(global.document.querySelectorAll('.cmp-tab'), function(b){ b.setAttribute('aria-selected', String(b.getAttribute('data-tab') === _v.tab)); });
    var box = _el('cmpCuerpo'); if(!box) return;
    var f = hoy();
    if(_v.tab === 'hoy'){
      _v.dato = armarDia(global.S, _ofertaFn());
      var doc = {};
      try{ doc = await leerMes(mesDe(f)); }catch(e){}
      var env = doc[f] ? Object.keys(doc[f]).map(function(k){ return doc[f][k]; }).filter(function(o){ return o && Array.isArray(o.items); }) : [];
      box.innerHTML = hoyHtml(_v.dato, env);
    } else {
      _v.mes = _v.mes || mesDe(f);
      box.innerHTML = '<div class="cmp-vacio">Cargando…</div>';
      var d = {};
      try{ d = await leerMes(_v.mes); }catch(e){ _toast('⚠️ No se pudo leer el historial'); }
      _v.ev = eventos(_v.mes, d, (global.S && global.S.shipments) || []);
      box.innerHTML = calendarioHtml(_v.mes, _v.ev, _v.dia, f);
    }
  }

  async function _enviarUI(i){
    var g = _v.dato && _v.dato.grupos[i];
    if(!g || _v.ocupado) return;
    _v.ocupado = true;
    try{
      var r = await enviar(g);
      if(r.sinTelefono) _toast('📋 Pedido copiado: pégalo en el chat de ' + g.proveedor);
      if(global.SiguientePaso && global.SiguientePaso.ofrecerDeshacer){
        global.SiguientePaso.ofrecerDeshacer('📤 Pedido a ' + g.proveedor + ' guardado en el historial', function(){ deshacer(g, r.fecha, r.orden).then(function(){ mostrar('hoy'); }); });
      } else _toast('📤 Pedido a ' + g.proveedor + ' guardado en el historial');
      if(typeof global.render === 'function') global.render();
    }catch(e){ _toast('⚠️ ' + ((e && e.message) || 'No se pudo')); }
    finally{ _v.ocupado = false; mostrar('hoy'); }
  }

  function _asignarUI(k, pid){
    var it = _v.dato && _v.dato.sinProveedor[k];
    if(!it || !pid) return;
    if(it.origen === 'pedido' && asignar(it, pid)){ _toast('🏭 Asignado'); mostrar('hoy'); }
  }

  async function _cantUI(ref){
    var p = String(ref).split(':');
    var n = Number(p[p.length - 1]);
    if(p[0] === 'p'){
      var it = _v.dato && _v.dato.pendientes[Number(p[1])];
      if(!it) return;
      try{ await recibir(it.fecha, it.proveedorId, it, n); _toast(n >= it.cant ? '✅ Llegó completo' : '📦 Llegaron ' + n + ' de ' + it.cant); }
      catch(e){ _toast('⚠️ No se pudo guardar'); }
      return mostrar('hoy');
    }
    var pid = p[1], j = Number(p[2]);
    var e2 = _v.ev && _v.ev[_v.dia];
    var o = e2 && e2.compras.find(function(x){ return x.proveedorId === pid; });
    var it2 = o && o.items[j];
    if(!it2) return;
    try{ await recibir(_v.dia, pid, it2, n); _toast(n >= it2.cant ? '✅ Llegó completo' : '📦 Llegaron ' + n + ' de ' + it2.cant); }
    catch(er){ _toast('⚠️ No se pudo guardar'); }
    mostrar('cal');
  }

  async function _pendUI(k, valor){
    var it = _v.dato && _v.dato.pendientes[k];
    if(!it) return;
    try{ await recibir(it.fecha, it.proveedorId, it, valor); _toast(valor ? '✅ Marcado como recibido' : 'Desmarcado'); }
    catch(e){ _toast('⚠️ No se pudo guardar'); }
    mostrar('hoy');
  }

  async function _recUI(ref, valor){
    var p = ref.split(':'), pid = p[0], j = Number(p[1]);
    var e = _v.ev && _v.ev[_v.dia];
    var o = e && e.compras.find(function(x){ return x.proveedorId === pid; });
    var it = o && o.items[j];
    if(!it) return;
    try{ await recibir(_v.dia, pid, it, valor); _toast(valor ? '✅ Marcado como recibido' : 'Desmarcado'); }
    catch(er){ _toast('⚠️ No se pudo guardar'); }
    mostrar('cal');
  }

  function cerrar(){ var h = _el('cmpHoja'); if(h) h.classList.remove('on'); }

  async function abrir(tab){
    _hoja().classList.add('on');
    if(global.Shalom && global.Shalom.modulo){
      try{ await global.Shalom.modulo('stock'); await global.StockMotor.asegurar(); }catch(e){}
    }
    return mostrar(tab || 'hoy');
  }

  global.Compras = {descCorta: descCorta, numeroOrden: numeroOrden, cajaAviso: cajaAviso, cantHtml: cantHtml, excelOrden: excelOrden, fechaDe: fechaDe, hoy: hoy, corta: corta, armarDia: armarDia, consolidar: consolidar, mensaje: mensaje, ordenDe: ordenDe, juntarOrden: juntarOrden,
    marcar: marcar, marcarRecibido: marcarRecibido, diasDelMes: diasDelMes, mesVecino: mesVecino, eventos: eventos, resumenMes: resumenMes,
    leerMes: leerMes, guardarDia: guardarDia, enviar: enviar, deshacer: deshacer, recibir: recibir, asignar: asignar,
    hoyHtml: hoyHtml, calendarioHtml: calendarioHtml, detalleHtml: detalleHtml, abrir: abrir, cerrar: cerrar, mostrar: mostrar, _limpiarCache: function(){ _cache = {}; }};
})(window);
