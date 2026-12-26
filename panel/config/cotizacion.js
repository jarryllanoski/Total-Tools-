(function(){
  'use strict';
(function(){ if(typeof document==='undefined'||!document.head||document.getElementById('cotOfEstilos')) return; var st=document.createElement('style'); st.id='cotOfEstilos'; st.textContent=".cotiz-rama{margin-left:18px;border-style:dashed!important}.cotiz-rama-de{font-size:10.5px;color:var(--text2);margin-top:4px;padding-left:2px}.cotiz-rama-btn{background:none;border:1px solid var(--bd);border-radius:8px;color:var(--text);min-width:30px;min-height:30px;cursor:pointer;flex-shrink:0}.cotiz-margen{font-size:10.5px;color:var(--green);margin-top:4px;padding-left:2px;font-weight:700}.cotiz-margen.neg{color:var(--red)}.cotiz-rama-panel{margin-top:6px;display:grid;gap:4px}.cotiz-rama-panel input{min-height:34px;border-radius:8px;border:1px solid var(--bd);background:var(--bg2);color:var(--text);padding:6px 8px;font:inherit;font-size:12px}.cotiz-rama-op{text-align:left;min-height:32px;border-radius:8px;border:1px solid var(--bd);background:transparent;color:var(--text);font:inherit;font-size:11.5px;cursor:pointer;padding:4px 8px}.cotiz-rama-t{font-size:10.5px;color:var(--text2)}.cotiz-rama-x{justify-self:end;background:none;border:none;color:var(--text2);font:inherit;font-size:11px;cursor:pointer;min-height:28px}.cotiz-ofertas{font-size:10.5px;color:var(--blue);margin-top:5px;padding-left:2px;line-height:1.6}.cotiz-ofertas .cotiz-mejor{color:var(--green);font-weight:700}.cotiz-barato{width:100%;min-height:36px;margin-bottom:8px;border-radius:10px;border:1.5px solid color-mix(in srgb,var(--green) 40%,transparent);background:color-mix(in srgb,var(--green) 12%,transparent);color:var(--green);font:inherit;font-size:12px;font-weight:700;cursor:pointer}"; document.head.appendChild(st); })();


  var PDFJS_SRC    = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
  var PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  var _pdfLoading  = null;

  var _curId = null;

  var STOCK_PREFIX = 'tt_stock_';
  var TIENDA_ID    = 'sup_tienda';
  function _stockKey(pid){ return STOCK_PREFIX + pid; }
  var Stock = {
    get: function(pid){ try{ var r=localStorage.getItem(_stockKey(pid)); return r?JSON.parse(r):null; }catch(e){ return null; } },
    set: function(pid,data){ try{ localStorage.setItem(_stockKey(pid), JSON.stringify(data)); return true; }catch(e){ return false; } },
    del: function(pid){ try{ localStorage.removeItem(_stockKey(pid)); }catch(e){} },
    find: function(pid,cod){ var s=this.get(pid); var l=(s&&s.catalog&&cod)?(s.catalog[String(cod).trim().toUpperCase()]||null):null; return l||_nubeFind(pid,cod); },
    importAOA: function(pid,aoa,fileName){ var res=_detectAndBuild(aoa); if(!res||!res.meta.count) return 0; this.set(pid,{catalog:res.catalog,meta:res.meta,fileName:fileName||'',ts:Date.now()}); return res.meta.count; }
  };
  try{ if(!localStorage.getItem(_stockKey(TIENDA_ID))){ var _old=localStorage.getItem('tt_cotiz_stock'); if(_old){ localStorage.setItem(_stockKey(TIENDA_ID), _old); localStorage.removeItem('tt_cotiz_stock'); } } }catch(e){}

  function _nube(){ return (window.StockMotor && StockMotor.estado && StockMotor.estado().listo) ? StockMotor : null; }
  function _nubeFind(pid,cod){
    var M=_nube(); if(!M||!pid||!cod) return null;
    var o=M.ofertaDe(pid,cod); if(!o) return null;
    return {codigo:o.f[0], desc:o.f[1], precio:o.costo===''?'':o.costo, stock:o.f[2], nube:true};
  }
  function _ofertas(cod){ var M=_nube(); return (M&&cod)?M.ofertas(cod).filter(function(o){ return !!o.fuente.meta.proveedorId; }):[]; }
  function _masBarato(cod){ var o=_ofertas(cod)[0]; return (o && typeof o.costo==='number' && _provs().some(function(p){ return p.id===o.fuente.meta.proveedorId; })) ? o : null; }
  function _soles(n){ return 'S/ '+Number(n).toFixed(2); }

  function _tiendaProvId(){ var t=((window.S&&S.suppliers)||[]).find(function(x){ return x.tipo==='tienda'; }); return t?t.id:TIENDA_ID; }
  function _tiendaStock(){ return Stock.get(_tiendaProvId()); }
  function _stockFind(cod){ return Stock.find(_tiendaProvId(), cod); }
  function _provs(){ return ((window.S&&S.suppliers)||[]).filter(function(x){ return x.tipo!=='tienda'; }); }
  function _provName(id){ var p=((window.S&&S.suppliers)||[]).find(function(x){ return x.id===id; }); return p?(p.name||'proveedor'):'proveedor'; }
  function _provsOrdenados(codigo){
    var orden={}; _ofertas(codigo).forEach(function(o,i){ if(!(o.fuente.meta.proveedorId in orden)) orden[o.fuente.meta.proveedorId]=i; });
    var conStock=[], sinStock=[];
    _provs().forEach(function(pv){ (Stock.find(pv.id, codigo) ? conStock : sinStock).push(pv); });
    conStock.sort(function(a,b){ var x=(a.id in orden)?orden[a.id]:999, y=(b.id in orden)?orden[b.id]:999; return x-y; });
    return conStock.concat(sinStock);
  }
  function _sinElegirConOferta(){ return _rows.filter(function(r){ return !r.enTienda && !r.proveedor && _masBarato(r.codigo); }); }
  function _haySources(){
    if(_nube() && Object.keys(StockMotor.estado().porClave||{}).length) return true;
    if(_tiendaStock()) return true;
    return _provs().some(function(pv){ return !!Stock.get(pv.id); });
  }
  function _clasificarItem(r){
    if(r.enTienda || _stockFind(r.codigo)) return { tipo:'tienda' };
    var enProvs=_provs().filter(function(pv){ return !!Stock.find(pv.id, r.codigo); });
    if(enProvs.length) return { tipo:'proveedor', provs:enProvs };
    return { tipo:'faltante' };
  }

  function _esc(s){ return (typeof escH==='function') ? escH(s) : String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function _toast(m){ if(typeof toast==='function') toast(m); }
  function _find(id){ return (window.S&&S.shipments||[]).find(function(x){return x.id===id;}); }

  var RE_CODIGO = /^([A-Z]{2,5}[-]?\d{4,})\b\s*[-–—]?\s*(.*)$/;
  var RE_CANT   = /^(\d{1,5})\s*(?:UND|UNID|U|PZA|PZS|PCS)\b/i;
  var RE_SOLO_NUM = /^\d[\d.,]*$/;

  function parseTexto(raw){
    if(window.ComprobanteTexto && ComprobanteTexto.parsear){
      return ComprobanteTexto.parsear(raw).map(function(x){ var r={codigo:x.codigo, desc:x.desc, cant:x.cant||1, enTienda:false, ean:x.ean||''}; if(x.precio>0) r.venta=x.precio; return r; });
    }
    var out = [];
    if(!raw) return out;
    var lines = String(raw).replace(/\r/g,'').split('\n')
      .map(function(l){ return l.trim(); })
      .filter(function(l){ return l.length>0; });

    var cur = null;
    function push(){ if(cur && cur.codigo){ cur.desc=(cur.desc||'').trim(); out.push(cur); } cur=null; }

    for(var i=0;i<lines.length;i++){
      var ln = lines[i];
      var mCant = ln.match(RE_CANT);
      if(mCant && cur){
        cur.cant = parseInt(mCant[1],10) || 1;
        push();
        continue;
      }
      var mCod = ln.match(RE_CODIGO);
      if(mCod){
        push();
        cur = { codigo: mCod[1].toUpperCase(), desc: (mCod[2]||'').trim(), cant: 1 };
        continue;
      }
      if(cur && !RE_SOLO_NUM.test(ln) && !/^(SUBTOTAL|I\.?G\.?V|TOTAL|MONTO|SON:|CANT|P\.?UNIT|IMPORTE|FORMA DE PAGO|CAJERO|CLIENTE|DIRECC|DNI|RUC|BOLETA|FECHA|GRACIAS)/i.test(ln)){
        cur.desc = (cur.desc ? cur.desc+' ' : '') + ln;
      }
    }
    push();
    return out;
  }

  var CODE_RE = /^[A-Z]{2,6}[-]?\d{3,}/i;
  function _detectAndBuild(aoa){
    if(!aoa || !aoa.length) return null;
    var nCols = aoa.reduce(function(m,r){ return Math.max(m, (r||[]).length); }, 0);
    var v = function(r,c){ return (aoa[r] && aoa[r][c]!=null) ? String(aoa[r][c]).trim() : ''; };

    var codeCol=-1, best=0;
    for(var c=0;c<nCols;c++){ var cnt=0; for(var r=0;r<aoa.length;r++){ if(CODE_RE.test(v(r,c))) cnt++; } if(cnt>best){ best=cnt; codeCol=c; } }
    if(codeCol<0 || best===0) return null;

    var firstData=0; for(var r2=0;r2<aoa.length;r2++){ if(CODE_RE.test(v(r2,codeCol))){ firstData=r2; break; } }
    var header = firstData>0 ? (aoa[firstData-1]||[]).map(function(h){ return String(h==null?'':h).trim(); }) : [];
    var hkw = function(c,kw){ return new RegExp(kw,'i').test(header[c]||''); };

    var descCol=-1;
    for(var c3=0;c3<nCols;c3++){ if(c3!==codeCol && hkw(c3,'desc|nombre|producto|articul|detalle')){ descCol=c3; break; } }
    if(descCol<0){ var bl=0; for(var c4=0;c4<nCols;c4++){ if(c4===codeCol) continue; var tot=0,n=0; for(var r4=firstData;r4<aoa.length;r4++){ var s=v(r4,c4); if(s && isNaN(Number(s.replace(/[^\d.,-]/g,'')))){ tot+=s.length; n++; } } var avg=n?tot/n:0; if(avg>bl){ bl=avg; descCol=c4; } } }

    var precioCols=[];
    for(var c5=0;c5<nCols;c5++){ if(c5===codeCol||c5===descCol) continue; if(hkw(c5,'precio|pvp|costo|importe|valor')) precioCols.push(c5); }
    if(!precioCols.length){ for(var c6=0;c6<nCols;c6++){ if(c6===codeCol||c6===descCol) continue; var num=0,tn=0; for(var r6=firstData;r6<aoa.length;r6++){ var raw=v(r6,c6); if(raw){ tn++; if(/\d/.test(raw)&&/[.,]/.test(raw)) num++; } } if(tn && num/tn>0.5) precioCols.push(c6); } }
    var precioCol = precioCols.length ? precioCols[precioCols.length-1] : -1;

    var stockCol=-1;
    for(var c7=0;c7<nCols;c7++){ if(c7===codeCol) continue; if(hkw(c7,'stock|cantidad|dispon|exist|saldo')){ stockCol=c7; break; } }

    var catalog={};
    for(var r7=firstData;r7<aoa.length;r7++){
      var cod=v(r7,codeCol).toUpperCase();
      if(!CODE_RE.test(cod)) continue;
      catalog[cod]={
        codigo: cod,
        desc:   descCol>=0   ? v(r7,descCol)   : '',
        precio: precioCol>=0 ? v(r7,precioCol) : '',
        stock:  stockCol>=0  ? v(r7,stockCol)  : ''
      };
    }
    return { catalog: catalog, meta: { count:Object.keys(catalog).length, codeCol:codeCol, descCol:descCol, precioCol:precioCol, stockCol:stockCol, header:header } };
  }

  function _renderStockBar(){
    var info=document.getElementById('cotizStockInfo'); if(!info) return;
    var t=_tiendaStock();
    if(t && t.meta){ info.innerHTML='🏬 Stock de tienda: <b>'+t.meta.count+'</b> productos'+(t.fileName?(' · '+_esc(t.fileName)):''); }
    else { info.textContent='🏬 Sin stock de tienda cargado'; }
  }

  function _ensurePdfjs(){
    if(window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if(_pdfLoading) return _pdfLoading;
    _pdfLoading = new Promise(function(resolve,reject){
      var s=document.createElement('script');
      s.src=PDFJS_SRC;
      s.onload=function(){
        if(window.pdfjsLib){
          try{ window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; }catch(e){}
          resolve(window.pdfjsLib);
        } else reject(new Error('pdf.js no cargó'));
      };
      s.onerror=function(){ reject(new Error('No se pudo descargar pdf.js')); };
      document.head.appendChild(s);
    });
    return _pdfLoading;
  }

  function _pdfToText(arrayBuffer){
    return _ensurePdfjs().then(function(pdfjs){
      return pdfjs.getDocument({data:arrayBuffer}).promise.then(function(pdf){
        var pages=[];
        for(var p=1;p<=pdf.numPages;p++) pages.push(p);
        return pages.reduce(function(chain,p){
          return chain.then(function(acc){
            return pdf.getPage(p).then(function(page){
              return page.getTextContent().then(function(tc){
                var rows={};
                tc.items.forEach(function(it){
                  var y=Math.round((it.transform&&it.transform[5])||0);
                  (rows[y]=rows[y]||[]).push({x:(it.transform&&it.transform[4])||0, s:it.str});
                });
                var ys=Object.keys(rows).map(Number).sort(function(a,b){return b-a;});
                var txt=ys.map(function(y){
                  return rows[y].sort(function(a,b){return a.x-b.x;}).map(function(o){return o.s;}).join(' ');
                }).join('\n');
                return acc + '\n' + txt;
              });
            });
          });
        }, Promise.resolve(''));
      });
    });
  }

  function _ensurePanel(){
    if(document.getElementById('cotizOverlay')) return;
    var ov=document.createElement('div');
    ov.id='cotizOverlay';
    ov.className='overlay';
    ov.innerHTML=''
      + '<div class="sheet" onclick="event.stopPropagation()" style="max-height:88vh;display:flex;flex-direction:column">'
      +   '<div class="sheet-handle"></div>'
      +   '<div class="sheet-title" style="display:flex;align-items:center;justify-content:space-between;gap:8px">'
      +     '<span>🧾 Cotización — <span id="cotizWho"></span></span>'
      +     '<span style="display:flex;align-items:center;gap:10px;flex-shrink:0">'
      +       '<span id="cotizCount" style="font-size:11px;color:var(--text2);font-weight:400"></span>'
      +       '<span onclick="if(window.Ayuda)Ayuda.abrir(\'cotizacion\')" style="font-size:12px;color:var(--purple);cursor:pointer;font-weight:600" title="Ayuda">📖</span>'
      +     '</span>'
      +   '</div>'
      +   '<div id="cotizDoc"></div>'
      +   '<div id="cotizDesc" style="font-size:11px;color:var(--text2);line-height:1.5;margin-bottom:10px">Se <b>jala solo</b> del comprobante del pedido, o subí el <b>PDF</b> / <b>pegá el texto</b>. Se extrae código, descripción y cantidad — todo editable.</div>'
      +   '<div id="cotizInputRow" style="display:flex;gap:8px;margin-bottom:10px">'
      +     '<label style="flex:1;padding:12px 8px;background:var(--bg2);border:1.5px solid var(--bd);border-radius:12px;color:var(--text);font-weight:600;font-size:13px;text-align:center;cursor:pointer">📄 Subir PDF'
      +       '<input type="file" accept="application/pdf,.pdf" style="display:none" onchange="Cotizacion._onPdf(this)"></label>'
      +     '<button onclick="Cotizacion._togglePaste()" style="flex:1;padding:12px 8px;background:var(--bg2);border:1.5px solid var(--bd);border-radius:12px;color:var(--text);font-weight:600;font-size:13px;cursor:pointer;font-family:inherit">📋 Pegar texto</button>'
      +   '</div>'
      +   '<div id="cotizPasteBox" style="display:none;margin-bottom:10px">'
      +     '<textarea id="cotizPaste" placeholder="Pegá aquí el texto de la boleta…" style="width:100%;min-height:90px;background:var(--bg2);border:1px solid var(--bd);border-radius:10px;color:var(--text);padding:10px;font-size:12px;font-family:inherit;box-sizing:border-box"></textarea>'
      +     '<button onclick="Cotizacion._parsePasted()" style="width:100%;margin-top:6px;padding:10px;background:var(--blue-fill);border:none;border-radius:10px;color:var(--sobre-accion);font-weight:700;font-size:13px;cursor:pointer;font-family:inherit">✨ Extraer</button>'
      +   '</div>'
      +   '<div id="cotizStockBar" style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:var(--bg2);border:1px solid var(--bd);border-radius:10px;padding:8px 10px;margin-bottom:10px">'
      +     '<span id="cotizStockInfo" style="font-size:11px;color:var(--text2)">🏬 Sin stock de tienda cargado</span>'
      +     '<button type="button" onclick="if(window.Shalom)Shalom.modulo(\'stock\').then(function(){StockUI.abrir()})" style="font-size:11px;color:var(--blue);cursor:pointer;font-weight:600;white-space:nowrap;background:none;border:none;font-family:inherit;min-height:28px">📦 Listas de proveedores</button>'
      +   '</div>'
      +   '<div id="cotizJalarBox"></div>'
      +   '<div id="cotizStatus" style="font-size:12px;color:var(--text2);margin-bottom:6px"></div>'
      +   '<div id="cotizList" style="overflow-y:auto;flex:1;min-height:40px"></div>'
      +   '<div id="cotizBtnRow" style="display:flex;gap:8px;margin-top:10px">'
      +     '<button onclick="Cotizacion._addRow()" style="flex:1;padding:12px;background:var(--bg2);border:1.5px solid var(--bd);border-radius:12px;color:var(--text);font-weight:600;font-size:13px;cursor:pointer;font-family:inherit">➕ Fila</button>'
      +     '<button onclick="Cotizacion.guardar()" style="flex:2;padding:12px;background:var(--accion);border:none;border-radius:12px;color:var(--sobre-accion);font-weight:700;font-size:14px;cursor:pointer;font-family:inherit">💾 Guardar</button>'
      +   '</div>'
      +   '<button id="cotizSendBtn" onclick="Cotizacion._guardarYEnviar()" style="width:100%;margin-top:8px;padding:12px;background:color-mix(in srgb,var(--blue) 15%,transparent);border:1.5px solid color-mix(in srgb,var(--blue) 40%,transparent);border-radius:12px;color:var(--blue);font-weight:700;font-size:13px;cursor:pointer;font-family:inherit">🛒 Ir al Pedido del día</button>'
      + '</div>';
    ov.addEventListener('click', function(e){ if(e.target===ov) Cotizacion.cerrar(); });
    document.body.appendChild(ov);
  }

  var _rows = [];
  var _envioId=null, _envioItems=[];
  var _readonly = false;

  function _applyReadonlyUI(){
    var ro=_readonly;
    var els={cotizDesc:'block',cotizInputRow:'flex',cotizStockBar:'flex',cotizBtnRow:'flex',cotizSendBtn:'block'};
    Object.keys(els).forEach(function(id){
      var e=document.getElementById(id); if(e) e.style.display = ro ? 'none' : els[id];
    });
    if(ro){
      var pb=document.getElementById('cotizPasteBox'); if(pb) pb.style.display='none';
      var jb=document.getElementById('cotizJalarBox'); if(jb) jb.innerHTML='';
    }
  }

  var _ramaUI={i:-1,res:[],sug:[]};
  function _costoDe(r){
    if(typeof r.costo==='number') return r.costo;
    var o=r.proveedor?_nubeFind(r.proveedor,r.codigo):null;
    if(o&&typeof o.precio==='number') return o.precio;
    var b=_masBarato(r.codigo); return b?b.costo:'';
  }
  function _margenHtml(i){
    var r=_rows[i]; if(!r||!(Number(r.venta)>0)) return '';
    var cant=parseInt(r.cant,10)||1, c=_costoDe(r);
    var ramas=_rows.filter(function(x){ return x.rama && String(x.de||'').toUpperCase()===String(r.codigo||'').toUpperCase(); });
    var faltan=c===''||ramas.some(function(x){ return _costoDe(x)===''; });
    var costo=(c===''?0:c)*cant+ramas.reduce(function(a,x){ var cx=_costoDe(x); return a+(cx===''?0:cx)*(parseInt(x.cant,10)||1); },0);
    var venta=Number(r.venta)*cant, gan=Math.round((venta-costo)*100)/100;
    return '<div class="cotiz-margen'+(gan<0?' neg':'')+'">💰 Venta '+_soles(venta)+(faltan?' · costo incompleto':' · Costo '+_soles(costo)+' · Ganas '+_soles(gan)+(venta>0?' ('+Math.round(gan/venta*100)+'%)':''))+'</div>';
  }
  function _ramaPanelHtml(i){
    var h='<div class="cotiz-rama-panel"><input id="cotizRamaQ" placeholder="Buscar batería, cargador u otro código…" oninput="Cotizacion._ramaBuscar(this.value)" aria-label="Buscar producto para agregar">';
    var l=_ramaUI.res.length?_ramaUI.res:_ramaUI.sug;
    if(!_ramaUI.res.length&&_ramaUI.sug.length) h+='<div class="cotiz-rama-t">Sugeridos por la descripción:</div>';
    h+=l.map(function(o,k){ return '<button type="button" class="cotiz-rama-op" onclick="Cotizacion._ramaAgregar('+k+')"><b>'+_esc(o.codigo)+'</b> '+_esc(String(o.desc||'').slice(0,60))+(o.costo!==''&&o.costo!=null?' · '+_esc(_soles(o.costo)):'')+'</button>'; }).join('');
    return h+'<button type="button" class="cotiz-rama-x" onclick="Cotizacion._ramaAbrir(-1)">Cerrar</button></div>';
  }

  function _renderRows(){
    var el=document.getElementById('cotizList'); if(!el) return;
    var cnt=document.getElementById('cotizCount'); if(cnt) cnt.textContent=_rows.length?(_rows.length+' ítem'+(_rows.length>1?'s':'')):'';
    if(!_rows.length){ el.innerHTML='<div style="text-align:center;color:var(--text2);font-size:12px;padding:18px">'+(_readonly?'Sin ítems en el comprobante.':'Sin ítems todavía. Subí un PDF o pegá el texto.')+'</div>'; return; }
    if(_readonly){
      el.innerHTML=_rows.map(function(r){
        return '<div style="border:1px solid var(--bd);border-radius:8px;padding:8px 10px;margin-bottom:6px;display:flex;gap:8px;align-items:center">'
          + '<span style="font-family:monospace;font-size:12px;color:var(--text2);min-width:64px">'+_esc(r.codigo||'—')+'</span>'
          + '<span style="flex:1;min-width:0;font-size:12.5px">'+_esc(r.desc||'—')+'</span>'
          + '<span style="font-size:12px;color:var(--text2);white-space:nowrap">x'+_esc(r.cant||1)+'</span>'
          + '</div>';
      }).join('');
      return;
    }
    var html='';
    var hay=_haySources();
    if(hay){
      var cls=Cotizacion.clasificar(_rows);
      html+='<div style="font-size:11px;color:var(--text2);margin-bottom:8px;line-height:1.6">'
        +'🏬 en tienda: <b style="color:var(--green)">'+cls.tienda.length+'</b> · 🏭 en proveedor: <b style="color:var(--blue)">'+cls.proveedor.length+'</b> · ⚠️ faltante: <b style="color:var(--amber)">'+cls.faltante.length+'</b>'
        +'</div>';
      var sinElegir=_sinElegirConOferta();
      if(sinElegir.length) html+='<button type="button" class="cotiz-barato" onclick="Cotizacion._usarMasBarato()">⭐ Elegir el más barato en '+sinElegir.length+' ítem'+(sinElegir.length>1?'s':'')+'</button>';
    }
    html+=_rows.map(function(r,i){
      var stockLine='';
      if(!r.enTienda && !r.proveedor && hay){
        var c=_clasificarItem(r);
        if(c.tipo==='proveedor'){
          var ofs=_ofertas(r.codigo);
          stockLine='<div class="cotiz-ofertas">🏭 '+(ofs.length?ofs.map(function(o,k){
              var mejor=k===0&&typeof o.costo==='number'&&ofs.length>1;
              return '<span class="'+(mejor?'cotiz-mejor':'')+'">'+_esc(o.fuente.meta.proveedor)+(o.costo!==''?' '+_esc(_soles(o.costo)):'')+(mejor?' · más barato':'')+'</span>';
            }).join(' · '):('Disponible en: '+c.provs.map(function(pv){ return _esc(pv.name||'?'); }).join(', ')))+'</div>';
        } else if(c.tipo==='faltante'){
          stockLine='<div style="font-size:10.5px;color:var(--amber);margin-top:5px;padding-left:2px">⚠️ Nadie lo tiene: no está en tienda ni en las listas de tus proveedores</div>';
        }
      } else if(r.enTienda){
        var m=_stockFind(r.codigo);
        if(m && (m.precio||m.stock)) stockLine='<div style="font-size:10.5px;color:var(--green);margin-top:5px;padding-left:2px">🏬'+(m.precio?(' '+_esc(m.precio)):'')+(m.stock?(' · stock '+_esc(m.stock)):'')+'</div>';
      }
      var provsOrd=_provsOrdenados(r.codigo);
      var destino='<option value=""'+(!r.enTienda&&!r.proveedor?' selected':'')+'>— Elegir —</option>'
        + '<option value="tienda"'+(r.enTienda?' selected':'')+'>🏬 Tienda</option>'
        + provsOrd.map(function(pv){
            var m2=Stock.find(pv.id, r.codigo);
            var precio=(m2&&m2.precio!==''&&m2.precio!=null&&!isNaN(Number(m2.precio)))?' '+_soles(m2.precio):'';
            var mb=_masBarato(r.codigo);
            return '<option value="'+_esc(pv.id)+'"'+(r.proveedor===pv.id?' selected':'')+'>'+(mb&&mb.fuente.meta.proveedorId===pv.id?'⭐ ':'🏭 ')+_esc(pv.name||'?')+precio+(m2?' ✓':'')+'</option>';
          }).join('');
      var esRama=!!r.rama;
      var ramaBtn=esRama?'':'<button type="button" class="cotiz-rama-btn" onclick="Cotizacion._ramaAbrir('+i+')" aria-label="Agregar batería, cargador u otro a este producto" title="Agregar batería, cargador u otro a este producto">➕</button>';
      return '<div class="'+(esRama?'cotiz-rama ':'')+'cotiz-fila" style="border:1px solid var(--bd);border-radius:8px;padding:6px;margin-bottom:6px;background:'+(r.enTienda?'color-mix(in srgb,var(--green) 8%,transparent)':(r.proveedor?'color-mix(in srgb,var(--blue) 8%,transparent)':'transparent'))+'">'
        + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">'
        +   '<select onchange="Cotizacion._elegirDestino('+i+',this.value)" title="¿A dónde va este ítem?" style="width:96px;background:var(--bg2);border:1px solid var(--bd);border-radius:8px;color:var(--text);padding:8px 4px;font-size:11px;flex-shrink:0;box-sizing:border-box">'+destino+'</select>'
        +   '<input value="'+_esc(r.codigo)+'" oninput="Cotizacion._edit('+i+',\'codigo\',this.value)" placeholder="Código" style="width:74px;background:var(--bg2);border:1px solid var(--bd);border-radius:8px;color:var(--text);padding:8px;font-size:12px;font-family:monospace;box-sizing:border-box">'
        +   '<input value="'+_esc(r.desc)+'" oninput="Cotizacion._edit('+i+',\'desc\',this.value)" placeholder="Descripción" style="flex:1;min-width:80px;background:var(--bg2);border:1px solid var(--bd);border-radius:8px;color:var(--text);padding:8px;font-size:12px;box-sizing:border-box">'
        +   '<input value="'+_esc(r.cant)+'" oninput="Cotizacion._edit('+i+',\'cant\',this.value)" inputmode="numeric" style="width:40px;background:var(--bg2);border:1px solid var(--bd);border-radius:8px;color:var(--text);padding:8px;font-size:12px;text-align:center;box-sizing:border-box">'
        +   ramaBtn
        +   '<button onclick="Cotizacion._del('+i+')" aria-label="Quitar" title="Quitar" style="background:none;border:none;color:var(--red);font-size:18px;cursor:pointer;padding:0 2px;flex-shrink:0">✕</button>'
        + '</div>'
        + (esRama?'<div class="cotiz-rama-de">va con '+_esc(r.de||'el producto de arriba')+'</div>':'')
        + stockLine
        + (esRama?'':_margenHtml(i))
        + (_ramaUI.i===i?_ramaPanelHtml(i):'')
        + '</div>';
    }).join('');
    el.innerHTML=html;
  }

  function _setStatus(msg,color){
    var el=document.getElementById('cotizStatus'); if(!el) return;
    el.textContent=msg||''; el.style.color=color||'var(--text2)';
  }

  function _persist(){
    var s=_find(_curId); if(!s) return null;
    var items=_rows
      .map(function(r){ var o={ codigo:(r.codigo||'').trim().toUpperCase(), desc:(r.desc||'').trim(), cant:parseInt(r.cant,10)||1, enTienda:!!r.enTienda, proveedor:(r.enTienda?null:(r.proveedor||null)), ean:r.ean||'' }; if(o.proveedor&&typeof r.costo==='number') o.costo=r.costo; if(r.compra) o.compra=r.compra; if(r.rama){ o.rama=true; o.de=String(r.de||'').toUpperCase(); } if(Number(r.venta)>0) o.venta=Number(r.venta); return o; })
      .filter(function(r){ return r.codigo || r.desc; });
    s.cotizItems=items;
    if(typeof save==='function') save(s.id);
    return s;
  }

  var FUNC_EXTRAER = 'https://us-central1-total-tools-24ce8.cloudfunctions.net/extraerComprobante';
  function _apisaleLink(s){
    var arr=(s&&s.links)||[];
    for(var i=0;i<arr.length;i++){ var u=(arr[i]&&arr[i].u)||''; if(/apisale\.institucional\.pe/i.test(u)) return u; }
    return '';
  }
  function _getToken(){
    if(typeof window._authToken !== 'function'){
      return Promise.reject(new Error('auth.js no está cargado'));
    }
    return window._authToken();
  }
  var _AUTO_STATES = ['NUEVO PEDIDO', 'EN PROCESO', 'POR ALISTAR'];
  function _puedeJalar(s){
    return !!_apisaleLink(s) &&
      !(Array.isArray(s.cotizItems) && s.cotizItems.length);
  }
  function _puedeAuto(s){
    return _puedeJalar(s) &&
      !(s.extraccion && s.extraccion.estado==='procesado');
  }
  function _renderJalarBox(s){
    var box=document.getElementById('cotizJalarBox'); if(!box) return;
    box.innerHTML = _puedeJalar(s)
      ? '<button onclick="Cotizacion._jalarAhora()" style="width:100%;margin-bottom:10px;padding:11px;background:color-mix(in srgb,var(--blue) 15%,transparent);border:1.5px solid color-mix(in srgb,var(--blue) 40%,transparent);border-radius:12px;color:var(--blue);font-weight:700;font-size:13px;cursor:pointer;font-family:inherit">📥 Jalar del comprobante</button>'
      : '';
  }
  function _maybeExtraer(s){
    if(!s || !window.fetch) return;
    if(_puedeAuto(s) && _AUTO_STATES.indexOf(s.status)>=0){ _extraer(s); return; }
    _renderJalarBox(s);
  }
  function _enEquipo(s){
    var link=_apisaleLink(s);
    if(!link||!window.AbortController) return Promise.resolve(null);
    var ctrl=new AbortController(), t=setTimeout(function(){ ctrl.abort(); },8000);
    return fetch(link,{signal:ctrl.signal,credentials:'omit'}).then(function(r){
      clearTimeout(t);
      if(!r.ok||!/pdf/i.test(r.headers.get('content-type')||'')) return null;
      return r.arrayBuffer().then(_pdfToText).then(function(txt){ var it=parseTexto(txt); return it.length?it:null; });
    }).catch(function(){ clearTimeout(t); return null; });
  }
  function _extraer(s){
    if(!s || !window.fetch) return;
    var box=document.getElementById('cotizJalarBox'); if(box) box.innerHTML='';
    _setStatus('⏳ Extrayendo del comprobante…');
    _enEquipo(s).then(function(items){
      if(_curId!==s.id) return;
      if(items){
        _rows=items; s.extraccion={estado:'procesado', enEquipo:true}; _persist(); _renderJalarBox(s); _renderRows();
        _setStatus('✓ '+items.length+' producto(s) leídos en este equipo — revisá y corregí si hace falta.','var(--green)');
        if(typeof render==='function') render();
        return;
      }
      _extraerNube(s);
    });
  }
  function _extraerNube(s){
    _getToken().then(function(tok){
      var headers = tok ? {'Authorization':'Bearer '+tok} : {};
      return fetch(FUNC_EXTRAER+'?pedidoId='+encodeURIComponent(s.id), {headers:headers});
    }).then(function(r){ return r.json(); }).then(function(data){
      if(_curId!==s.id) return;
      if(data && data.ok && Array.isArray(data.cotizItems)){
        s.cotizItems=data.cotizItems;
        s.extraccion=s.extraccion||{}; s.extraccion.estado='procesado';
        _rows=data.cotizItems.map(function(r){ return {codigo:r.codigo||'', desc:r.desc||'', cant:r.cant||1, enTienda:!!r.enTienda, proveedor:r.proveedor||null, ean:r.ean||'', costo:r.costo, compra:r.compra, rama:!!r.rama, de:r.de||'', venta:r.venta}; });
        _renderJalarBox(s); _renderRows();
        _setStatus(_rows.length?('✓ '+_rows.length+' producto(s) del comprobante — revisá y corregí si hace falta.'):'El comprobante no arrojó productos — cargá el PDF a mano.', _rows.length?'var(--green)':'var(--amber)');
        if(typeof render==='function') render();
      } else {
        _renderJalarBox(s);
        _setStatus('⚠️ '+((data&&data.motivo)||'No se pudo leer el comprobante')+' — podés subir el PDF a mano.','var(--red)');
      }
    }).catch(function(err){
      if(_curId!==s.id) return;
      _renderJalarBox(s);
      var esSesion = err && err.auth;
      _setStatus(esSesion
        ? (err.auth === 'sin_red'
            ? '📴 Sin conexión — intentá de nuevo cuando vuelva.'
            : '🔒 Tu sesión venció — ingresá de nuevo y volvé a intentar.')
        : '⚠️ Error al leer el comprobante — subí el PDF a mano.', 'var(--red)');
    });
  }

  function _ensureEnvioPanel(){
    if(document.getElementById('cotizEnvioOverlay')) return;
    var ov=document.createElement('div');
    ov.id='cotizEnvioOverlay'; ov.className='overlay';
    ov.innerHTML=''
      + '<div class="sheet" onclick="event.stopPropagation()" style="max-height:85vh;display:flex;flex-direction:column">'
      +   '<div class="sheet-handle"></div>'
      +   '<div class="sheet-title">🏭 Enviar a cotizar — <span id="cotizEnvWho"></span></div>'
      +   '<div id="cotizEnvInfo" style="font-size:11.5px;color:var(--text2);line-height:1.5;margin-bottom:10px"></div>'
      +   '<div id="cotizEnvList" style="overflow-y:auto;flex:1;min-height:40px;margin-bottom:10px"></div>'
      +   '<label style="font-size:11px;color:var(--text2);display:block;margin-bottom:4px">Enviar a proveedor:</label>'
      +   '<select id="cotizEnvSup" style="width:100%;background:var(--bg2);border:1px solid var(--bd);border-radius:10px;color:var(--text);padding:11px;font-size:14px;font-family:inherit;margin-bottom:10px;box-sizing:border-box"></select>'
      +   '<div style="display:flex;gap:8px">'
      +     '<button onclick="Cotizacion._closeEnvio()" style="flex:1;padding:12px;background:var(--bg2);border:1.5px solid var(--bd);border-radius:12px;color:var(--text);font-weight:600;font-size:13px;cursor:pointer;font-family:inherit">Ahora no</button>'
      +     '<button onclick="Cotizacion._confirmEnvio()" style="flex:2;padding:12px;background:var(--blue-fill);border:none;border-radius:12px;color:var(--sobre-accion);font-weight:700;font-size:14px;cursor:pointer;font-family:inherit">📤 Enviar a proveedor</button>'
      +   '</div>'
      + '</div>';
    ov.addEventListener('click', function(e){ if(e.target===ov) Cotizacion._closeEnvio(); });
    document.body.appendChild(ov);
  }

  function _openEnvio(s, aEnviar, sups){
    Cotizacion.cerrar();
    _envioId=s.id; _envioItems=aEnviar;
    _ensureEnvioPanel();
    var cobertura={};
    aEnviar.forEach(function(r){
      sups.forEach(function(pv){ if(Stock.find(pv.id, r.codigo)){ cobertura[pv.id]=(cobertura[pv.id]||0)+1; } });
    });
    var sugerido=null, mejor=0;
    sups.forEach(function(pv){ var c=cobertura[pv.id]||0; if(c>mejor){ mejor=c; sugerido=pv; } });

    document.getElementById('cotizEnvWho').textContent=s.name||'—';
    document.getElementById('cotizEnvInfo').innerHTML=
      '<b>'+aEnviar.length+'</b> faltante(s) a cotizar'
      + (sugerido?(' · sugerido: <b style="color:var(--blue)">'+_esc(sugerido.name)+'</b> ('+mejor+'/'+aEnviar.length+')'):'');
    document.getElementById('cotizEnvList').innerHTML=aEnviar.map(function(r){
      var enProvs=sups.filter(function(pv){ return !!Stock.find(pv.id, r.codigo); });
      var tag = enProvs.length
        ? '<span style="color:var(--blue)">🏭 '+enProvs.map(function(pv){ return _esc(pv.name||'?'); }).join(', ')+'</span>'
        : '<span style="color:var(--amber)">⚠️ ningún proveedor</span>';
      return '<div style="padding:7px 0;border-bottom:1px solid var(--bd);font-size:12.5px">'
        + '<b style="font-family:monospace">'+_esc(r.codigo)+'</b> · '+_esc(r.desc||'')+' · <b>'+_esc(r.cant)+'</b>u'
        + '<div style="font-size:10.5px;margin-top:2px">'+tag+'</div>'
        + '</div>';
    }).join('');
    var sel=document.getElementById('cotizEnvSup');
    if(!sups.length){ sel.innerHTML='<option value="">Sin proveedores — agregá uno en Proveedores</option>'; }
    else { sel.innerHTML=sups.map(function(su){ return '<option value="'+_esc(su.id)+'">'+_esc(su.name||su.id)+'</option>'; }).join(''); }
    if(sel && sugerido) sel.value=sugerido.id;
    if(typeof openOverlay==='function') openOverlay('cotizEnvioOverlay');
  }

  var Cotizacion = {
    parseTexto: parseTexto,

    abrir: function(id, ro){
      var s=_find(id); if(!s){ _toast('Pedido no encontrado'); return; }
      _curId=id;
      _readonly = !!ro;
      _ensurePanel();
      _applyReadonlyUI();
      document.getElementById('cotizWho').textContent = (s.name||'—');
      _rows = Array.isArray(s.cotizItems) ? s.cotizItems.map(function(r){ return {codigo:r.codigo||'', desc:r.desc||'', cant:r.cant||1, enTienda:!!r.enTienda, proveedor:r.proveedor||null, ean:r.ean||'', costo:r.costo, compra:r.compra, rama:!!r.rama, de:r.de||'', venta:r.venta}; }) : [];
      var pb=document.getElementById('cotizPasteBox'); if(pb) pb.style.display='none';
      var pt=document.getElementById('cotizPaste'); if(pt) pt.value='';
      _setStatus('');
      _renderStockBar();
      _renderRows();
      if(!_readonly && window.Shalom && Shalom.modulo) Shalom.modulo('stock').then(function(){ return StockMotor.asegurar(); }).then(function(){ if(_curId===id) _renderRows(); }, function(){});
      if(typeof openOverlay==='function') openOverlay('cotizOverlay');
      else document.getElementById('cotizOverlay').style.display='flex';
      var dv=document.getElementById('cotizDoc'); if(dv) dv.innerHTML='';
      if(window.ComprobanteVisor && !_apisaleLink(s)) ComprobanteVisor.mostrar(s, 'cotizDoc');
      if(_apisaleLink(s) && window.Shalom && Shalom.modulo) Shalom.modulo('comprobante-visor').then(function(){ if(_curId===id) ComprobanteVisor.mostrar(s, 'cotizDoc'); }, function(){});
      if(_readonly){
        if(_puedeJalar(s)) _extraer(s);
      } else {
        _maybeExtraer(s);
      }
    },
    ver: function(id){ return this.abrir(id, true); },

    cerrar: function(){
      var o=document.getElementById('cotizOverlay'); if(!o) return;
      if(typeof closeOverlay==='function') closeOverlay('cotizOverlay'); else o.classList.remove('open');
    },

    _togglePaste: function(){
      var b=document.getElementById('cotizPasteBox'); if(!b) return;
      b.style.display = b.style.display==='none' ? 'block' : 'none';
      if(b.style.display==='block'){ var t=document.getElementById('cotizPaste'); if(t) t.focus(); }
    },

    _parsePasted: function(){
      var t=document.getElementById('cotizPaste'); if(!t) return;
      var items=parseTexto(t.value);
      if(!items.length){ _setStatus('No se reconocieron ítems. Revisá el texto o agregá filas a mano.','var(--red)'); return; }
      _rows=items; _renderRows();
      _setStatus('✓ '+items.length+' ítem(s) extraído(s) — revisá y corregí si hace falta.','var(--green)');
    },

    _onPdf: function(input){
      var file=input && input.files && input.files[0]; if(!file) return;
      _setStatus('⏳ Leyendo PDF…');
      var reader=new FileReader();
      reader.onload=function(e){
        _pdfToText(e.target.result).then(function(text){
          var items=parseTexto(text);
          if(!items.length){
            _setStatus('No se reconocieron ítems en el PDF. Probá "Pegar texto" o agregá filas a mano.','var(--red)');
            var pb=document.getElementById('cotizPasteBox'); if(pb) pb.style.display='block';
            var pt=document.getElementById('cotizPaste'); if(pt) pt.value=text;
            return;
          }
          _rows=items; _renderRows();
          _setStatus('✓ '+items.length+' ítem(s) desde el PDF — revisá y corregí si hace falta.','var(--green)');
        }).catch(function(err){
          _setStatus('⚠️ '+(err&&err.message||'Error leyendo el PDF')+'. Usá "Pegar texto".','var(--red)');
          var pb=document.getElementById('cotizPasteBox'); if(pb) pb.style.display='block';
        });
      };
      reader.onerror=function(){ _setStatus('⚠️ No se pudo leer el archivo.','var(--red)'); };
      reader.readAsArrayBuffer(file);
      input.value='';
    },

    _edit: function(i,campo,val){ if(_rows[i]) _rows[i][campo]=val; },
    _del:  function(i){ _rows.splice(i,1); _renderRows(); },
    _addRow: function(){ _rows.push({codigo:'',desc:'',cant:1,enTienda:false}); _renderRows();
      var el=document.getElementById('cotizList'); if(el) el.scrollTop=el.scrollHeight; },

    _ramaAbrir: function(i){
      if(i<0||_ramaUI.i===i){ _ramaUI={i:-1,res:[],sug:[]}; _renderRows(); return; }
      _ramaUI={i:i,res:[],sug:[]};
      _renderRows();
      var r=_rows[i];
      var cargar=window.StockMotor?Promise.resolve():(window.Shalom&&Shalom.modulo?Shalom.modulo('stock'):Promise.reject());
      cargar.then(function(){ return StockMotor.asegurar(); }).then(function(){
        if(_ramaUI.i!==i) return;
        _ramaUI.sug=StockMotor.sugerirRamas(r.desc, r.codigo);
        _renderRows();
        var q=document.getElementById('cotizRamaQ'); if(q&&q.focus) q.focus();
      }, function(){});
    },
    _ramaBuscar: function(q){
      if(!window.StockMotor||_ramaUI.i<0) return;
      _ramaUI.res=StockMotor.agrupar(StockMotor.buscar(q)).slice(0,6).map(function(g){ var o=g.ofertas[0]||{}; return {codigo:g.codigo, desc:g.desc, costo:o.costo===undefined?'':o.costo}; });
      var el=document.querySelector('.cotiz-rama-panel');
      if(el){ var tmp=document.createElement('div'); tmp.innerHTML=_ramaPanelHtml(_ramaUI.i); var nuevo=tmp.firstChild; var inp=el.querySelector('input'); var v=inp?inp.value:''; el.parentNode.replaceChild(nuevo,el); var ni=nuevo.querySelector('input'); if(ni){ ni.value=v; ni.focus(); } }
    },
    _ramaAgregar: function(k){
      var i=_ramaUI.i, p=_rows[i]; if(!p) return false;
      var o=(_ramaUI.res.length?_ramaUI.res:_ramaUI.sug)[k]; if(!o) return false;
      var pos=i+1; while(_rows[pos]&&_rows[pos].rama&&String(_rows[pos].de||'').toUpperCase()===String(p.codigo||'').toUpperCase()) pos++;
      _rows.splice(pos,0,{codigo:String(o.codigo||'').toUpperCase(), desc:o.desc||'', cant:parseInt(p.cant,10)||1, enTienda:false, proveedor:null, rama:true, de:String(p.codigo||'').toUpperCase()});
      _ramaUI={i:-1,res:[],sug:[]};
      _persist(); _renderRows();
      _toast('➕ '+(o.codigo||'')+' agregado a '+(p.codigo||'el producto'));
      return true;
    },

    _usarMasBarato: function(){
      var n=0;
      _rows.forEach(function(r){ if(r.enTienda||r.proveedor) return; var o=_masBarato(r.codigo); if(o){ r.proveedor=o.fuente.meta.proveedorId; r.costo=o.costo; n++; } });
      if(!n) return 0;
      _persist(); _renderRows();
      if(typeof render==='function') render();
      _toast('⭐ '+n+' ítem'+(n>1?'s':'')+' con el proveedor más barato');
      return n;
    },

    _elegirDestino: function(i, val){
      if(!_rows[i]) return;
      if(val==='tienda'){ _rows[i].enTienda=true; _rows[i].proveedor=null; }
      else if(val){ _rows[i].enTienda=false; _rows[i].proveedor=val; var of=_nubeFind(val,_rows[i].codigo); _rows[i].costo=of&&of.precio!==''?of.precio:''; }
      else { _rows[i].enTienda=false; _rows[i].proveedor=null; }
      _persist(); _renderRows();
      if(typeof render==='function') render();
    },

    stock: Stock,
    TIENDA_ID: TIENDA_ID,

    ensureTienda: function(){
      if(!window.S) return null;
      if(!S.suppliers) S.suppliers=[];
      var t=S.suppliers.find(function(x){ return x.tipo==='tienda'; });
      if(!t){ t={ id:TIENDA_ID, name:'Tienda', tipo:'tienda', phone:'', items:[] }; S.suppliers.unshift(t); }
      return t;
    },

    importarAOA: function(aoa, fileName){
      var n=Stock.importAOA(_tiendaProvId(), aoa, fileName);
      if(!n) return 0;
      _renderStockBar(); _renderRows();
      return n;
    },

    itemsDeFuente: function(fuenteId){
      var f=((window.S&&S.suppliers)||[]).find(function(x){ return x.id===fuenteId; });
      var esTienda = f && f.tipo==='tienda';
      var out=[];
      ((window.S&&S.shipments)||[]).forEach(function(s){
        (s.cotizItems||[]).forEach(function(it){
          var match = esTienda ? !!it.enTienda : (it.proveedor===fuenteId);
          if(match) out.push({ codigo:it.codigo, desc:it.desc, cant:it.cant, pedidoId:s.id, cliente:s.name });
        });
      });
      return out;
    },
    asignar: function(pedidoId, codigo, dest){
      var s=((window.S&&S.shipments)||[]).find(function(x){ return x.id===pedidoId; }); if(!s) return;
      var it=(s.cotizItems||[]).find(function(x){ return x.codigo===codigo; }); if(!it) return;
      if(dest==='tienda'){ it.enTienda=true; it.proveedor=null; }
      else if(dest){ it.enTienda=false; it.proveedor=dest; }
      else { it.enTienda=false; it.proveedor=null; }
      if(typeof save==='function') save(s.id);
    },
    clasificar: function(items){
      var res={ tienda:[], proveedor:[], faltante:[] };
      (items||[]).forEach(function(r){
        var c=_clasificarItem(r);
        if(c.tipo==='tienda') res.tienda.push(r);
        else if(c.tipo==='proveedor') res.proveedor.push({item:r, provs:c.provs});
        else res.faltante.push(r);
      });
      return res;
    },
    comparar: function(items){
      var faltantes=(items||[]).filter(function(r){ return !r.enTienda; });
      var enStock=[], sinStock=[];
      faltantes.forEach(function(r){ var m=_stockFind(r.codigo); if(m) enStock.push({item:r, match:m}); else sinStock.push(r); });
      return { faltantes:faltantes.length, enStock:enStock, sinStock:sinStock };
    },
    getStock: function(){ return _tiendaStock(); },

    _jalarAhora: function(){ var s=_find(_curId); if(s) _extraer(s); },

    enviarProveedor: function(id){
      var s=_find(id); if(!s){ _toast('Pedido no encontrado'); return; }
      var items=Array.isArray(s.cotizItems)?s.cotizItems:[];
      var aEnviar=items.filter(function(r){ return _clasificarItem(r).tipo!=='tienda'; });
      if(!aEnviar.length){ _toast('Todo está en tienda — no hay faltantes'); return; }
      _openEnvio(s, aEnviar, _provs());
    },

    onEstado: function(id, st){
      if(!/PROCESO/i.test(st||'')) return;
      var s=_find(id); if(!s || !Array.isArray(s.cotizItems) || !s.cotizItems.length) return;
      var faltantes=s.cotizItems.filter(function(r){ return !r.enTienda && !r.compra; });
      if(!faltantes.length) return;
      _toast('🛒 '+faltantes.length+' producto'+(faltantes.length>1?'s':'')+' de '+(s.name||'este pedido')+' van al Pedido del día');
    },

    _closeEnvio: function(){
      if(typeof closeOverlay==='function') closeOverlay('cotizEnvioOverlay');
      else { var o=document.getElementById('cotizEnvioOverlay'); if(o) o.classList.remove('open'); }
    },

    _confirmEnvio: function(){
      var s=_find(_envioId); if(!s){ this._closeEnvio(); return; }
      var sel=document.getElementById('cotizEnvSup');
      var supId=sel?sel.value:'';
      var sup=((window.S&&S.suppliers)||[]).find(function(x){ return x.id===supId; });
      if(!sup){ _toast('Elegí un proveedor (o agregá uno en Proveedores)'); return; }
      _envioItems.forEach(function(r){
        var ci=(s.cotizItems||[]).find(function(p){ return p.codigo===r.codigo; });
        if(ci){ ci.proveedor=sup.id; ci.enTienda=false; }
      });
      if(typeof save==='function') save(s.id);
      if(typeof render==='function') render();
      this._closeEnvio();
      _toast('📤 '+_envioItems.length+' ítem(s) asignados a '+(sup.name||'proveedor')+'. Míralo en su ficha.');
    },

    guardar: function(){
      var s=_persist(); if(!s){ _toast('Pedido no encontrado'); return; }
      if(typeof render==='function') render();
      this.cerrar();
      var n=(s.cotizItems||[]).length;
      _toast('💾 Cotización guardada ('+n+' ítem'+(n!==1?'s':'')+')');
      if(window.Avisos) Avisos.anotar({k:'cotiz',i:'🧾',t:'Cotización de '+(s.name||'Pedido')+' ('+n+' ítems)',id:s.id},{reemplazaToast:true});
    },

    _guardarYEnviar: function(){
      var s=_persist(); if(!s){ _toast('Pedido no encontrado'); return; }
      if(typeof render==='function') render();
      this.cerrar();
      if(window.Shalom&&Shalom.modulo) Shalom.modulo('compras').then(function(){ Compras.abrir('hoy'); }, function(){ _toast('⚠️ Revisa tu conexión'); });
    },

    count: function(id){ var s=_find(id); return (s&&Array.isArray(s.cotizItems))?s.cotizItems.length:0; }
  };

  window.Cotizacion = Cotizacion;

  var AYUDA_COTIZ = {
    titulo: 'Cotización',
    icono: '🧾',
    actualizado: '2026-12-17',
    pasos: [
      'En cualquier pedido, tocá el icono <b>🧾</b> (al lado del 💬) para abrir la cotización.',
      'Si el pedido tiene el link del comprobante, la boleta se ve <b>arriba, dentro del panel</b>. Con <b>Ocultar</b> la plegás (se recuerda) y con <b>🔗</b> la abrís aparte.',
      'Si el pedido trae el <b>comprobante de venta</b> (link de la boleta), los productos se <b>jalan solos</b> al abrir el 🧾 en los estados de preparación (NUEVO PEDIDO, EN PROCESO, POR ALISTAR). Si no se jalan, tocá <b>📥 Jalar del comprobante</b>. Funciona con boletas <b>ticket</b> y <b>A4</b>.',
      'También podés subir el <b>PDF</b> de la boleta o <b>pegar el texto</b>: se extraen <b>código, descripción y cantidad</b> automáticamente. Todo es editable — corregí, agregá (➕ Fila) o borrá (✕) lo que haga falta.',
      'Cada fila tiene un <b>selector</b> a la izquierda: elegí a dónde va ese ítem — <b>🏬 Tienda</b> (ya lo tenés) o el <b>🏭 proveedor</b> que corresponda (el que ya tiene ese código en su Excel aparece primero, con ✓). Queda asignado al toque, sin pasos extra.',
      'Subí tu <b>Stock de tienda</b> (Excel) desde acá y el <b>Excel de cada proveedor</b> en la sección Proveedores. El sistema detecta las columnas solo.',
      'Lo que no asignes se clasifica automáticamente: <b>🏭 disponible en</b> (te dice en qué proveedor está) o <b>⚠️ faltante</b> (no está en ningún lado). Arriba ves el resumen.',
      'Si tenés varios ítems para el mismo proveedor, tocá <b>📤 Enviar faltantes a proveedor</b> (o pasá el pedido a <b>EN PROCESO</b>): te <b>sugiere</b> el proveedor que tiene más ítems y los asigna todos de una — mismo resultado que elegirlos uno por uno.',
      'Desde <b>Proveedores</b> le enviás la lista por WhatsApp para que te cotice.'
    ],
    faq: [
      {q:'¿Guarda el PDF o la imagen?', a:'No. Solo se guarda el texto extraído (código, descripción, cantidad). Es liviano y no ocupa espacio ni consume datos.'},
      {q:'Intenté jalar del comprobante y no trajo nada, ¿ahora qué?', a:'Volvé a abrir el 🧾: el botón 📥 Jalar del comprobante reaparece para reintentar. Si aun así no trae productos, subí el PDF a mano o pegá el texto.'},
      {q:'¿Reconoce boletas A4 con varios productos?', a:'Sí. Detecta ticket y A4, incluso ítems sin código de barras y descripciones que ocupan varias líneas.'},
      {q:'¿De dónde sale el “stock de tienda”?', a:'De un Excel que vos subís (tu inventario). Se guarda en este dispositivo y sirve para todos los pedidos, hasta que subas otro.'},
      {q:'¿Qué significa “en tienda” (🏬)?', a:'Que ese producto ya lo tenés. Se excluye de los faltantes y no se manda a cotizar.'},
      {q:'¿Y si un código no aparece en el Excel?', a:'Se marca ⚠️ “sin stock”. Podés conseguirlo por otro lado, o revisar que el código coincida con el del Excel.'},
      {q:'¿Puedo subir una foto/imagen de la boleta?', a:'Por ahora solo PDF o texto pegado. El reconocimiento de imágenes (OCR) llega más adelante.'}
    ],
    tips: [
      'La lista siempre es editable: si el PDF trae un código o cantidad mal, corregilo a mano.',
      'El Excel puede tener casi cualquier formato: el sistema detecta solo la columna de código y las de precio/stock.',
      'Enviar dos veces no duplica: si un ítem ya está en el proveedor, no se agrega de nuevo.'
    ]
  };
  if(window.Ayuda && window.Ayuda.register) window.Ayuda.register('cotizacion', AYUDA_COTIZ);

  var AYUDA_PROVEEDORES = {
    titulo: 'Proveedores y stock',
    icono: '🏭',
    actualizado: '2026-07-14',
    pasos: [
      'La sección Proveedores es tu registro de <b>fuentes de stock</b>: tu <b>🏬 Tienda</b> (fija) y tus <b>proveedores</b>.',
      'Al <b>añadir</b>, elegís el tipo: <b>🏭 Proveedor</b> (secundario) o <b>🏬 Mi tienda</b> (tu stock propio). Solo puede haber una tienda.',
      'Entrá a cualquier fuente para: subir su <b>PDF/imagen</b> de cotización, subir su <b>Excel de stock</b>, y ver/gestionar su lista de pendientes.',
      'El <b>Excel de stock</b> se lee solo (detecta las columnas de código, descripción, precio y stock). El de la <b>Tienda</b> es el mismo que subís en el 🧾 del pedido (“Stock de tienda”).',
      'Podés <b>eliminar</b> un proveedor (la Tienda no se borra). Al borrarlo se elimina también su Excel de stock.',
      'Cada ficha muestra <b>“De cotizaciones”</b>: los ítems de pedidos asignados a esa fuente (los que marcaste 🏬 en tienda, o los que enviaste 📤 a ese proveedor). Es una vista <b>en vivo</b> — no se copia, se calcula, así nunca se desincroniza.',
      'En una cotización, los <b>faltantes</b> (lo que no tenés en tienda) se envían al proveedor que elijas para que cotice; aparecen al instante en su ficha.'
    ],
    faq: [
      {q:'¿Dónde subo mi stock de tienda?', a:'En el 🧾 de cualquier pedido, botón “Stock de tienda”, o en la fuente 🏬 Tienda dentro de Proveedores. Es el mismo stock.'},
      {q:'¿El Excel y las imágenes se sincronizan entre celulares?', a:'No por ahora: se guardan en este dispositivo (localStorage). La sincronización entre equipos llega más adelante.'},
      {q:'¿Puedo cambiar cuál es mi tienda?', a:'Sí: al añadir una fuente como “Mi tienda”, la anterior pasa a proveedor. Siempre hay una sola tienda.'},
      {q:'¿Qué formato tiene que tener el Excel?', a:'Casi cualquiera: el sistema detecta solo la columna de código y las de precio/stock, con encabezados en cualquier fila.'}
    ],
    tips: [
      'Un Excel por fuente: la tienda tiene el suyo y cada proveedor el suyo.',
      'El sistema escala: buscar un código es instantáneo aunque el Excel tenga miles de productos.'
    ]
  };
  if(window.Ayuda && window.Ayuda.register) window.Ayuda.register('proveedores', AYUDA_PROVEEDORES);
})();
