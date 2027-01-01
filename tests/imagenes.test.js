'use strict';
const vm = require('vm');
const E = require('./_entorno.js');
const I = require('../functions/imagenes.js');

function falsoSharp(registro) {
  const cadena = {
    rotate() { registro.push('rotate'); return cadena; },
    resize(o) { registro.push('resize:' + o.width + 'x' + o.height + ':' + o.fit + ':' + o.background.r + o.background.g + o.background.b); return cadena; },
    flatten(o) { registro.push('flatten:' + o.background.r); return cadena; },
    webp(o) { registro.push('webp:' + o.quality); return cadena; },
    avif(o) { registro.push('avif:' + o.quality); return cadena; },
    jpeg(o) { registro.push('jpeg:' + o.quality); return cadena; },
    toBuffer() { return Promise.resolve(Buffer.from('x')); },
  };
  return () => cadena;
}

module.exports = async ({bloque, ok}) => {
  bloque('Servicio de fotos en tu dominio');
  {
    ok(JSON.stringify(I.leerRuta('/img/512/webp/TAGLI27153-m.png')) === JSON.stringify({ancho: 512, formato: 'webp', archivo: 'TAGLI27153-m.png'}) && I.leerRuta('/img/256/avif/PBCA12001-m-my819r0x.webp').archivo === 'PBCA12001-m-my819r0x.webp', 'entiende la dirección: tamaño, formato y foto');
    ok([I.leerRuta('/img/500/webp/X1-m.png'), I.leerRuta('/img/9999/webp/X1-m.png'), I.leerRuta('/img/512/gif/X1-m.png'), I.leerRuta('/img/512/webp/../secreto'), I.leerRuta('/img/512/webp/x1-m.png'), I.leerRuta('/img/512/webp/X1-t.svg'), I.leerRuta('/img/512/webp/catalogo/fichas/X.json'), I.leerRuta('')].every((x) => x === null), 'rechaza tamaños fuera de la lista, formatos raros, rutas con trucos y códigos inválidos');
    ok(I.ANCHOS.join() === '128,256,384,512,640,1024' && Object.keys(I.TIPOS).join() === 'webp,avif,jpg', 'solo tamaños y formatos de una lista fija');
    const r1 = [];
    await I.armar(Buffer.from('a'), 512, 'webp', falsoSharp(r1));
    ok(r1.join('|') === 'rotate|resize:512x512:contain:255255255|flatten:255|webp:78', 'cuadrada, completa (sin recortar), con fondo blanco y WebP');
    const r2 = [], r3 = [], r4 = [];
    await I.armar(Buffer.from('a'), 256, 'webp', falsoSharp(r2));
    await I.armar(Buffer.from('a'), 512, 'avif', falsoSharp(r3));
    await I.armar(Buffer.from('a'), 512, 'jpg', falsoSharp(r4));
    ok(/webp:72$/.test(r2.join('|')) && /avif:52$/.test(r3.join('|')) && /jpeg:80$/.test(r4.join('|')), 'las chicas más livianas; AVIF y JPG como alternativas');
    const lim = I.limitador(3, 1000);
    ok(lim('a', 1) && lim('a', 2) && lim('a', 3) && !lim('a', 4) && lim('b', 4) && lim('a', 1200), 'limita a quien pide demasiado (por minuto) sin afectar a los demás');
    const ix = E.leer('functions/index.js');
    const fn = ix.slice(ix.indexOf('exports.imagen = onRequest'), ix.indexOf('exports.catalogoPublico'));
    ok(/maxInstances: 5/.test(fn) && /res\.set\("Cache-Control",\s*"public, max-age=31536000, s-maxage=31536000, immutable"\);/.test(fn) && /res\.set\("Access-Control-Allow-Origin", "\*"\);/.test(fn) && /X-Content-Type-Options", "nosniff"/.test(fn), 'se guarda un año en la red de Firebase y en el celular, y sirve también para el 3D');
    ok(/\.file\("catalogo\/img\/" \+ r\.archivo\)\.download\(\)/.test(fn) && /if \(!r\) \{\s*corto\(\);\s*res\.status\(404\)/.test(fn) && /if \(!_imgLimite\(/.test(fn) && !/delete\(/.test(fn), 'solo lee fotos de la carpeta del catálogo y nunca borra nada');
    const fb = JSON.parse(E.leer('firebase.json'));
    ok(JSON.stringify(fb.hosting.rewrites) === JSON.stringify([{source: '/img/**', function: {functionId: 'imagen', region: 'us-central1'}}]), 'tu dominio /img/ lleva al servicio de fotos');
    const hs = fb.hosting.headers.map((h) => h.source);
    const ri = hs.indexOf('img/**'), ii = hs.findIndex((x) => x.startsWith('**/*.@(png'));
    ok(ri > ii && ii >= 0 && fb.hosting.headers[ri].headers[0].value === 'public, max-age=31536000, s-maxage=31536000, immutable', 'las fotos de /img se guardan un año (la regla va después de la de imágenes para ganarle)');
    const wf = E.leer('.github/workflows/firebase.yml');
    ok(wf.indexOf('Publicar el servidor') < wf.indexOf('Publicar la web'), 'al publicar, primero el servidor y después la web');
    ['index.html', 'formulario.html', 'seguimiento.html', 'tienda.html'].forEach((f) => ok(/img-src 'self' data: blob: https:\/\/total-tools-24ce8\.web\.app https:\/\/firebasestorage\.googleapis\.com/.test(E.leerReal(f)), f + ': permite las fotos del servicio (también desde la copia en GitHub Pages)'));
    const w = {document: {getElementById: () => null}, localStorage: {getItem: () => ''}};
    vm.runInNewContext(E.leerReal('cliente/tienda.js'), {window: w, Date, setTimeout, clearTimeout, URL, encodeURIComponent});
    const T = w.Tienda;
    const U = 'https://firebasestorage.googleapis.com/v0/b/total-tools-24ce8.firebasestorage.app/o/';
    ok(T.foto(U + 'catalogo%2Fimg%2FTAC061151-t.webp?alt=media&v=myc4y6rc', 512) === 'https://total-tools-24ce8.web.app/img/512/webp/TAC061151-t.webp?v=myc4y6rc' && T.foto(U + 'catalogo%2Fimg%2FPBCA12001-m-my819r0x.webp?alt=media', 256, 'avif') === 'https://total-tools-24ce8.web.app/img/256/avif/PBCA12001-m-my819r0x.webp', 'la tienda arma la dirección con la versión de la foto (si cambia, se ve la nueva)');
    ok(T.foto('https://malo.com/o/catalogo%2Fimg%2FX1-t.png', 256) === '' && T.foto(U + 'catalogo%2Ffichas%2FX.json?alt=media', 256) === '' && T.foto('', 256) === '', 'solo fotos de tu almacén');
    const h = T.imgHtml({t: U + 'catalogo%2Fimg%2FA1-t.png?alt=media&v=a1', m: U + 'catalogo%2Fimg%2FA1-m.png?alt=media&v=a1'}, 'td-img', '50vw', 'loading="lazy"');
    ok(/<source type="image\/avif" srcset="[^"]*\/img\/256\/avif\/A1-m\.png\?v=a1 256w/.test(h) && /\/img\/640\/webp\/A1-m\.png\?v=a1 640w"/.test(h) && /sizes="50vw"/.test(h) && /data-orig="https:\/\/firebasestorage[^"]*A1-t\.png/.test(h), 'cada pantalla elige su tamaño (AVIF o WebP) y guarda la original de respaldo');
    const src = E.leerReal('cliente/tienda.js');
    ok(/i\.setAttribute\('data-respaldo', '1'\);/.test(src) && /i\.src = i\.getAttribute\('data-orig'\);/.test(src), 'si el servicio falla, la foto se muestra igual desde el original');
  }
};
