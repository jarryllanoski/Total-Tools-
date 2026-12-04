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

  bloque('Panel: tú apruebas antes de publicar');
  {
    const src = E.leerReal('panel/config/opiniones.js');
    const pasos = [];
    const box = {innerHTML: ''};
    const pend = Array.from({length: 2}, (_, i) => ({id: 'p' + i, n: 'Ana', estrellas: 5, texto: '<b>Muy bueno</b> ' + i, fecha: '2026-11-2' + i + 'T10:00:00Z'}));
    const pub = Array.from({length: 20}, (_, i) => ({id: 'v' + i, n: 'Luis', estrellas: 4, texto: 'Bien', fecha: '2026-10-01'}));
    const w = {
      _fbListarOpinionesPend: async () => pend.slice(),
      _fbLeerOpinionesPublicas: async () => ({lista: pub.slice()}),
      _fbLeerOpiniones: async () => ({total: 30, suma: 135}),
      _fbGuardarOpinionesPublicas: async (d) => pasos.push(['guardar', d.lista.length, d.lista[0].id]),
      _fbBorrarOpinionPend: async (id) => pasos.push(['borrar', id]),
    };
    const ctx = vm.createContext({window: w, document: {getElementById: () => box}, toast: () => {},
      escH: (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'),
      escJs: (s) => String(s)});
    vm.runInContext(src, ctx);
    await w.Opiniones.abrir();
    ok(/Por revisar \(2\)/.test(box.innerHTML) && /Publicadas \(20 de 20\)/.test(box.innerHTML) && /Promedio <b>4\.5<\/b>/.test(box.innerHTML), 'muestra pendientes, publicadas y promedio real');
    ok(!/<b>Muy bueno<\/b>/.test(box.innerHTML), 'el texto del cliente va escapado');
    await w.Opiniones.aprobar('p1');
    ok(pasos[0].join() === 'guardar,20,p1' && pasos[1].join() === 'borrar,p1', '⚠️ primero publica y recién después borra de pendientes (si falla, no se pierde); tope de 20');
    await w.Opiniones.descartar('p0');
    ok(pasos[2].join() === 'borrar,p0' && /Por revisar \(0\)/.test(box.innerHTML), 'no publicar: solo la saca de pendientes');
    await w.Opiniones.quitar('p1');
    ok(pasos[3][0] === 'guardar' && pasos[3][1] === 19, 'quitar una publicada');
    const pb = w.Opiniones.publicable({id: 7, n: 'x'.repeat(40), estrellas: '5', texto: 'y'.repeat(500), tel: '999'});
    ok(pb.n.length === 20 && pb.texto.length === 300 && pb.tel === undefined && pb.estrellas === 5, 'lo publicado lleva solo lo necesario y con tope');
    ok(/if\(window\.Opiniones\) Opiniones\.abrir\(\);/.test(E.leerReal('panel/pantalla/navegacion.js')) && /id="opinionesBox"/.test(E.leerReal('index.html')),
       'se carga al abrir Configuración');
  }
};
