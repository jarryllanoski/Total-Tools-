(function(global){
  'use strict';

  var COLORES = {verde: 'ficha-verde', amarillo: 'ficha-amarillo', azul: 'ficha-azul', rojo: 'ficha-rojo', morado: 'ficha-morado', teal: 'ficha-teal'};
  var CATS = ['Procesos', 'Casos especiales', 'Garantía', 'Plantillas'];

  var BASE = [
    {id: 'caso-no-llego', tipo: 'guia', cat: 'Casos especiales', t: 'Cliente dice que no llegó su producto', k: 'no llego falta faltante reclamo producto no vino incompleto',
      texto: '# PROCEDIMIENTO\n## Cuando un cliente reporta que no llegó su producto\n> Pasos a seguir\n1. Solicitar VIDEO al cliente | Video del paquete recibido mostrando el contenido completo.\n2. Verificar pedido | Consultar con el encargado de alistado y revisar el ticket con el que se preparó el pedido (📋 Historial del pedido).\n3. Registrar reclamo | Etiquetar el caso como «RECLAMOS Y DEVOLUCIONES».\n@plantilla:pl-pedir-video\n> Si confirmamos que el producto no se envió\n[verde] Opción 1: Enviar el producto | Sin costo de envío; Se reembolsa el flete al recibir\n[amarillo] Opción 2: Reembolso del faltante | Generar nota de crédito; Reembolsar monto\n[azul] Opción 3: Pendiente para próximo pedido | Registrar producto pendiente; Enviar en futura compra\n> Registrar la opción elegida\n- Proforma y nuevo pedido | Crear proforma del producto faltante y etiquetar como NUEVO PEDIDO.\n- Reembolso | Emitir nota de crédito y enviar a la encargada de pagos.\n- Pendiente próximo pedido | Registrar PENDIENTE DE ENVÍO y anotar el ítem faltante.'},
    {id: 'caso-danado', tipo: 'guia', cat: 'Casos especiales', t: 'Producto llegó dañado o roto', k: 'danado roto malogrado golpeado defectuoso no funciona',
      texto: '# PROCEDIMIENTO\n## Cuando el producto llega dañado\n> Pasos a seguir\n1. Pedir fotos y video | Del paquete por fuera, del producto y del daño, antes de usarlo.\n2. Revisar el envío | Ver en el Historial del pedido quién alistó y el estado de Shalom (si hubo golpe en el traslado).\n3. Registrar el caso | Abrir garantía o reclamo desde la tarjeta del pedido.\n@plantilla:pl-danado\n> Qué ofrecer\n[verde] Cambio | El cliente devuelve el producto; Enviamos uno nuevo\n[amarillo] Reembolso | Nota de crédito; Devolver el monto\n[azul] Garantía de marca | Si es falla de fábrica; Seguir la guía de garantía\n! Si fue golpe de Shalom, guarda las fotos: sirven para reclamar a la agencia.'},
    {id: 'caso-no-recoge', tipo: 'guia', cat: 'Casos especiales', t: 'Cliente no recoge en la agencia Shalom', k: 'no recoge agencia shalom destino llego a destino recojo clave',
      texto: '# PROCEDIMIENTO\n## El pedido llegó a la agencia y el cliente no recoge\n> Pasos a seguir\n1. Revisar el estado | En la tarjeta: «LLEGÓ A DESTINO» y la agencia de destino.\n2. Recordar al cliente | Enviar la plantilla con agencia, orden, código y clave (solo si pagó).\n3. Seguir cada 2 días | Shalom cobra almacenaje después de unos días: avisar al cliente.\n@plantilla:pl-recordar-recojo\n! La clave de recojo solo se envía por WhatsApp y solo si el pedido está pagado.'},
    {id: 'caso-vencio-24h', tipo: 'guia', cat: 'Casos especiales', t: 'Venció el plazo de 24 h de Shalom', k: 'vencio plazo 24 horas registrado shalom no lo deje agencia ticket',
      texto: '# PROCEDIMIENTO\n## Registrado en Shalom pero no se dejó en 24 h\n> Qué pasa\n1. El registro vence | Shalom anula el registro si el paquete no llega a la agencia en 24 h.\n2. No hay ticket | El botón Ticket no aparece hasta que Shalom recibe el paquete.\n> Qué hacer\n1. Volver a registrar | Desde 🚌 Shalom en la tarjeta, registrar de nuevo.\n2. Llevar el paquete | Dejarlo en la agencia el mismo día.\n3. Jalar el ticket | Cuando el estado sea «En origen» o «En tránsito».'},
    {id: 'caso-pago-pendiente', tipo: 'guia', cat: 'Casos especiales', t: 'Pedido con pago pendiente', k: 'pago pendiente deuda saldo cobrar debe falta pagar',
      texto: '# PROCEDIMIENTO\n## El cliente aún no termina de pagar\n> Pasos a seguir\n1. Ver el saldo | En la tarjeta, el monto en rojo indica lo que falta.\n2. Enviar recordatorio | Con la plantilla de pago pendiente.\n3. No enviar la clave | La clave de recojo de Shalom se envía recién al confirmar el pago.\n@plantilla:pl-pago-pendiente'},
    {id: 'caso-cambio', tipo: 'guia', cat: 'Casos especiales', t: 'Cambio o devolución', k: 'cambio devolucion devolver otro producto talla modelo equivocado',
      texto: '# PROCEDIMIENTO\n## El cliente quiere cambiar o devolver\n> Pasos a seguir\n1. Revisar la política | Ver «Política de cambio y devolución» en Recursos → Manuales.\n2. Confirmar el estado | El producto debe estar sin uso y en su caja.\n3. Acordar el envío | Quién paga el flete según la política.\n4. Registrar | Abrir reclamo en la tarjeta y anotar lo acordado.\n@plantilla:pl-cambio'},
    {id: 'pr-pedido', tipo: 'guia', cat: 'Procesos', t: 'Ciclo de un pedido, de NUEVO a FINALIZADO', k: 'estados etiquetas flujo pedido nuevo proceso alistar enviado finalizado',
      texto: '# PROCESO\n## Ciclo de un pedido\n> Etapas\n1. NUEVO PEDIDO | Llega del formulario o se crea con ➕.\n2. EN PROCESO | Se cotiza: productos, comprobante y proveedor.\n3. POR ALISTAR | Todo tiene stock (en tienda, comprado o confirmado).\n4. ALISTADO | Se preparó con 📋 Alistar (escaneando o marcando).\n5. ENVIADO | Se registró en el courier y salió.\n6. LLEGÓ A DESTINO | Esperando recojo o entrega.\n7. FINALIZADO | Entregado y pagado.\n! En cada etapa, el botón «💬 WhatsApp» manda el mensaje que corresponde.'},
    {id: 'pr-shalom', tipo: 'guia', cat: 'Procesos', t: 'Enviar por Shalom: registro, ticket y clave', k: 'shalom registrar guia ticket clave rotulo agencia orden codigo',
      texto: '# PROCESO\n## Envío por Shalom\n> Pasos\n1. Registrar | Botón 🚌 en la tarjeta: datos del cliente, agencia y declaración.\n2. Dejar en la agencia | Antes de 24 h, o el registro vence.\n3. Ticket | Cuando Shalom lo recibe, el ticket se guarda solo; también con el botón 🧾 Ticket.\n4. Avisar al cliente | «💬 WhatsApp» con orden, código y link de seguimiento.\n5. Clave de recojo | Solo por WhatsApp y solo si pagó.'},
    {id: 'pr-cotizacion', tipo: 'guia', cat: 'Procesos', t: 'Cotización, comprobante y ramas', k: 'cotizacion comprobante boleta factura proforma ramas bateria cargador margen',
      texto: '# PROCESO\n## Cotizar un pedido\n> Pasos\n1. Abrir 🧾 Cotización | En la tarjeta del pedido.\n2. Jalar el comprobante | Desde el link de la boleta o proforma, o subiendo el PDF.\n3. Agregar ramas | ➕ en cada producto para batería, cargador u otro código.\n4. Revisar el margen | Venta, costo y ganancia del producto con sus ramas.'},
    {id: 'pr-compras', tipo: 'guia', cat: 'Procesos', t: 'Pedir a proveedores y comparar', k: 'proveedor compra pedido del dia comparar cotizar orden de compra',
      texto: '# PROCESO\n## Compras a proveedores\n> Pasos\n1. Pedir cotización | En EN PROCESO → 🏭 Proveedores → 📥 Respuesta → 💬 Pedir cotización.\n2. Cargar respuestas | PDF, foto, link o texto pegado.\n3. Comparar | 🏷 Comparar marca el más barato con stock.\n4. Pedido del día | 🛒 arma una orden por proveedor y la envía por WhatsApp.\n5. Decidir | Los pedidos con todo confirmado pasan a POR ALISTAR.'},
    {id: 'pr-alistar', tipo: 'guia', cat: 'Procesos', t: 'Alistar pedidos con el celular', k: 'alistar alistado preparar empacar escanear pedido',
      texto: '# PROCESO\n## Alistar\n> Pasos\n1. Abrir 📋 Alistar | En la barra de Envíos.\n2. Marcar cada producto | Con un toque, escaneando o leyendo la etiqueta.\n3. Falta o dañado | ⚠️ lo devuelve al Pedido del día.\n4. Pasar a ALISTADO | Cuando todo está completo (con Deshacer).'},
    {id: 'pr-inventario', tipo: 'guia', cat: 'Procesos', t: 'Contar el inventario', k: 'inventario contar conteo stock codigo de barras ubicacion',
      texto: '# PROCESO\n## Inventario\n> Pasos\n1. Abrir 📋 Inventario | Al lado de Recursos.\n2. Poner la ubicación | Ejemplo: Estante A3.\n3. Identificar | 📷 Escanear, 🔤 Leer etiqueta o escribir el código.\n4. Guardar la cantidad | Si ya lo contaron, elegir Sumar o Reemplazar.\n5. Vincular el código de barras | Una vez por producto: la próxima vez solo se escanea.'},
    {id: 'pr-garantia', tipo: 'guia', cat: 'Garantía', t: 'Atender una garantía', k: 'garantia falla fabrica servicio tecnico reparacion',
      texto: '# PROCESO\n## Garantía\n> Pasos a seguir\n1. Recibir el caso | El cliente la pide desde su seguimiento o por WhatsApp.\n2. Revisar condiciones | Ver «Condiciones de garantía» y «Requisito de garantía» en Recursos.\n3. Pedir evidencias | Comprobante, fotos y video de la falla.\n4. Derivar | A la red de servicio técnico si corresponde.\n5. Avisar al cliente | Con la plantilla de garantía recibida.\n@plantilla:pl-garantia\n! Todo queda en la bandeja 🛡️ de garantías con su historial.'},
    {id: 'pl-pedir-video', tipo: 'plantilla', cat: 'Plantillas', t: 'Pedir video del paquete', k: 'video no llego falta reclamo',
      texto: 'Hola {nombre}, lamentamos el inconveniente. Para ayudarte rápido, ¿nos envías un video del paquete recibido mostrando todo su contenido? Con eso revisamos tu pedido de inmediato. 🙏'},
    {id: 'pl-danado', tipo: 'plantilla', cat: 'Plantillas', t: 'Producto dañado', k: 'danado roto fotos',
      texto: 'Hola {nombre}, sentimos mucho que tu producto haya llegado así. ¿Nos envías fotos del paquete por fuera, del producto y del daño, y un video corto? Con eso coordinamos el cambio lo antes posible.'},
    {id: 'pl-recordar-recojo', tipo: 'plantilla', cat: 'Plantillas', t: 'Recordar recojo en Shalom', k: 'recojo agencia shalom clave',
      texto: 'Hola {nombre}, tu pedido ya está en {agencia}. Orden: {orden} · Código: {codigo}. Clave de recojo: {clave}. Recógelo pronto para evitar cobros de almacenaje. Sigue tu envío aquí: {link}'},
    {id: 'pl-pago-pendiente', tipo: 'plantilla', cat: 'Plantillas', t: 'Pago pendiente', k: 'pago deuda saldo',
      texto: 'Hola {nombre}, te recordamos que tu pedido tiene un saldo pendiente de {saldo}. Apenas confirmes el pago te enviamos la clave de recojo. ¡Gracias!'},
    {id: 'pl-demora', tipo: 'plantilla', cat: 'Plantillas', t: 'Demora en el envío', k: 'demora retraso tarde',
      texto: 'Hola {nombre}, tu pedido está tardando un poco más de lo previsto. Ya lo estamos siguiendo de cerca y te avisamos apenas avance. Puedes verlo aquí: {link}. Gracias por tu paciencia.'},
    {id: 'pl-sin-stock', tipo: 'plantilla', cat: 'Plantillas', t: 'No hay stock', k: 'sin stock agotado no hay',
      texto: 'Hola {nombre}, lamentablemente uno de los productos de tu pedido no tiene stock con nuestros proveedores. ¿Te ofrecemos un producto similar o prefieres que lo quitemos y te devolvamos ese monto?'},
    {id: 'pl-reembolso', tipo: 'plantilla', cat: 'Plantillas', t: 'Reembolso o nota de crédito', k: 'reembolso devolucion dinero nota de credito',
      texto: 'Hola {nombre}, ya generamos la nota de crédito por el producto faltante. La encargada de pagos te contactará para el reembolso. Gracias por tu comprensión.'},
    {id: 'pl-pendiente-proximo', tipo: 'plantilla', cat: 'Plantillas', t: 'Pendiente para tu próximo pedido', k: 'pendiente proximo pedido faltante',
      texto: 'Hola {nombre}, registramos el producto faltante como pendiente: te lo enviamos junto con tu próxima compra, sin costo adicional de envío.'},
    {id: 'pl-garantia', tipo: 'plantilla', cat: 'Plantillas', t: 'Garantía recibida', k: 'garantia recibida',
      texto: 'Hola {nombre}, recibimos tu solicitud de garantía. La estamos revisando con el área técnica y te avisamos el siguiente paso. Puedes ver el estado aquí: {link}'},
    {id: 'pl-cambio', tipo: 'plantilla', cat: 'Plantillas', t: 'Cambio o devolución', k: 'cambio devolucion',
      texto: 'Hola {nombre}, con gusto vemos tu cambio. El producto debe estar sin uso y en su caja original. Te enviamos los pasos para el envío y, apenas lo recibamos, despachamos el nuevo.'}
  ];

  var SINONIMOS = [
    ['llego', 'llega', 'recibio', 'recibido', 'entrega', 'entregado', 'vino'],
    ['falta', 'faltante', 'perdido', 'extraviado', 'incompleto'],
    ['danado', 'roto', 'malogrado', 'golpeado', 'defectuoso', 'falla'],
    ['garantia', 'reparacion', 'tecnico'],
    ['reclamo', 'queja', 'devolucion', 'cambio', 'reembolso'],
    ['ticket', 'guia', 'boleta', 'comprobante', 'factura', 'proforma'],
    ['shalom', 'agencia', 'courier', 'envio', 'enviar'],
    ['whatsapp', 'mensaje', 'wsp', 'wasap', 'watsap', 'wtsp'],
    ['inventario', 'conteo', 'contar', 'stock', 'almacen'],
    ['barras', 'escanear', 'escaner', 'ean', 'camara'],
    ['clave', 'pin', 'recojo', 'recoger'],
    ['pago', 'pagado', 'deuda', 'saldo', 'cobrar', 'debe'],
    ['proveedor', 'compra', 'comprar', 'cotizacion', 'cotizar'],
    ['alistar', 'alistado', 'preparar', 'empacar'],
    ['apagar', 'seguridad', 'ataque', 'mantenimiento'],
    ['plantilla', 'copiar', 'texto']
  ];

  function norm(t){ return String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/<[^>]+>/g, ' ').replace(/[^a-z0-9ñ]+/g, ' ').trim(); }
  function palabras(t){ return norm(t).split(' ').filter(function(w){ return w.length >= 2 && ['el', 'la', 'los', 'las', 'de', 'del', 'un', 'una', 'que', 'y', 'o', 'en', 'se', 'su', 'mi', 'me', 'como', 'por', 'para', 'con', 'al', 'lo', 'es', 'hago'].indexOf(w) < 0; }); }
  function distancia(a, b){
    if(Math.abs(a.length - b.length) > 2) return 9;
    var d = []; for(var i = 0; i <= a.length; i++){ d[i] = [i]; }
    for(var j = 1; j <= b.length; j++) d[0][j] = j;
    for(i = 1; i <= a.length; i++) for(j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function expandir(w){
    var out = [w];
    SINONIMOS.forEach(function(g){ if(g.indexOf(w) >= 0) g.forEach(function(x){ if(out.indexOf(x) < 0) out.push(x); }); });
    return out;
  }

  function indexar(docs){
    return docs.map(function(d){
      var t = palabras(d.t), k = palabras(d.k || ''), c = palabras(d.cuerpo || d.texto || '');
      return {d: d, t: t, k: k, c: c, vocab: t.concat(k, c)};
    });
  }

  function buscar(q, ind, max){
    var qs = palabras(q);
    if(!qs.length) return [];
    var res = ind.map(function(x){
      var p = 0;
      qs.forEach(function(w){
        var vars = expandir(w), mejor = 0;
        vars.forEach(function(v, vi){
          var peso = vi === 0 ? 1 : 0.7;
          if(x.t.indexOf(v) >= 0) mejor = Math.max(mejor, 4 * peso);
          else if(x.k.indexOf(v) >= 0) mejor = Math.max(mejor, 3 * peso);
          else if(x.c.indexOf(v) >= 0) mejor = Math.max(mejor, 1 * peso);
        });
        if(!mejor && w.length >= 4){
          var tope = w.length >= 8 ? 2 : 1;
          if(x.t.some(function(v){ return distancia(v, w) <= tope; })) mejor = 3;
          else if(x.k.some(function(v){ return distancia(v, w) <= tope; })) mejor = 2;
        }
        p += mejor;
      });
      if(x.d.tipo === 'guia') p *= 1.1;
      return {d: x.d, p: p};
    }).filter(function(r){ return r.p >= 2; });
    res.sort(function(a, b){ return b.p - a.p; });
    return res.slice(0, max || 3).map(function(r){ return r.d; });
  }

  function _esc(t){ return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
  function _neg(t){ return _esc(t).replace(/«([^»]{1,60})»/g, '<b>«$1»</b>'); }

  function parsear(texto){
    var f = {titulo: '', sub: '', bloques: []};
    String(texto || '').replace(/\r/g, '').split('\n').forEach(function(l){
      var s = l.trim(), m;
      if(!s) return;
      var ult = f.bloques[f.bloques.length - 1];
      if((m = s.match(/^#\s+(.+)$/)) && !/^##/.test(s)){ f.titulo = m[1].slice(0, 80); return; }
      if((m = s.match(/^##\s+(.+)$/))){ f.sub = m[1].slice(0, 140); return; }
      if((m = s.match(/^>\s*(.+)$/))){ f.bloques.push({tipo: 'seccion', t: m[1].slice(0, 80)}); return; }
      if((m = s.match(/^(\d{1,2})[.)]\s*(.+)$/))){
        var p = m[2].split('|');
        var paso = {n: Number(m[1]), t: p[0].trim().slice(0, 80), d: (p[1] || '').trim().slice(0, 240)};
        if(ult && ult.tipo === 'pasos') ult.l.push(paso); else f.bloques.push({tipo: 'pasos', l: [paso]});
        return;
      }
      if((m = s.match(/^\[(verde|amarillo|azul|rojo|morado|teal)\]\s*(.+)$/i))){
        var q = m[2].split('|'), op = {color: COLORES[m[1].toLowerCase()], t: q[0].trim().slice(0, 80), l: (q[1] || '').split(';').map(function(x){ return x.trim().slice(0, 80); }).filter(Boolean).slice(0, 6)};
        if(ult && ult.tipo === 'opciones' && ult.l.length < 4) ult.l.push(op); else f.bloques.push({tipo: 'opciones', l: [op]});
        return;
      }
      if((m = s.match(/^-\s*(.+)$/))){
        var r = m[1].split('|'), it = {t: r[0].trim().slice(0, 80), d: (r[1] || '').trim().slice(0, 200)};
        if(ult && ult.tipo === 'registro') ult.l.push(it); else f.bloques.push({tipo: 'registro', l: [it]});
        return;
      }
      if((m = s.match(/^!\s*(.+)$/))){ f.bloques.push({tipo: 'nota', t: m[1].slice(0, 240)}); return; }
      if((m = s.match(/^@plantilla:([a-z0-9-]{2,40})$/i))){ f.bloques.push({tipo: 'plantilla', id: m[1].toLowerCase()}); return; }
      f.bloques.push({tipo: 'texto', t: s.slice(0, 400)});
    });
    return f;
  }

  function fichaHtml(f, plantillas){
    var h = '<div class="gf">' + (f.titulo ? '<div class="gf-tit">' + _esc(f.titulo) + '</div>' : '') + (f.sub ? '<div class="gf-sub">' + _esc(f.sub) + '</div>' : '');
    f.bloques.forEach(function(b){
      if(b.tipo === 'seccion') h += '<div class="gf-sec"><span>' + _esc(b.t) + '</span></div>';
      else if(b.tipo === 'pasos') h += b.l.map(function(p){ return '<div class="gf-paso"><span class="gf-n">' + p.n + '</span><div><b>' + _esc(p.t) + '</b>' + (p.d ? '<p>' + _neg(p.d) + '</p>' : '') + '</div></div>'; }).join('');
      else if(b.tipo === 'opciones') h += '<div class="gf-ops" style="grid-template-columns:repeat(' + b.l.length + ',minmax(0,1fr))">' + b.l.map(function(o){
        return '<div class="gf-op" style="--c:var(--' + o.color + ')"><div class="gf-op-t">' + _esc(o.t) + '</div><ul>' + o.l.map(function(x){ return '<li>' + _esc(x) + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '</div>';
      else if(b.tipo === 'registro') h += '<div class="gf-reg">' + b.l.map(function(r, i){ return '<div class="gf-reg-i"><span class="gf-n sq">' + (i + 1) + '</span><div><b>' + _esc(r.t) + '</b>' + (r.d ? '<p>' + _neg(r.d) + '</p>' : '') + '</div></div>'; }).join('') + '</div>';
      else if(b.tipo === 'nota') h += '<div class="gf-nota">⚠️ ' + _neg(b.t) + '</div>';
      else if(b.tipo === 'plantilla'){
        var pl = (plantillas || []).find(function(x){ return x.id === b.id; });
        if(pl) h += '<div class="gf-pl"><span>💬 Plantilla: <b>' + _esc(pl.t) + '</b></span><button type="button" class="gf-b" data-copiarpl="' + _esc(pl.id) + '">📋 Copiar</button></div>';
      } else h += '<p class="gf-p">' + _neg(b.t) + '</p>';
    });
    return h + '</div>';
  }

  function textoPlano(f){
    var out = [];
    if(f.titulo) out.push('*' + f.titulo + '*');
    if(f.sub) out.push(f.sub);
    f.bloques.forEach(function(b){
      if(b.tipo === 'seccion') out.push('', '*' + b.t.toUpperCase() + '*');
      else if(b.tipo === 'pasos') b.l.forEach(function(p){ out.push(p.n + '. *' + p.t + '*' + (p.d ? ': ' + p.d : '')); });
      else if(b.tipo === 'opciones') b.l.forEach(function(o){ out.push('• *' + o.t + '*: ' + o.l.join(', ')); });
      else if(b.tipo === 'registro') b.l.forEach(function(r, i){ out.push((i + 1) + ') *' + r.t + '*' + (r.d ? ': ' + r.d : '')); });
      else if(b.tipo === 'nota') out.push('⚠️ ' + b.t);
      else if(b.tipo === 'texto') out.push(b.t);
    });
    return out.join('\n');
  }

  var VARS = ['nombre', 'telefono', 'direccion', 'courier', 'fecha', 'costo', 'estado', 'link', 'ticket', 'orden', 'codigo', 'clave', 'saldo', 'agencia', 'tienda'];
  function llenar(texto, pedido, tienda){
    var t = String(texto || '').replace(/\{tienda\}/gi, tienda || 'nuestra tienda');
    if(pedido && typeof global.fillVars === 'function') return global.fillVars(t, pedido);
    return t.replace(/\{(\w+)\}/g, function(m, k){ return VARS.indexOf(k.toLowerCase()) >= 0 ? '[' + k.toLowerCase() + ']' : m; });
  }

  function combinar(base, propios){
    var mapa = {}, orden = [];
    base.forEach(function(x){ mapa[x.id] = Object.assign({base: true}, x); orden.push(x.id); });
    (propios || []).forEach(function(x){
      if(!x || !x.id) return;
      if(x.borrado){ delete mapa[x.id]; return; }
      var prev = mapa[x.id];
      mapa[x.id] = Object.assign({}, prev || {}, x, {base: !!(prev && prev.base), editado: !!(prev && prev.base)});
      if(!prev) orden.push(x.id);
    });
    return orden.filter(function(id){ return mapa[id]; }).map(function(id){ return mapa[id]; });
  }

  function limpiarItem(x){
    if(!x || typeof x !== 'object') return null;
    var id = String(x.id || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
    if(!id) return null;
    if(x.borrado) return {id: id, borrado: true};
    return {id: id, tipo: x.tipo === 'plantilla' ? 'plantilla' : 'guia', cat: CATS.indexOf(x.cat) >= 0 ? x.cat : (x.tipo === 'plantilla' ? 'Plantillas' : 'Procesos'),
      t: String(x.t || '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 90), k: String(x.k || '').slice(0, 200), texto: String(x.texto || '').slice(0, 6000), ts: Number(x.ts) || Date.now(), u: String(x.u || '').slice(0, 40)};
  }

  var _v = {propios: [], items: combinar(BASE, []), ind: null, tab: 'Procesos', q: '', abierto: null, editando: null, cargado: false, sinResp: [], top: {}};
  function _el(id){ return global.document.getElementById(id); }
  function _toast(t){ if(typeof global.toast === 'function') global.toast(t); }
  function _quien(){ try{ return String(global.localStorage.getItem('tt_email') || '').split('@')[0].slice(0, 40); }catch(e){ return ''; } }
  function _N(){ return global._fbBase || null; }
  function _tienda(){ try{ return (global.S && global.S.config && global.S.config.name) || ''; }catch(e){ return ''; } }

  async function cargar(){
    var N = _N();
    if(N){
      try{
        var d = await N.fsGet(N.RAIZ + '/guias');
        var l = d && d.l ? JSON.parse(d.l) : [];
        _v.propios = (Array.isArray(l) ? l : []).map(limpiarItem).filter(Boolean);
      }catch(e){}
      try{
        var tb = await N.fsGet(N.RAIZ + '/toby');
        _v.top = (tb && tb.c && typeof tb.c === 'object') ? tb.c : {};
        _v.sinResp = Array.isArray(tb && tb.s) ? tb.s.slice(-60) : [];
      }catch(e){}
    }
    _v.items = combinar(BASE, _v.propios);
    _v.ind = null;
    _v.cargado = true;
  }

  async function guardarPropios(){
    var N = _N(); if(!N) throw new Error('sin conexión');
    var txt = JSON.stringify(_v.propios);
    if(txt.length > 900000) throw new Error('Demasiado contenido');
    await N.fsPatch(N.RAIZ + '/guias', {l: txt, ts: Date.now()});
    _v.items = combinar(BASE, _v.propios);
    _v.ind = null;
  }

  async function _transformar(campo, transform){
    var N = _N(); if(!N) return;
    var h = await N.autorizar(); h['Content-Type'] = 'application/json';
    var w = {transform: {document: N.docName(N.RAIZ + '/toby'), fieldTransforms: [Object.assign({fieldPath: campo}, transform)]}};
    await global.fetch(N.BASE + ':commit?key=' + N.KEY, {method: 'POST', headers: h, body: JSON.stringify({writes: [w]})});
  }
  function contarUso(id){
    if(!/^[a-z0-9-]{2,60}$/.test(id)) return;
    _v.top[id] = (_v.top[id] || 0) + 1;
    _transformar('c.`' + id + '`', {increment: {integerValue: '1'}}).catch(function(){});
  }
  function anotarSinRespuesta(q){
    var t = String(q || '').replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, 120);
    if(t.length < 4) return;
    var v = t + ' · ' + new Date().toISOString().slice(0, 10);
    if(_v.sinResp.indexOf(v) < 0) _v.sinResp.push(v);
    _transformar('s', {appendMissingElements: {values: [{stringValue: v}]}}).catch(function(){});
  }

  function documentos(){
    var out = _v.items.map(function(x){ return {id: x.id, tipo: x.tipo, t: x.t, k: x.k, texto: x.texto, cat: x.cat}; });
    var A = global.Ayuda && global.Ayuda.docs ? global.Ayuda.docs() : {};
    Object.keys(A || {}).forEach(function(k){
      var d = A[k]; if(!d || !d.titulo) return;
      out.push({id: 'ay-' + k, tipo: 'ayuda', clave: k, t: d.titulo, k: (d.toby || ''), cuerpo: [(d.pasos || []).join(' '), (d.faq || []).map(function(f){ return f.q + ' ' + f.a; }).join(' '), (d.tips || []).join(' ')].join(' '), pasos: d.pasos || []});
    });
    return out;
  }
  function indice(){ if(!_v.ind) _v.ind = indexar(documentos()); return _v.ind; }

  var ESTILOS = '.gf{background:var(--superficie);color:var(--texto);border:3px solid var(--texto);border-radius:14px;padding:14px;display:grid;gap:8px;font-size:13px}.gf-tit{font-size:24px;font-weight:900;text-align:center;letter-spacing:.5px;line-height:1.1}.gf-sub{background:var(--texto);color:var(--superficie);text-align:center;font-weight:800;font-size:15px;padding:6px 8px;border-radius:6px;text-transform:uppercase}.gf-sec{display:flex;align-items:center;gap:8px;margin-top:4px}.gf-sec:before,.gf-sec:after{content:"";flex:1;border-top:2px solid var(--texto)}.gf-sec span{font-weight:900;font-size:12px;text-transform:uppercase;letter-spacing:.5px}.gf-paso,.gf-reg-i{display:grid;grid-template-columns:30px 1fr;gap:8px;align-items:start}.gf-paso p,.gf-reg-i p{margin:2px 0 0;color:var(--text2);font-size:12px}.gf-n{display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:50%;background:var(--ficha-amarillo);color:var(--negro);font-weight:900}.gf-n.sq{border-radius:6px;background:var(--ficha-rojo);color:var(--blanco)}.gf-ops{display:grid;gap:6px}.gf-op{border:2px solid var(--c);border-radius:10px;overflow:hidden}.gf-op-t{background:color-mix(in srgb,var(--c) 30%,var(--superficie));font-weight:900;font-size:12px;text-transform:uppercase;text-align:center;padding:6px 4px}.gf-op ul{margin:6px 0;padding:0 8px 0 22px;font-size:12px}.gf-reg{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;border-top:2px dashed var(--borde-fuerte);padding-top:8px}.gf-nota{background:color-mix(in srgb,var(--ficha-amarillo) 18%,transparent);border-radius:8px;padding:8px;font-size:12px}.gf-pl{display:flex;align-items:center;justify-content:space-between;gap:8px;border:1px dashed var(--accion);border-radius:10px;padding:8px;font-size:12px}.gf-b{min-height:34px;padding:0 10px;border-radius:9px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-weight:700;cursor:pointer}.gf-p{margin:0}' +
    '.gd-hoja{position:fixed;inset:0;z-index:9990;display:none;align-items:flex-end;justify-content:center;background:color-mix(in srgb,var(--negro) 55%,transparent)}.gd-hoja.on{display:flex}.gd-cuerpo{width:min(720px,100vw);height:94vh;overflow:auto;background:var(--superficie);color:var(--texto);border-radius:16px 16px 0 0;padding:14px 16px 20px;border:1px solid var(--borde-fuerte);box-sizing:border-box}.gd-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}.gd-cab h3{margin:0;font-size:16px}.gd-x{min-width:36px;min-height:36px;border-radius:9px;border:1px solid var(--borde);background:transparent;color:var(--texto);cursor:pointer;font:inherit}.gd-tabs{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin-bottom:8px}.gd-tab{flex:0 0 auto;min-height:36px;padding:0 12px;border-radius:99px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;font-weight:700;cursor:pointer}.gd-tab[aria-pressed="true"]{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.gd-in,.gd-area,.gd-sel{width:100%;box-sizing:border-box;border-radius:10px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:14px;padding:8px 10px;margin:4px 0}.gd-area{min-height:220px;font-family:monospace;font-size:12px}.gd-it{width:100%;text-align:left;min-height:52px;background:transparent;border:none;border-bottom:1px solid var(--borde);color:var(--texto);font:inherit;padding:8px 2px;cursor:pointer;display:grid;grid-template-columns:28px 1fr auto;gap:8px;align-items:center}.gd-it small{display:block;color:var(--text2);font-size:11px}.gd-acc{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}.gd-b{flex:1;min-height:42px;padding:0 12px;border-radius:10px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:13px;font-weight:700;cursor:pointer}.gd-b.pri{background:var(--accion);color:var(--sobre-accion);border-color:transparent}.gd-nota{font-size:11px;color:var(--text2)}.gd-pl{white-space:pre-wrap;border:1px solid var(--borde-fuerte);border-radius:10px;padding:10px;font-size:13px}' +
    '.tb-panel{position:fixed;z-index:9980;width:min(380px,calc(100vw - 24px));max-height:min(70vh,560px);display:none;flex-direction:column;background:var(--superficie);color:var(--texto);border:1px solid var(--borde-fuerte);border-radius:16px;box-shadow:var(--sombra);overflow:hidden}.tb-panel.on{display:flex}.tb-cab{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid var(--borde)}.tb-cab img{width:36px;height:36px;border-radius:50%}.tb-cab b{flex:1;font-size:14px}.tb-cuerpo{overflow:auto;padding:10px 12px;display:grid;gap:8px;font-size:13px}.tb-msg{background:color-mix(in srgb,var(--accion) 12%,transparent);border-radius:12px;padding:8px 10px}.tb-yo{justify-self:end;background:var(--fondo);border:1px solid var(--borde)}.tb-sug{display:flex;flex-wrap:wrap;gap:6px}.tb-chip{min-height:32px;padding:0 10px;border-radius:99px;border:1px solid var(--borde-fuerte);background:transparent;color:var(--texto);font:inherit;font-size:12px;cursor:pointer;text-align:left}.tb-res{border:1px solid var(--borde-fuerte);border-radius:12px;padding:8px 10px;display:grid;gap:6px}.tb-res ol{margin:0;padding-left:18px}.tb-pie{display:flex;gap:6px;padding:8px 10px;border-top:1px solid var(--borde)}.tb-pie input{flex:1;min-height:40px;border-radius:10px;border:1px solid var(--borde-fuerte);background:var(--fondo);color:var(--texto);font:inherit;font-size:14px;padding:6px 10px}.tb-pie button{min-width:44px;border-radius:10px;border:none;background:var(--accion);color:var(--sobre-accion);font:inherit;font-weight:700;cursor:pointer}';

  function _estilos(){ if(!_el('gdEstilos')){ var st = global.document.createElement('style'); st.id = 'gdEstilos'; st.textContent = ESTILOS; global.document.head.appendChild(st); } }

  function plantillas(){ return _v.items.filter(function(x){ return x.tipo === 'plantilla'; }); }

  function listaHtml(){
    var q = norm(_v.q), cat = _v.tab;
    var l = _v.items.filter(function(x){ return cat === 'Todo' || x.cat === cat; });
    if(q){ var r = buscar(_v.q, indexar(l), 50); l = r.length ? r : l.filter(function(x){ return norm(x.t).indexOf(q) >= 0; }); }
    var tabs = ['Procesos', 'Casos especiales', 'Garantía', 'Plantillas', 'Todo'];
    var h = '<div class="gd-tabs" role="group" aria-label="Categorías">' + tabs.map(function(t){ return '<button type="button" class="gd-tab" data-gtab="' + _esc(t) + '" aria-pressed="' + (t === cat) + '">' + _esc(t) + '</button>'; }).join('') +
      (_v.sinResp.length ? '<button type="button" class="gd-tab" data-gtab="sin" aria-pressed="' + (cat === 'sin') + '">❓ Sin respuesta (' + _v.sinResp.length + ')</button>' : '') + '</div>';
    if(cat === 'sin') return h + '<div class="gd-nota">Preguntas que Toby no supo responder. Crea una guía o plantilla y la próxima vez responde.</div>' +
      _v.sinResp.slice().reverse().map(function(s, i){ return '<div class="gd-it" style="cursor:default"><span>❓</span><span>' + _esc(s) + '</span><button type="button" class="gd-b" data-crear="' + i + '">➕ Crear guía</button></div>'; }).join('');
    h += '<input id="gdBuscar" class="gd-in" placeholder="Buscar guía, caso o plantilla" value="' + _esc(_v.q) + '" aria-label="Buscar">';
    h += l.map(function(x){ return '<button type="button" class="gd-it" data-abrir="' + _esc(x.id) + '"><span>' + (x.tipo === 'plantilla' ? '💬' : x.cat === 'Casos especiales' ? '📌' : '📕') + '</span><span><b>' + _esc(x.t) + '</b><small>' + _esc(x.cat) + (x.editado ? ' · editada' : x.base ? '' : ' · tuya') + '</small></span><span>›</span></button>'; }).join('') || '<div class="gd-nota">Nada con esa búsqueda.</div>';
    return h + '<div class="gd-acc"><button type="button" class="gd-b pri" data-nueva="guia">➕ Nueva guía</button><button type="button" class="gd-b" data-nueva="plantilla">➕ Nueva plantilla</button></div>';
  }

  function _pedidosRecientes(){
    var l = ((global.S && global.S.shipments) || []).slice().sort(function(a, b){ return String(b.date || '').localeCompare(String(a.date || '')); }).slice(0, 40);
    return l;
  }

  function verHtml(x){
    var h = '<div class="gd-acc"><button type="button" class="gd-b" data-volver>‹ Volver</button><button type="button" class="gd-b" data-editar="' + _esc(x.id) + '">✏️ Editar</button></div>';
    if(x.tipo === 'plantilla'){
      var peds = _pedidosRecientes();
      h += '<h4 style="margin:6px 0">💬 ' + _esc(x.t) + '</h4><div class="gd-pl" id="gdPlTexto">' + _esc(llenar(x.texto, null, _tienda())) + '</div>' +
        '<label class="gd-nota">Llenar con los datos de un pedido (opcional)<select id="gdPedido" class="gd-sel"><option value="">— Sin pedido: copiar con [espacios] —</option>' +
        peds.map(function(s){ return '<option value="' + _esc(s.id) + '">' + _esc((s.name || 'Pedido') + ' · ' + (s.status || '')) + '</option>'; }).join('') + '</select></label>' +
        '<div class="gd-acc"><button type="button" class="gd-b pri" data-copiarpl="' + _esc(x.id) + '">📋 Copiar mensaje</button></div>';
      return h;
    }
    var f = parsear(x.texto);
    return h + '<div id="gdFicha">' + fichaHtml(f, plantillas()) + '</div><div class="gd-acc"><button type="button" class="gd-b pri" data-png="' + _esc(x.id) + '">🖼️ Descargar como imagen</button><button type="button" class="gd-b" data-copiartexto="' + _esc(x.id) + '">📋 Copiar como texto</button></div>';
  }

  function editarHtml(x){
    var guia = x.tipo !== 'plantilla';
    return '<div class="gd-acc"><button type="button" class="gd-b" data-volver>‹ Volver</button></div>' +
      '<label class="gd-nota">Título<input id="gdT" class="gd-in" value="' + _esc(x.t) + '" maxlength="90"></label>' +
      '<label class="gd-nota">Categoría<select id="gdC" class="gd-sel">' + CATS.map(function(c){ return '<option' + (c === x.cat ? ' selected' : '') + '>' + c + '</option>'; }).join('') + '</select></label>' +
      '<label class="gd-nota">Palabras para encontrarla (Toby las usa)<input id="gdK" class="gd-in" value="' + _esc(x.k || '') + '" maxlength="200"></label>' +
      '<label class="gd-nota">' + (guia ? 'Contenido' : 'Mensaje') + '<textarea id="gdTexto" class="gd-area">' + _esc(x.texto) + '</textarea></label>' +
      (guia ? '<div class="gd-nota">Formato: <b># Título</b> · <b>## Subtítulo</b> · <b>&gt; Sección</b> · <b>1. Paso | detalle</b> · <b>[verde] Opción | punto; punto</b> (verde, amarillo, azul, rojo) · <b>- Registro | detalle</b> · <b>! Aviso</b> · <b>@plantilla:id</b></div><div id="gdPrevia"></div>' :
        '<div class="gd-nota">Usa {nombre}, {link}, {orden}, {codigo}, {clave}, {saldo}, {agencia}, {costo}, {fecha}, {tienda}: se llenan solos con el pedido.</div>') +
      '<div class="gd-acc"><button type="button" class="gd-b pri" data-guardar="' + _esc(x.id) + '">💾 Guardar</button>' + (x.base ? (x.editado ? '<button type="button" class="gd-b" data-restaurar="' + _esc(x.id) + '">Restaurar original</button>' : '') : '<button type="button" class="gd-b" data-borrar="' + _esc(x.id) + '">🗑️ Borrar</button>') + '</div>';
  }

  function pintar(){
    var c = _el('gdCont'); if(!c) return;
    var x = _v.editando || (_v.abierto && _v.items.find(function(i){ return i.id === _v.abierto; }));
    c.innerHTML = !_v.cargado ? '<div class="gd-nota">⏳ Cargando…</div>' : _v.editando ? editarHtml(_v.editando) : x ? verHtml(x) : listaHtml();
    var ta = _el('gdTexto'), pv = _el('gdPrevia');
    if(ta && pv){ var up = function(){ pv.innerHTML = fichaHtml(parsear(ta.value), plantillas()); }; ta.oninput = up; up(); }
  }

  async function copiar(texto){
    try{ await global.navigator.clipboard.writeText(texto); _toast('📋 Copiado'); return true; }
    catch(e){ try{ var t = global.document.createElement('textarea'); t.value = texto; global.document.body.appendChild(t); t.select(); global.document.execCommand('copy'); t.remove(); _toast('📋 Copiado'); return true; }catch(e2){ _toast('⚠️ No se pudo copiar'); return false; } }
  }

  function copiarPlantilla(id, pedidoId){
    var pl = _v.items.find(function(x){ return x.id === id; }); if(!pl) return Promise.resolve(false);
    var s = pedidoId ? ((global.S && global.S.shipments) || []).find(function(x){ return x.id === pedidoId; }) : null;
    contarUso(id);
    return copiar(llenar(pl.texto, s, _tienda()));
  }

  function _resolverColores(html){
    var cs = global.getComputedStyle(global.document.documentElement);
    return html.replace(/var\(--([a-z0-9-]+)\)/g, function(m, k){ var v = cs.getPropertyValue('--' + k).trim(); return v || m; });
  }

  async function descargarPng(id){
    var x = _v.items.find(function(i){ return i.id === id; }); if(!x) return;
    var ancho = 720;
    var caja = global.document.createElement('div');
    caja.style.cssText = 'position:fixed;left:-9999px;top:0;width:' + ancho + 'px';
    caja.innerHTML = '<style>' + ESTILOS + '</style>' + fichaHtml(parsear(x.texto), []);
    global.document.body.appendChild(caja);
    var alto = caja.offsetHeight + 4;
    var html = _resolverColores(caja.innerHTML).replace(/<br>/g, '<br/>');
    caja.remove();
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + ancho + '" height="' + alto + '"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="font-family:system-ui,sans-serif">' + html + '</div></foreignObject></svg>';
    var img = new global.Image();
    img.onload = function(){
      var c = global.document.createElement('canvas'); c.width = ancho * 2; c.height = alto * 2;
      var g = c.getContext('2d'); g.scale(2, 2); g.drawImage(img, 0, 0);
      c.toBlob(function(b){
        if(!b){ _toast('⚠️ No se pudo crear la imagen'); return; }
        var a = global.document.createElement('a'); a.href = global.URL.createObjectURL(b); a.download = 'guia-' + x.id + '.png'; a.click();
        setTimeout(function(){ global.URL.revokeObjectURL(a.href); }, 2000);
        _toast('🖼️ Imagen descargada');
      }, 'image/png');
    };
    img.onerror = function(){ _toast('⚠️ Este navegador no pudo crear la imagen: usa «Copiar como texto»'); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  async function guardarEdicion(id){
    var t = (_el('gdT') || {}).value || '', texto = (_el('gdTexto') || {}).value || '';
    if(!t.trim() || !texto.trim()){ _toast('⚠️ Pon título y contenido'); return; }
    var base = _v.editando || {};
    var it = limpiarItem({id: id, tipo: base.tipo, cat: (_el('gdC') || {}).value, t: t, k: (_el('gdK') || {}).value, texto: texto, u: _quien()});
    _v.propios = _v.propios.filter(function(x){ return x.id !== it.id; }).concat([it]);
    try{ await guardarPropios(); }catch(e){ _toast('⚠️ No se pudo guardar: ' + ((e && e.message) || 'revisa tu conexión')); return; }
    _v.editando = null; _v.abierto = it.id; _toast('💾 Guardado: lo ve todo tu equipo'); pintar();
  }

  async function quitar(id, restaurar){
    var ok = restaurar || global.confirm('¿Borrar esta guía? No se puede deshacer.');
    if(!ok) return;
    _v.propios = _v.propios.filter(function(x){ return x.id !== id; });
    if(!restaurar && BASE.some(function(b){ return b.id === id; })) _v.propios.push({id: id, borrado: true});
    try{ await guardarPropios(); }catch(e){ _toast('⚠️ No se pudo guardar'); return; }
    _v.editando = null; _v.abierto = restaurar ? id : null; pintar();
  }

  function _hoja(){
    var h = _el('gdHoja'); if(h) return h;
    _estilos();
    h = global.document.createElement('div');
    h.id = 'gdHoja'; h.className = 'gd-hoja';
    h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', 'Guías, casos y plantillas');
    h.innerHTML = '<div class="gd-cuerpo"><div class="gd-cab"><h3>📕 Guías, casos y plantillas</h3><button type="button" class="gd-x" data-cerrar aria-label="Cerrar" title="Cerrar">✕</button></div><div id="gdCont"></div></div>';
    global.document.body.appendChild(h);
    h.addEventListener('click', function(e){
      if(e.target === h) return cerrar();
      var b = e.target.closest('button'); if(!b) return;
      var a = function(n){ return b.getAttribute(n); };
      if(b.hasAttribute('data-cerrar')) return cerrar();
      if(b.hasAttribute('data-gtab')){ _v.tab = a('data-gtab'); _v.abierto = null; return pintar(); }
      if(b.hasAttribute('data-abrir')){ _v.abierto = a('data-abrir'); contarUso(_v.abierto); return pintar(); }
      if(b.hasAttribute('data-volver')){ if(_v.editando){ _v.editando = null; } else _v.abierto = null; return pintar(); }
      if(b.hasAttribute('data-editar')){ var x = _v.items.find(function(i){ return i.id === a('data-editar'); }); _v.editando = Object.assign({}, x); return pintar(); }
      if(b.hasAttribute('data-nueva')){ var tp = a('data-nueva'); _v.editando = {id: (tp === 'plantilla' ? 'pl-' : 'g-') + Date.now().toString(36), tipo: tp, cat: tp === 'plantilla' ? 'Plantillas' : (_v.tab === 'Todo' || _v.tab === 'sin' || _v.tab === 'Plantillas' ? 'Procesos' : _v.tab), t: '', k: '', texto: tp === 'plantilla' ? 'Hola {nombre}, ' : '# PROCEDIMIENTO\n## \n> Pasos a seguir\n1. Paso | detalle'}; return pintar(); }
      if(b.hasAttribute('data-crear')){ var sq = _v.sinResp.slice().reverse()[Number(a('data-crear'))] || ''; var pregunta = sq.split(' · ')[0]; _v.editando = {id: 'g-' + Date.now().toString(36), tipo: 'guia', cat: 'Procesos', t: pregunta, k: pregunta, texto: '# RESPUESTA\n## ' + pregunta + '\n1. Paso | detalle'}; return pintar(); }
      if(b.hasAttribute('data-guardar')) return guardarEdicion(a('data-guardar'));
      if(b.hasAttribute('data-restaurar')) return quitar(a('data-restaurar'), true);
      if(b.hasAttribute('data-borrar')) return quitar(a('data-borrar'), false);
      if(b.hasAttribute('data-copiarpl')) return copiarPlantilla(a('data-copiarpl'), (_el('gdPedido') || {}).value || '');
      if(b.hasAttribute('data-copiartexto')){ var g = _v.items.find(function(i){ return i.id === a('data-copiartexto'); }); if(g) copiar(textoPlano(parsear(g.texto))); return; }
      if(b.hasAttribute('data-png')) return descargarPng(a('data-png'));
    });
    h.addEventListener('input', function(e){ if(e.target.id === 'gdBuscar'){ _v.q = e.target.value; clearTimeout(_v.tq); _v.tq = setTimeout(function(){ pintar(); var q = _el('gdBuscar'); if(q){ q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 250); } });
    h.addEventListener('change', function(e){
      if(e.target.id === 'gdPedido'){ var pl = _v.items.find(function(i){ return i.id === _v.abierto; }); var s = ((global.S && global.S.shipments) || []).find(function(x){ return x.id === e.target.value; }); var box = _el('gdPlTexto'); if(pl && box) box.textContent = llenar(pl.texto, s || null, _tienda()); }
    });
    global.document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && h.classList.contains('on')) cerrar(); });
    return h;
  }

  async function abrir(id){
    _hoja().classList.add('on');
    if(id){ _v.abierto = id; _v.editando = null; }
    pintar();
    if(!_v.cargado) await cargar();
    pintar();
  }
  function cerrar(){ var h = _el('gdHoja'); if(h) h.classList.remove('on'); }

  var CONTEXTO = {
    inventario: ['¿Cómo vinculo un código de barras?', '¿Cómo cuento el inventario?'],
    alistar: ['¿Qué hago si falta un producto al alistar?', '¿Cómo alisto un pedido?'],
    comparar: ['¿Cómo comparo proveedores?', '¿Qué hago si nadie tiene un producto?'],
    recursos: ['Cliente dice que no llegó su producto', '¿Cómo atiendo una garantía?'],
    configurar: ['¿Cómo apago todo si hay un ataque?', '¿Cómo subo el tope de Google?'],
    envios: ['¿Cómo jalo el ticket de Shalom?', 'Cliente dice que no llegó su producto', '¿Qué hago si venció el plazo de 24 h?']
  };
  function contexto(){
    var d = global.document;
    if(d.querySelector('#invHoja.on')) return 'inventario';
    if(d.querySelector('#alsHoja.on')) return 'alistar';
    if(d.querySelector('#cprHoja.on')) return 'comparar';
    var p = d.querySelector('.page.active');
    var id = p ? String(p.id || '').replace('page-', '') : '';
    return CONTEXTO[id] ? id : 'envios';
  }

  function masConsultado(n){
    return Object.keys(_v.top || {}).filter(function(k){ return _v.items.some(function(x){ return x.id === k; }); }).sort(function(a, b){ return _v.top[b] - _v.top[a]; }).slice(0, n || 3)
      .map(function(k){ return _v.items.find(function(x){ return x.id === k; }); });
  }

  function respuestaHtml(d){
    if(d.tipo === 'plantilla') return '<div class="tb-res"><b>💬 ' + _esc(d.t) + '</b><div class="gd-nota">' + _esc(llenar(d.texto, null, _tienda()).slice(0, 180)) + '…</div><div class="tb-sug"><button type="button" class="tb-chip" data-tcopiar="' + _esc(d.id) + '">📋 Copiar</button><button type="button" class="tb-chip" data-tabrir="' + _esc(d.id) + '">Abrir</button></div></div>';
    if(d.tipo === 'ayuda') return '<div class="tb-res"><b>📖 ' + _esc(d.t) + '</b><ol>' + (d.pasos || []).slice(0, 4).map(function(p){ return '<li>' + String(p).replace(/<(?!\/?b>)[^>]*>/g, '') + '</li>'; }).join('') + '</ol><div class="tb-sug"><button type="button" class="tb-chip" data-tayuda="' + _esc(d.clave) + '">Ver la ayuda completa</button></div></div>';
    var f = parsear(d.texto), pasos = [];
    f.bloques.forEach(function(b){ if(b.tipo === 'pasos' && pasos.length < 4) b.l.forEach(function(p){ if(pasos.length < 4) pasos.push(p.t + (p.d ? ': ' + p.d : '')); }); });
    var pls = f.bloques.filter(function(b){ return b.tipo === 'plantilla'; }).map(function(b){ return b.id; });
    return '<div class="tb-res"><b>📕 ' + _esc(d.t) + '</b><ol>' + pasos.map(function(p){ return '<li>' + _neg(p) + '</li>'; }).join('') + '</ol><div class="tb-sug"><button type="button" class="tb-chip" data-tabrir="' + _esc(d.id) + '">Ver la guía completa</button>' +
      pls.map(function(id){ return '<button type="button" class="tb-chip" data-tcopiar="' + _esc(id) + '">📋 Copiar plantilla</button>'; }).join('') + '</div></div>';
  }

  function preguntar(q){
    var cuerpo = _el('tbCuerpo'); if(!cuerpo) return;
    var t = String(q || '').trim(); if(!t) return;
    cuerpo.insertAdjacentHTML('beforeend', '<div class="tb-msg tb-yo">' + _esc(t) + '</div>');
    var r = buscar(t, indice(), 3);
    if(!r.length){
      anotarSinRespuesta(t);
      cuerpo.insertAdjacentHTML('beforeend', '<div class="tb-msg">Todavía no sé eso 🙈. Lo anoté para que lo agreguen en 📕 Guías. Prueba con otras palabras, por ejemplo «ticket», «no llegó» o «inventario».</div>');
    } else {
      contarUso(r[0].id);
      cuerpo.insertAdjacentHTML('beforeend', '<div class="tb-msg">' + (r.length > 1 ? 'Esto te puede servir:' : 'Mira esto:') + '</div>' + respuestaHtml(r[0]) +
        (r.length > 1 ? '<div class="tb-sug">' + r.slice(1).map(function(d){ return '<button type="button" class="tb-chip" data-tq="' + _esc(d.t) + '">' + _esc(d.t) + '</button>'; }).join('') + '</div>' : ''));
    }
    cuerpo.scrollTop = cuerpo.scrollHeight;
  }

  function bienvenidaHtml(){
    var neg = _tienda();
    var sug = CONTEXTO[contexto()] || CONTEXTO.envios, top = masConsultado(3);
    return '<div class="tb-msg">¡Hola' + (neg ? ', ' + _esc(neg) : '') + '! 👋 Soy Toby. Pregúntame cómo hacer algo en el panel o qué hacer con un cliente.</div>' +
      '<div class="tb-sug">' + sug.map(function(s){ return '<button type="button" class="tb-chip" data-tq="' + _esc(s) + '">' + _esc(s) + '</button>'; }).join('') + '</div>' +
      (top.length ? '<div class="gd-nota">🔥 Lo más consultado por el equipo</div><div class="tb-sug">' + top.map(function(d){ return '<button type="button" class="tb-chip" data-tabrir="' + _esc(d.id) + '">' + _esc(d.t) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="tb-sug"><button type="button" class="tb-chip" data-tguias>📕 Ver todas las guías y plantillas</button></div>';
  }

  function _posicionar(p){
    var b = _el('tobyBtn'), r = b ? b.getBoundingClientRect() : {left: 12, top: global.innerHeight - 80, width: 56};
    var w = Math.min(380, global.innerWidth - 24);
    var izq = r.left + r.width / 2 < global.innerWidth / 2 ? Math.max(12, r.left) : Math.max(12, Math.min(global.innerWidth - w - 12, r.left + r.width - w));
    p.style.left = izq + 'px';
    p.style.bottom = Math.max(12, global.innerHeight - r.top + 8) + 'px';
  }

  async function abrirAsistente(pregunta){
    _estilos();
    var p = _el('tbPanel');
    if(!p){
      p = global.document.createElement('div');
      p.id = 'tbPanel'; p.className = 'tb-panel';
      p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Toby, asistente del panel');
      p.innerHTML = '<div class="tb-cab"><img src="narrador/toby.webp?v=1" alt="" width="36" height="36"><b>Toby · asistente</b><button type="button" class="gd-x" data-tmin aria-label="Minimizar a Toby" title="Minimizar">–</button><button type="button" class="gd-x" data-tcerrar aria-label="Cerrar" title="Cerrar">✕</button></div>' +
        '<div class="tb-cuerpo" id="tbCuerpo" aria-live="polite"></div><form class="tb-pie" id="tbForm"><input id="tbQ" placeholder="Escribe tu pregunta…" aria-label="Pregunta para Toby" autocomplete="off" maxlength="160"><button type="submit" aria-label="Preguntar" title="Preguntar">Enviar</button></form>';
      global.document.body.appendChild(p);
      p.addEventListener('submit', function(e){ e.preventDefault(); var i = _el('tbQ'); preguntar(i.value); i.value = ''; });
      p.addEventListener('click', function(e){
        var b = e.target.closest('button'); if(!b || b.type === 'submit') return;
        if(b.hasAttribute('data-tcerrar')) return cerrarAsistente();
        if(b.hasAttribute('data-tmin')){ cerrarAsistente(); if(global.TobyPuerta) global.TobyPuerta.minimizar(true); return; }
        if(b.hasAttribute('data-tq')) return preguntar(b.getAttribute('data-tq'));
        if(b.hasAttribute('data-tabrir')){ var id = b.getAttribute('data-tabrir'); contarUso(id); cerrarAsistente(); return abrir(id); }
        if(b.hasAttribute('data-tcopiar')) return copiarPlantilla(b.getAttribute('data-tcopiar'), '');
        if(b.hasAttribute('data-tayuda')){ cerrarAsistente(); if(global.Ayuda) global.Ayuda.abrir(b.getAttribute('data-tayuda')); return; }
        if(b.hasAttribute('data-tguias')){ cerrarAsistente(); return abrir(); }
      });
      global.document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && p.classList.contains('on')) cerrarAsistente(); });
    }
    _posicionar(p);
    p.classList.add('on');
    var c = _el('tbCuerpo');
    if(!_v.cargado){ c.innerHTML = '<div class="tb-msg">⏳ Un momento…</div>'; await cargar(); if(global.Ayuda && global.Ayuda.cargar) await global.Ayuda.cargar().catch(function(){}); _v.ind = null; }
    if(!c.dataset.listo || pregunta){ c.innerHTML = bienvenidaHtml(); c.dataset.listo = '1'; }
    if(pregunta) preguntar(pregunta);
    var q = _el('tbQ'); if(q && !('ontouchstart' in global)) q.focus();
  }
  function cerrarAsistente(){ var p = _el('tbPanel'); if(p) p.classList.remove('on'); }

  global.Guias = {abrir: abrir, cerrar: cerrar, cargar: cargar, parsear: parsear, fichaHtml: fichaHtml, textoPlano: textoPlano, llenar: llenar, combinar: combinar, limpiarItem: limpiarItem,
    buscar: buscar, indexar: indexar, palabras: palabras, norm: norm, distancia: distancia, documentos: documentos, BASE: BASE, copiarPlantilla: copiarPlantilla, contexto: contexto,
    abrirAsistente: abrirAsistente, cerrarAsistente: cerrarAsistente, preguntar: preguntar, masConsultado: masConsultado, _v: _v};
})(window);
