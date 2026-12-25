'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const O = require('../functions/opiniones.js');
const R = require('../functions/resenas.js');
const L = require('../functions/enlaceSeguimiento.js');

const DIA = 86400000;
const AHORA = Date.now();
const hace = (d) => new Date(AHORA - d * DIA).toISOString();
const TOK = (c) => 't1_' + c.repeat(22);

function servidorResena(pedidos) {
  const src = E.leer('functions/index.js');
  const T = src.slice(src.indexOf('function _texto(v) {'), src.indexOf('function setCORS(req, res) {')) +
    src.slice(src.indexOf('const VITRINA_DOC'), src.indexOf('async function handleDoc(req, res) {')) +
    src.slice(src.indexOf('async function handleReview(req, res) {'), src.indexOf('const OLVA_STORES_URL ='));
  const sets = [];
  const db = {
    doc: (p) => ({path: p, get: async () => ({exists: false})}),
    collection: () => ({where: (k, op, v) => ({limit: () => ({get: async () => {
      const d = Object.keys(pedidos).filter((id) => pedidos[id][k] === v);
      return {empty: !d.length, docs: d.map((id) => ({data: () => pedidos[id], ref: {id}}))};
    }})})}),
    runTransaction: async (fn) => fn({
      get: async (ref) => ({exists: !!pedidos[ref.id], data: () => pedidos[ref.id]}),
      update: (ref, c) => { pedidos[ref.id] = Object.assign({}, pedidos[ref.id], c); },
      set: (ref, d, op) => sets.push({path: ref.path, d, op}),
    }),
  };
  // eslint-disable-next-line no-new-func
  const fn = new Function('db', '_anotar', 'enlace', 'checkRateLimit', 'SHIP_COL', 'getStorage', 'vitrina', 'resenas', 'opiniones', 'FieldValue', '_conMts',
      T + ';return handleReview;')(db, async () => false, L, async () => true, 'panel/shipments/items', () => ({bucket: () => ({name: 'b'})}),
      require('../functions/vitrina.js'), R, O, {increment: (n) => ({inc: n})}, (c) => c);
  const enviar = async (body) => {
    const r = {body: null};
    r.status = () => r; r.json = (b) => { r.body = b; return r; }; r.set = () => {};
    await fn({method: 'POST', body}, r);
    return r.body;
  };
  return {enviar, sets, pedidos};
}

