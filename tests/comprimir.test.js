'use strict';
const zlib = require('zlib');
const E = require('./_entorno.js');
const Z = require('../functions/comprimir.js');

module.exports = async ({bloque, ok}) => {
  bloque('El catálogo público viaja comprimido');
  {
    ok(Z.elegir('gzip, deflate, br') === 'br' && Z.elegir('gzip, deflate') === 'gzip' && Z.elegir('') === '' && Z.elegir(undefined) === '' && Z.elegir('identity') === '', 'elige brotli, si no gzip, si no nada');
    ok(Z.elegir('br;q=0, gzip') === 'gzip' && Z.elegir('gzip;q=0') === '' && Z.elegir('BR') === 'br' && Z.elegir('xbr, gzipx') === '', 'respeta «no quiero» (q=0) y no se confunde con nombres parecidos');
    const datos = JSON.stringify({p: Array.from({length: 800}, (_, i) => ({c: 'ZZ' + i, n: 'Producto de prueba número ' + i, k: 'otros'}))});
    const memo = {cuerpo: datos};
    const br = Z.servir(memo, 'gzip, br');
    ok(br.tipo === 'br' && zlib.brotliDecompressSync(br.cuerpo).toString('utf8') === datos && br.cuerpo.length < datos.length / 4, 'brotli: llega idéntico y mucho más liviano (' + Math.round(datos.length / 1024) + ' KB → ' + Math.round(br.cuerpo.length / 1024) + ' KB)');
    const gz = Z.servir(memo, 'gzip');
    ok(gz.tipo === 'gzip' && zlib.gunzipSync(gz.cuerpo).toString('utf8') === datos, 'gzip: llega idéntico');
    ok(Z.servir(memo, '').cuerpo === datos && Z.servir(memo, '').tipo === '', 'sin compresión, el texto tal cual');
    const antes = memo.br;
    ok(Z.servir(memo, 'br').cuerpo === antes, 'se comprime una sola vez mientras el catálogo no cambie');
    const ix = E.leer('functions/index.js');
    const tramo = ix.slice(ix.indexOf('exports.catalogoPublico'), ix.indexOf('const _salaEstado'));
    ok(/res\.set\("Vary", "Accept-Encoding"\);/.test(tramo) && /comprimir\.servir\(memo, req\.headers\["accept-encoding"\]\)/.test(tramo) && /if \(envio\.tipo\) res\.set\("Content-Encoding", envio\.tipo\);/.test(tramo), 'el servidor avisa cómo va comprimido y que depende del navegador');
    ok(/memo = \{t: ahora, cuerpo: _conEstrellas\(/.test(tramo), 'cada minuto se arma de nuevo (y se vuelve a comprimir) sin leer por cada visita');
  }
};
