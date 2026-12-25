'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const R = require('../functions/registroShalom.js');
const M = require('../functions/registroMasivo.js');

const CFG = R.configDe({agenciaOrigen: {agenciaId: '576', agenciaCourier: 'SHALOM'}, shalomInstancia: {id: 'inst-12345678'}});
const base = (i, extra) => Object.assign({id: 'id_' + i, name: 'CLIENTE ' + i, status: 'POR ALISTAR', courier: 'SHALOM', agenciaId: String(300 + i),
  agenciaCourier: 'SHALOM', dni: String(40000000 + i), phone: '90000000' + i, shalomClave: String(1000 + i),
  reniec: {nombres: 'N' + i, apePaterno: 'P', apeMaterno: 'M'}}, extra || {});

module.exports = async ({bloque, ok}) => {
  bloque('Registro masivo: tipo de paquete para todos');
  {
    const sin = [base(1), base(2, {pkgCaja: 'S'})];
    let p = M.preparar(sin, CFG);
    ok(p.listos.map((x) => x.id).join() === 'id_2' && /medidas/.test(p.fuera[0].motivo), 'sin tipo general, el que no tiene caja ni medidas no va');
    p = M.preparar(sin, CFG, 'M');
    ok(p.listos.length === 2 && p.listos.every((x) => x.item.content === 'PAQUETE M'), 'con tipo general M: van los dos, como PAQUETE M');
    ok(M.preparar(sin, CFG, 'SOBRE').listos[0].item.content === 'SOBRE', 'Sobre también');
    ok(M.cajaGeneral('xs') === 'XS' && M.cajaGeneral('GIGANTE') === '' && M.cajaGeneral('') === '', 'solo tipos válidos');
    ok(M.preparar(sin, CFG, 'M').huella !== M.preparar(sin, CFG, 'L').huella, '⚠️ cambiar el tipo cambia la huella: lo revisado es lo que se envía');
    ok(sin[0].pkgCaja === undefined, 'no toca los pedidos guardados');
    const idx = E.leer('functions/index.js');
    ok(/const caja = registroMasivo\.cajaGeneral\(d\.caja\);/.test(idx) && /registroMasivo\.preparar\(leer\(await db\.getAll\(\.\.\.refs\)\), cfg,\s*caja\)/.test(idx), 'el servidor usa el tipo validado, también al confirmar');
    const rm = E.leerReal('panel/shalom/registro-masivo.js');
    ok(/Tipo de paquete para todos <select onchange="RegistroMasivo\.caja\(this\.value\)">/.test(rm) && /caja: v\.caja \|\| ''/.test(rm), 'el panel lo elige en la revisión y lo manda al confirmar');
    ok(/if \(o\.caja\) d\.caja = String\(o\.caja\);/.test(E.leerReal('panel/shalom/shalom.js')), 'shalom.js lo envía');
  }

  bloque('Recursos: subir foto o PDF');
  {
    const ui = E.leerReal('panel/config/recursos-ui.js');
    const ctx = {};
    vm.runInNewContext(ui.slice(ui.indexOf('const REC_ARCHIVO_MAX'), ui.indexOf('async function recSubirArchivo')) + ';this.v=recArchivoValido;', ctx);
    ok(ctx.v({type: 'image/jpeg', size: 1000}) === '' && ctx.v({type: 'application/pdf', size: 1000}) === '', 'fotos y PDF valen');
    ok(/Solo fotos/.test(ctx.v({type: 'text/html', size: 10})) && /8 MB/.test(ctx.v({type: 'image/png', size: 9 * 1024 * 1024})) && /Elige/.test(ctx.v(null)),
       'otros tipos o más de 8 MB: no');
    ok(/StorageModule\.uploadFile\(f, 'archivos', id, 'recursos'\)/.test(ui) && /\$\('recFUrl'\)\.value = doc\.d;/.test(ui), 'se sube a la carpeta de recursos y queda como enlace');
    const html = E.leerReal('index.html');
    ok(/id="recFCam" accept="image\/\*" capture="environment"/.test(html) && /id="recFPdf" accept="application\/pdf,\.pdf"/.test(html) && /aria-label="Tomar foto" title="Tomar foto"/.test(html),
       'Foto, Galería y PDF, como en Documentos');
  }

  bloque('Imprimir: vista previa antes de ir a la impresora');
  {
    const pr = E.leerReal('panel/pedidos/print.js');
    const ctx = {window: {}};
    vm.runInNewContext(pr.slice(pr.indexOf('function sinAutoImprimir'), pr.indexOf('window.PrintModule.sinAutoImprimir')) + ';this.f=sinAutoImprimir;', ctx);
    ok(ctx.f('<p>x</p><script>window.onload=()=>{ window.print(); }</script>') === '<p>x</p>', 'la vista previa no dispara la impresora');
    ok(/<iframe title="Vista previa de la impresión" sandbox=""><\/iframe>/.test(pr), 'se dibuja aislada (sin scripts)');
    ok((pr.match(/this\._previa\(\);/g) || []).length >= 3, 'se actualiza al cambiar formato, bultos o qué imprimir');
    ok(/const PREVIA_MAX = 3;/.test(pr) && /primeros ' \+ PREVIA_MAX \+ ' de '/.test(pr), 'con muchos pedidos muestra los primeros 3');
    ok(/const html = this\._html\(_list\);/.test(pr), 'lo que se imprime sale de la misma función que la vista previa');
  }
};
