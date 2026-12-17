'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function montar() {
  const btn = (i) => ({attrs: {'data-hoja': String(i)}, cls: new Set(i === 0 ? ['on'] : []), getAttribute(k) { return this.attrs[k]; },
    setAttribute(k, v) { this.attrs[k] = v; }, classList: null});
  const b0 = btn(0); const b1 = btn(1);
  [b0, b1].forEach((b) => { b.classList = {toggle: (c, on) => { if (on) b.cls.add(c); else b.cls.delete(c); }}; });
  const pista = {clientWidth: 360, scrollLeft: 0, ev: {}, addEventListener(t, f) { this.ev[t] = f; }, scrollTo(o) { this.scrollLeft = o.left; this.ultimo = o; }};
  const n = {textContent: ''};
  const puntos = {querySelectorAll: () => [b0, b1], querySelector: (s) => (/data-hoja="1"/.test(s) ? b1 : b0)};
  const raiz = {style: {props: {}, setProperty(k, v) { this.props[k] = v; }}};
  const tb = {getBoundingClientRect: () => ({height: 140})};
  const timers = [];
  const w = {addEventListener() {}, ResizeObserver: function (f) { this.observe = () => { w._ro = f; }; },
    document: {readyState: 'complete', documentElement: raiz, getElementById: (id) => ({dashPista: pista, dashPuntos: puntos, dashAtencionN: n})[id] || null,
      querySelector: () => tb}};
  vm.runInNewContext(E.leerReal('panel/pantalla/dash-desliza.js'), {window: w, setTimeout: (f) => timers.push(f), clearTimeout() {}});
  return {D: w.Dash, pista, b0, b1, n, raiz, timers, w};
}

module.exports = async ({bloque, ok}) => {
  bloque('Dashboard deslizable: Resumen y Requiere atención');
  {
    const m = montar();
    ok(m.raiz.style.props['--tb-h'] === '140px', 'mide la barra del buscador para que los grupos queden justo debajo');
    m.D.ir(1);
    ok(m.pista.scrollLeft === 360 && m.pista.ultimo.behavior === 'smooth' && m.D.actual() === 1, 'tocar «Atención» desliza a la segunda vista');
    ok(m.b1.cls.has('on') && m.b1.attrs['aria-current'] === 'true' && m.b0.attrs['aria-current'] === 'false', 'el punto activo se marca y se anuncia');
    m.D.ir(0, false);
    ok(m.pista.scrollLeft === 0 && m.pista.ultimo.behavior === 'auto', 'y vuelve; sin animación cuando no hace falta');
    m.pista.scrollLeft = 300;
    m.pista.ev.scroll();
    m.timers.forEach((f) => f());
    ok(m.D.actual() === 1 && m.b1.cls.has('on'), 'al deslizar con el dedo, los puntos siguen a la vista');
    ok(m.D.hojaDe(170, 360) === 0 && m.D.hojaDe(190, 360) === 1 && m.D.hojaDe(9999, 360) === 1 && m.D.hojaDe(-5, 360) === 0 && m.D.hojaDe(10, 0) === 0,
       'la vista se calcula por la mitad y nunca se sale de rango');
    let pd = false;
    m.pista.ev.keydown({key: 'ArrowLeft', preventDefault() { pd = true; }});
    ok(m.D.actual() === 0 && pd, 'con el teclado: flechas izquierda y derecha');
    m.pista.ev.keydown({key: 'ArrowRight', preventDefault() {}});
    ok(m.D.actual() === 1, '→ pasa a Atención');
    m.D.ir(5);
    ok(m.D.actual() === 0 && m.pista.scrollLeft === 0, 'una vista que no existe vuelve al Resumen');
    m.D.ir(0, false);
    m.D.actualizar(77, true, false);
    ok(m.n.textContent === '77' && m.b1.cls.has('urgente') && m.D.actual() === 0, 'el punto dice cuántos hay y se pinta urgente, sin moverse solo');
    m.D.actualizar(0, false, false);
    ok(m.n.textContent === '' && !m.b1.cls.has('urgente'), 'sin pendientes, sin número');
    m.D.actualizar(3, false, true);
    ok(m.D.actual() === 1, 'si se filtra por un pendiente, muestra Atención (para ver «Ver todo ✕»)');
  }

  bloque('Dashboard: piezas en su lugar');
  {
    const html = E.leerReal('index.html');
    const i = html.indexOf('id="dashPista"');
    ok(i > 0 && html.indexOf('id="statsArea"') > i && html.indexOf('id="atencionBox"') > html.indexOf('id="statsArea"'), 'Resumen primero, Atención después, en la misma pista');
    ok(/<section class="dash-hoja" id="dashHojaAtencion" aria-label="Requiere atención">/.test(html) && /tabindex="0" aria-label="Resumen y pendientes: desliza para cambiar"/.test(html),
       'cada vista con nombre; la pista se puede usar con teclado');
    ok(/onclick="Dash\.ir\(1\)">Atención <span id="dashAtencionN"><\/span><\/button>/.test(html), 'botón Atención con el número');
    const at = E.leerReal('panel/pantalla/atencion.js');
    ok(/global\.Dash\.actualizar\(t, grupos\.some\(function\(g\)\{ return g\.urgente; \}\), !!_activo\)/.test(at), 'Atención le avisa al dashboard cuántos hay');
    const css = E.leerReal('panel.css');
    ok(/\.dash-pista\{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;/.test(css) && /\.dash-hoja\{flex:0 0 100%;min-width:0;scroll-snap-align:start;scroll-snap-stop:always\}/.test(css),
       'se desliza de una vista a la vez');
    ok(/@media \(prefers-reduced-motion:reduce\)\{\.dash-pista\{scroll-behavior:auto\}\}/.test(css), 'respeta «reducir movimiento»');
    ok(/#page-envios \.toolbar\{position:sticky;top:calc\(var\(--hdr-h,60px\) \+ var\(--tabs-h,46px\)\);z-index:7;/.test(css), 'el buscador queda fijo bajo las pestañas');
    ok(/\.cgroup-hdr\{top:calc\(var\(--hdr-h,60px\) \+ var\(--tabs-h,46px\) \+ var\(--tb-h,0px\) \+ 12px\)\}/.test(css), 'y la cabecera de cada grupo justo debajo');
    const ay = E.leerReal('panel/pantalla/ayuda.js');
    ok(/<b>Desliza<\/b> el resumen/.test(ay) && /se quedan fijos arriba/.test(ay), 'la Ayuda lo explica');
  }
};
