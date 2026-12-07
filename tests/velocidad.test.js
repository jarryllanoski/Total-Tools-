'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function cargar() {
  const lista = E.leerReal('panel/pantalla/lista.js');
  const ctx = vm.createContext({});
  const trozo = lista.slice(lista.indexOf('const TANDA='), lista.indexOf('function render(){'));
  vm.runInContext('let _filt="",_advActive=false,_adv={};const _qrMove={on:false,shown:null};function $(){return null}\n' + trozo +
    ';this.api={TANDA,_tanda,_pieMas,_siluetas,_marcarNuevas,_firmaVista,set:(f)=>{_filt=f;}};', ctx);
  return ctx.api;
}

function area(ids) {
  const cards = ids.map((id) => ({id, cls: new Set(), getAttribute: () => id, classList: {add(c) { cards.find((x) => x.id === id).cls.add(c); }}}));
  return {cards, querySelectorAll: () => cards};
}

module.exports = async ({bloque, ok}) => {
  bloque('Lista por tandas de 50');
  {
    const A = cargar();
    const data = Array.from({length: 130}, (_, i) => ({id: 'p' + i}));
    const t = A._tanda(data, A.TANDA, '');
    ok(A.TANDA === 50 && t.mostrar.length === 50 && t.quedan === 80 && t.limite === 50, 'primero 50 tarjetas; el resto espera');
    const t2 = A._tanda(data, 100, '');
    ok(t2.mostrar.length === 100 && t2.quedan === 30, 'al bajar se suman 50 más');
    ok(A._tanda(data, 150, '').quedan === 0 && A._tanda(data, 150, '').mostrar.length === 130, 'al final no queda nada pendiente');
    const ir = A._tanda(data, 50, 'p77');
    ok(ir.mostrar.some((x) => x.id === 'p77') && ir.limite === 100, '⚠️ ir a un pedido que está más abajo: se carga hasta él');
    ok(A._tanda(data, 50, 'p49').limite === 50 && A._tanda(data, 50, 'p50').limite === 100 && A._tanda(data, 50, 'p50').mostrar.some((x) => x.id === 'p50') &&
       A._tanda(data, 50, 'p100').limite === 150, 'justo en el borde de la tanda: la tarjeta 51 también se carga');
    ok(A._tanda(data, 50, 'no-existe').limite === 50 && A._tanda(data, 0, '').limite === 50, 'un id que no está o un límite raro no rompen nada');
    ok(A._tanda([null, {id: 'a'}], 50, 'a').mostrar.length === 2, 'tolera huecos en la lista');
    ok(A._pieMas(0) === '' && /Ver 50 más · quedan 80/.test(A._pieMas(80)) && /Ver 3 más · quedan 3/.test(A._pieMas(3)), 'botón «Ver más» con lo que falta');
  }

  bloque('Al cambiar de filtro o búsqueda, la tanda vuelve a empezar');
  {
    const A = cargar();
    const f1 = A._firmaVista();
    A.set('ENVIADO');
    ok(A._firmaVista() !== f1, 'cada vista tiene su firma');
    const lista = E.leerReal('panel/pantalla/lista.js');
    ok(/if\(firma!==_firmaAnterior\)\{ _firmaAnterior=firma; _limite=TANDA; _pintadas=new Set\(\); \}/.test(lista), 'firma distinta: vuelve a 50');
    ok(/<div class="cgroup-cnt">\$\{totales\[courier\]\}<\/div>/.test(lista), 'el contador de cada courier sigue mostrando el total, no solo los pintados');
    ok(/_pieMas\(tanda\.quedan\) \+ _pieOcultos/.test(lista) && /_vigilarMas\(area\)/.test(lista) && /rootMargin:'600px 0px'/.test(lista), 'carga sola un poco antes de llegar al final');
  }

  bloque('Solo se animan las tarjetas nuevas');
  {
    const A = cargar();
    const a1 = area(['a', 'b']);
    A._marcarNuevas(a1);
    ok(a1.cards.every((c) => c.cls.size === 0), 'al abrir el panel no se anima todo de golpe');
    const a2 = area(['a', 'b', 'c']);
    A._marcarNuevas(a2);
    ok(a2.cards.find((c) => c.id === 'c').cls.has('entra') && !a2.cards.find((c) => c.id === 'a').cls.has('entra'), 'un pedido que llega: entra suave; los demás quietos');
    const a3 = area(['a', 'b', 'c']);
    A._marcarNuevas(a3);
    ok(a3.cards.every((c) => c.cls.size === 0), 'repintar lo mismo no vuelve a animar');
  }

  bloque('Siluetas mientras carga');
  {
    const A = cargar();
    ok(/role="status" aria-label="Cargando pedidos"/.test(A._siluetas()) && (A._siluetas().match(/class="silueta"/g) || []).length === 3, 'tres siluetas, anunciadas al lector de pantalla');
    const lista = E.leerReal('panel/pantalla/lista.js');
    ok(/!data\.length && !S\.shipments\.length && !window\._nubeLista && _esperaNube!=='vencida'/.test(lista), 'solo si todavía no llegó nada de la nube');
    ok(/_esperaNube='vencida'; render\(\);/.test(lista) && !/window\._nubeLista=true/.test(lista), '⚠️ si la nube tarda, a los 8 s deja de esperar sin tocar el estado de guardado');
  }

  bloque('Movimiento: suave, corto y solo transform y opacidad');
  {
    const css = E.leerReal('panel.css');
    const bloques = ['cardEntra', 'velo', 'siluetaLatido'].map((k) => (new RegExp('@keyframes ' + k + '\\{(.*)\\}\\n?').exec(css) || [, ''])[1]);
    ok(bloques.every((b) => b && !/(width|height|top|left|margin|padding)\s*:/.test(b)), 'las animaciones nuevas solo mueven transform y opacidad');
    ok(/\.card\.entra\{animation:cardEntra var\(--t-medio\)/.test(css) && /\.overlay\.open\{animation:velo var\(--t-medio\)/.test(css) && /animation:up var\(--t-lento\) var\(--curva-entra\)/.test(css),
       'duraciones de la paleta (120 a 300 ms)');
    ok(!/content-visibility/.test(css), '⚠️ sin content-visibility en las tarjetas: adivina el alto y «ir al pedido» terminaba en otra tarjeta (las tandas ya cuidan la velocidad)');
    ok(/prefers-reduced-motion: reduce\)\{\*\{transition-duration:\.01ms!important;animation-duration:\.01ms!important;animation-iteration-count:1!important\}/.test(css), 'con «reducir movimiento» se apaga todo');
  }
};