module.exports = async ({bloque, ok}) => {
  bloque('Opiniones: solo con permiso, texto y pedido válido');
  {
    const p = {id: 'id_1790000000001', name: 'ana maría pérez'};
    const pe = O.pendiente(p, {estrellas: 5, texto: 'Llegó rápido', publicar: true}, AHORA);
    ok(pe && pe.n === 'Ana' && pe.estrellas === 5 && pe.texto === 'Llegó rápido' && Object.keys(pe).sort().join() === 'estrellas,fecha,id,n,texto',
       'con permiso: primer nombre, estrellas, texto y fecha; nada más (sin teléfono, DNI ni apellido)');
    ok(O.pendiente(p, {estrellas: 5, texto: 'Llegó rápido', publicar: false}, AHORA) === null &&
       O.pendiente(p, {estrellas: 5, texto: 'Llegó rápido', publicar: 'true'}, AHORA) === null, '⚠️ sin permiso explícito: nunca se publica');
    ok(O.pendiente(p, {estrellas: 5, texto: 'ok', publicar: true}, AHORA) === null && O.pendiente(p, {estrellas: 5, publicar: true}, AHORA) === null,
       'sin texto útil: no hay nada que mostrar');
    ok(O.pendiente({id: '../x'}, {estrellas: 5, texto: 'Muy bien', publicar: true}, AHORA) === null && O.pendiente(p, {estrellas: 9, texto: 'Muy bien', publicar: true}, AHORA) === null,
       'pedido o estrellas inválidos: nada');
    ok(R.limpiar({estrellas: 5, publicar: 'si'}).publicar === false && R.limpiar({estrellas: 5, publicar: 1}).publicar === false &&
       R.limpiar({estrellas: 5, publicar: true}).publicar === true, '⚠️ el servidor solo acepta el permiso si llega exactamente como verdadero');
    ok(O.nombre('') === 'Cliente' && O.nombre('<b>JUAN</b> x') === 'Bjuan/b' && O.nombre('a'.repeat(50)).length === 20, 'nombre limpio y corto');
  }

  bloque('Lo que ve el cliente: promedio real y opiniones aprobadas');
  {
    const lista = Array.from({length: 9}, (_, i) => ({id: 'i' + i, n: 'Ana', estrellas: 5, texto: 'Excelente ' + i, fecha: '2026-11-20T10:00:00Z'}));
    const v = O.publico({total: 4, suma: 15}, {lista});
    ok(v.promedio === 3.8 && v.total === 4, 'el promedio cuenta TODAS las calificaciones (15/4 = 3.8), no solo las publicadas');
    ok(v.lista.length === O.MAX_MOSTRAR && v.lista[0].mes === '2026-11' && v.lista[0].id === undefined, 'muestra 6, con mes y sin ids internos');
    ok(O.publico({total: 1, suma: 9}, null).promedio === 5 && O.publico({total: 2, suma: 1}, null).promedio === 1, 'el promedio siempre entre 1 y 5');
    ok(O.publico(null, null) === null && O.publico({total: 0}, {lista: []}) === null, 'sin calificaciones: no se muestra la sección');
    const sucia = O.publico({total: 1, suma: 5}, {lista: [{n: '<img>', estrellas: 5, texto: '<script>alert(1)</script>'}, {estrellas: 0, texto: 'x'}, 'basura']});
    ok(sucia.lista.length === 1 && !/[<>]/.test(JSON.stringify(sucia)), 'lo guardado se vuelve a limpiar y lo inválido se descarta');
  }

  bloque('Libro de Reclamaciones: solo links https');
  {
    ok(O.linkLibro({link: 'https://www.totaltoolspe.com/libro-de-reclamaciones'}) === 'https://www.totaltoolspe.com/libro-de-reclamaciones', 'https: sí');
    ok(['http://x.pe', 'javascript:alert(1)', 'https://u:p@x.pe', 'https://x.pe/"><script>', '', 'https://' + 'a'.repeat(600)].every((u) => O.linkLibro({link: u}) === '') &&
       O.linkLibro(null) === '', 'http, javascript, con usuario, con comillas o muy largo: no');
  }

  bloque('Servidor: al calificar suma al promedio y deja la opinión para revisar');
  {
    const ped = () => ({
      a: {id: 'id_1790000000001', name: 'ANA PEREZ', status: 'FINALIZADO', createdAt: hace(2), trackToken: TOK('A')},
      b: {id: 'id_1790000000002', name: 'LUIS', status: 'FINALIZADO', createdAt: hace(2), trackToken: TOK('B')},
      c: {id: 'id_1790000000003', name: 'EVA', status: 'FINALIZADO', createdAt: hace(2), trackToken: TOK('C')},
    });
    const s = servidorResena(ped());
    await s.enviar({token: TOK('A'), estrellas: 4, texto: 'Bien empacado', publicar: true});
    const stats = s.sets.find((x) => x.path === 'panel/opiniones');
    const pend = s.sets.find((x) => x.path === 'panel/opinionesPend/items/id_1790000000001');
    ok(stats && stats.d.total.inc === 1 && stats.d.suma.inc === 4 && stats.op.merge === true, 'suma 1 al total y sus estrellas a la suma (sin leer, en la misma operación)');
    ok(pend && pend.d.n === 'Ana' && pend.d.texto === 'Bien empacado', 'con permiso: queda pendiente de tu aprobación (no se publica sola)');
    ok(s.pedidos.a.resena.publicar === true, 'el pedido guarda que autorizó');
    await s.enviar({token: TOK('B'), estrellas: 2, texto: 'Demoró', publicar: false});
    ok(s.sets.filter((x) => x.path === 'panel/opiniones').length === 2 && !s.sets.some((x) => /id_1790000000002/.test(x.path)),
       'sin permiso: cuenta para el promedio pero no va a revisión');
    await s.enviar({token: TOK('C'), estrellas: 1});
    ok(s.sets.filter((x) => x.path === 'panel/opiniones').length === 3 && !s.sets.some((x) => /id_1790000000003/.test(x.path)),
       'solo estrellas: cuenta para el promedio, no hay texto que revisar');
    const antes = s.sets.length;
    ok((await s.enviar({token: TOK('A'), estrellas: 5, texto: 'Otra vez', publicar: true})).status === 'ya' && s.sets.length === antes,
       '⚠️ calificar dos veces no suma dos veces al promedio');
  }

  bloque('Servidor: el seguimiento lleva opiniones y libro, con una lectura por minuto');
  {
    const src = E.leer('functions/index.js');
    const T = src.slice(src.indexOf('function _texto(v) {'), src.indexOf('function setCORS(req, res) {')) +
      src.slice(src.indexOf('async function handleTrack'), src.indexOf('async function handleDoc(req, res) {'));
    const lecturas = {};
    const docs = {'panel/vitrina': {libro: {link: 'https://www.totaltoolspe.com/libro'}}, 'panel/opiniones': {total: 2, suma: 9},
      'panel/opinionesPublicas': {lista: [{id: 'x', n: 'Ana', estrellas: 5, texto: 'Excelente', fecha: '2026-11-20'}]}};
    const pedidos = {a: {id: 'id_1790000000001', status: 'ENVIADO', createdAt: hace(1), trackToken: TOK('A')}};
    const db = {doc: (p) => ({get: async () => { lecturas[p] = (lecturas[p] || 0) + 1; return {exists: !!docs[p], data: () => docs[p]}; }}),
      collection: () => ({where: (k, op, v) => ({limit: () => ({get: async () => {
        const d = Object.values(pedidos).filter((x) => x[k] === v);
        return {empty: !d.length, docs: d.map((x) => ({data: () => x}))};
      }})})})};
    // eslint-disable-next-line no-new-func
    const ht = new Function('db', '_anotar', 'enlace', 'checkRateLimit', 'pedidoPublico', 'SHIP_COL', 'CFG_DOC', 'docsPublicos', 'getStorage', 'vitrina', 'resenas', 'garantia', 'opiniones',
        T + ';return handleTrack;')(db, async () => false, L, async () => true, require('../functions/pedidoPublico.js'), 'panel/shipments/items', 'panel/config',
        require('../functions/docsPublicos.js'), () => ({bucket: () => ({name: 'b'})}), require('../functions/vitrina.js'), R, require('../functions/garantia.js'), O);
    const ver = async () => { const r = {json: (b) => { r.body = b; return r; }, status: () => r}; await ht({query: {token: TOK('A')}}, r); return r.body; };
    const r1 = await ver();
    ok(r1.opiniones.promedio === 4.5 && r1.opiniones.lista[0].texto === 'Excelente' && r1.libro === 'https://www.totaltoolspe.com/libro',
       'con el seguimiento llegan las opiniones y el link del libro');
    await ver(); await ver();
    ok(lecturas['panel/opiniones'] === 1 && lecturas['panel/opinionesPublicas'] === 1, 'tres visitas, una sola lectura por minuto de opiniones');
  }

  bloque('Cliente: permiso, sección de opiniones y botón del libro');
  {
    const seg = E.leerReal('cliente/seguimiento.js');
    const comun = E.leerReal('cliente/comun.js');
    const trozo = seg.slice(seg.indexOf('var _segRes = '), seg.indexOf('function _segNavHtml(){'));
    const ctx = vm.createContext({window: {}, $: () => null});
    vm.runInContext((/function esc\(s\)\{.*\}/.exec(comun) || [''])[0] + '\n' + trozo +
      ';this.api={_opinionesHtml,_libroHtml,_resenaCuerpo,resenaEstrella:function(n){_segRes.n=n},resenaPublicar,get r(){return _segRes}};', ctx);
    const A = ctx.api;
    ok(A.r.publicar === false, '⚠️ el permiso empieza desmarcado (consentimiento real)');
    A.resenaEstrella(5);
    ok(/Autorizo mostrar mi opinión a otros clientes con mi primer nombre/.test(A._resenaCuerpo()) && !/type="checkbox" checked/.test(A._resenaCuerpo()), 'la casilla se ve y no viene marcada');
    A.resenaPublicar(true); ok(A.r.publicar === true && /type="checkbox" checked/.test(A._resenaCuerpo()), 'al marcarla queda marcada');
    A.resenaPublicar('si'); ok(A.r.publicar === false, 'solo true cuenta');
    const h = A._opinionesHtml({promedio: 4.5, total: 12, lista: [{n: '<img src=x>', estrellas: 4, texto: '<script>x</script>', mes: '2026-11'}]});
    ok(/Lo que dicen nuestros clientes/.test(h) && /4\.5/.test(h) && /12 calificaciones/.test(h) && /Compra verificada/.test(h) && !/<script>|<img src=x/.test(h),
       'promedio, total, «Compra verificada» y textos escapados');
    ok(/Promedio de todas las calificaciones/.test(h), 'aclara que el promedio es de todas');
    ok(A._opinionesHtml(null) === '' && A._opinionesHtml({total: 0, lista: []}) === '', 'sin datos: no aparece');
    ctx.window._segLibro = 'javascript:alert(1)'; ok(A._libroHtml() === '', 'libro con link peligroso: no aparece');
    ctx.window._segLibro = 'https://www.totaltoolspe.com/libro'; ok(/📕 Libro de Reclamaciones/.test(A._libroHtml()) && /rel="noopener noreferrer"/.test(A._libroHtml()), 'libro con https: botón');
  }

  bloque('Panel: todas las calificaciones, y tú eliges Mostrar u Ocultar');
  {
    const src = E.leerReal('panel/config/opiniones.js');
    const box = {innerHTML: ''};
    const toasts = [];
    const pedidas = [];
    let pub = [{id: 'p1', n: 'Ana', estrellas: 5, texto: 'Muy bueno', fecha: '2026-11-21'}];
    const S = {shipments: [
      {id: 'p1', name: 'ANA DEMO', resena: {estrellas: 5, texto: '<b>Muy bueno</b>', fecha: '2026-11-21T10:00:00Z', publicar: true}},
      {id: 'p2', name: 'LUIS DEMO', resena: {estrellas: 4, texto: 'Bien', fecha: '2026-11-22T10:00:00Z', publicar: true}},
      {id: 'p3', name: 'EVA DEMO', resena: {estrellas: 2, texto: 'Llegó tarde', fecha: '2026-11-23T10:00:00Z', publicar: false}},
      {id: 'p4', name: 'JUAN DEMO', resena: {estrellas: 5, texto: '', fecha: '2026-11-24T10:00:00Z', publicar: true}},
      {id: 'p5', name: 'SIN RESEÑA'}, {id: 'p6', name: 'SIN ESTRELLAS', resena: {texto: 'hola', publicar: true}}]};
    const w = {S,
      _fbListarOpinionesPend: async () => [],
      _fbLeerOpinionesPublicas: async () => ({lista: pub.slice()}),
      _fbLeerOpiniones: async () => ({total: 4, suma: 16}),
      Shalom: {opinionVisible: async (id, m) => { pedidas.push([id, m]); if (w._r) return w._r; pub = m ? [{id, n: 'X', estrellas: 4, texto: 'Bien'}].concat(pub) : pub.filter((x) => x.id !== id); return {ok: true}; }}};
    const ctx = vm.createContext({window: w, document: {getElementById: () => box}, toast: (t) => toasts.push(t),
      escH: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
      escJs: (s) => String(s)});
    vm.runInContext(src, ctx);
    await w.Opiniones.abrir();
    const h = box.innerHTML;
    ok(/Todas \(4\) · mostradas 1 de 20/.test(h) && /Promedio <b>4\.0<\/b>/.test(h), 'muestra todas las calificaciones (4) y cuántas se muestran');
    ok(!/<b>Muy bueno<\/b>/.test(h) && /&lt;b&gt;Muy bueno/.test(h), 'el texto del cliente va escapado');
    ok(/Se muestra/.test(h) && /Opiniones\.visible\('p1',false/.test(h) && /Opiniones\.visible\('p2',true/.test(h), 'Ocultar en las que se muestran, Mostrar en las demás');
    ok(/El cliente no autorizó publicarla/.test(h) && !/Opiniones\.visible\('p3'/.test(h), '⚠️ la que el cliente no autorizó se ve, pero no se puede mostrar');
    ok(/Sin comentario/.test(h) && !/Opiniones\.visible\('p4'/.test(h), 'sin comentario: tampoco');
    ok(h.indexOf('Juan') < h.indexOf('Luis'), 'las más nuevas primero');
    await w.Opiniones.visible('p2', true);
    ok(pedidas[0].join() === 'p2,true' && /mostradas 2 de 20/.test(box.innerHTML) && /Se mostrará/.test(toasts.pop()), 'Mostrar lo pide al servidor (que vuelve a comprobar)');
    await w.Opiniones.visible('p1', false);
    ok(/mostradas 1 de 20/.test(box.innerHTML), 'Ocultar la saca');
    w._r = {ok: false, motivo: 'LLENO'};
    await w.Opiniones.visible('p2', true);
    ok(/oculta una primero/.test(toasts.pop()), 'si ya hay 20, lo dice');
    const pb = w.Opiniones.publicable({id: 7, n: 'x'.repeat(40), estrellas: '5', texto: 'y'.repeat(500), tel: '999'});
    ok(pb.n.length === 20 && pb.texto.length === 300 && pb.tel === undefined && pb.estrellas === 5, 'lo publicado lleva solo lo necesario y con tope');
    ok(/if\(window\.Opiniones\) Opiniones\.abrir\(\);/.test(E.leerReal('panel/pantalla/navegacion.js')) && /id="opinionesBox"/.test(E.leerReal('index.html')),
       'se carga al abrir Configuración');
  }

  bloque('Servidor: mostrar u ocultar, comprobando el permiso del cliente');
  {
    const O = require('../functions/opiniones.js');
    const ped = (r) => ({name: 'ANA DEMO', resena: r});
    let c = O.cambiarVisible([{id: 'x'}], 'p1', ped({estrellas: 5, texto: 'Muy bueno', publicar: true, fecha: '2026-11-21T10:00:00Z'}), true, 0);
    ok(c.ok && c.lista[0].id === 'p1' && c.lista[0].n === 'Ana' && c.lista[0].texto === 'Muy bueno' && c.lista.length === 2, 'mostrar: arma la opinión desde el pedido (primer nombre)');
    c = O.cambiarVisible([{id: 'p1'}, {id: 'x'}], 'p1', null, false, 0);
    ok(c.ok && c.lista.map((x) => x.id).join() === 'x', 'ocultar: la saca');
    ok(O.cambiarVisible([], 'p1', ped({estrellas: 5, texto: 'ok bien', publicar: false}), true, 0).motivo === 'SIN_PERMISO_CLIENTE', '⚠️ sin permiso del cliente: no');
    ok(O.cambiarVisible([], 'p1', ped({estrellas: 5, texto: '', publicar: true}), true, 0).motivo === 'SIN_COMENTARIO', 'sin comentario: no');
    ok(O.cambiarVisible([], 'p1', null, true, 0).motivo === 'NO_ENCONTRADO', 'pedido que no existe: no');
    ok(O.cambiarVisible(Array.from({length: 20}, (_, i) => ({id: 'v' + i})), 'p1', ped({estrellas: 5, texto: 'Muy bueno', publicar: true}), true, 0).motivo === 'LLENO', 'con 20 mostradas: no');
    ok(O.cambiarVisible(Array.from({length: 20}, (_, i) => ({id: i ? 'v' + i : 'p1'})), 'p1', ped({estrellas: 5, texto: 'Muy bueno', publicar: true}), true, 0).ok,
       'volver a mostrar una que ya estaba no cuenta como nueva');
    const idx = E.leer('functions/index.js');
    const b0 = idx.indexOf('if (paso.orquestar === "opinionVisible")');
    const b = idx.slice(b0, idx.indexOf('if (paso.orquestar ===', b0 + 10));
    ok(/db\.runTransaction/.test(b) && /opiniones\.cambiarVisible\(lista, pid13,/.test(b) && /_opiniones\.ts = 0;/.test(b), 'en una transacción, y el seguimiento se actualiza');
  }
};
