'use strict';
const E = require('./_entorno.js');

module.exports = async ({bloque, ok}) => {
  bloque('Panel: blanco solo sobre fondos de color (se lee en los dos temas)');
  {
    const n = E.leerReal('panel/pedidos/notify.js');
    const a = E.leerReal('panel/pedidos/actividad-campana.js');
    ok(!/background:var\(--borde-fuerte\);color:var\(--sobre-accion\)/.test(n + a) && /background:var\(--accion\);color:var\(--sobre-accion\);font-size:9px/.test(n) && /background:var\(--accion\);color:var\(--sobre-accion\);font-size:9px/.test(a),
       '⚠️ el número de las campanas: teal con blanco (en claro era blanco sobre gris claro)');
    ok(/\.act-item\.nuevo \.act-title \{ color:var\(--texto\); \}/.test(a), '⚠️ actividad nueva: título con el color del texto (en claro era blanco sobre blanco)');
    const p = E.leerReal('panel/config/proveedores.js');
    ok(/background:\$\{it\.done\?'var\(--accion\)':'transparent'\}/.test(p), 'el visto de proveedores, sobre teal oscuro');
    const css = E.leerReal('panel.css');
    ok(!/#[0-9a-fA-F]{3,6}\b/.test(css), 'panel.css sin colores escritos a mano');
    ok(!/linear-gradient\(135deg,var/.test(css + E.modulosPanel().map(E.leerReal).join('\n')), 'botones planos con el teal de la marca, sin degradados viejos');
    ok(/\.toast\{[^}]*white-space:normal;width:max-content;max-width:min\(440px,calc\(100vw - 32px\)\)/.test(css), '⚠️ avisos largos hacen salto de línea en el celular, no se salen de la pantalla');
    ok(/\.rec-wa\{background:var\(--wa\)\}/.test(css) && /--wa:#1f883d/.test(E.leerReal('panel/pantalla/tema.css')), 'un solo verde de WhatsApp en la paleta');
  }
  bloque('Seguimiento del cliente: claro y con los colores de Total');
  {
    const css = E.leerReal('cliente/cliente.css');
    ok(/body\.seg #tt-narr \.bub\{background:var\(--card\);color:var\(--text\);border-color:var\(--bd\)/.test(css) && /body\.seg #tt-narr \.bub:after\{border-right-color:var\(--card\)\}/.test(css),
       'la burbuja del asistente en blanco, no azul oscuro sobre la página clara');
    ok(/body\.seg #tt-narr \.bub \.who\{color:var\(--marca\)\}/.test(css), 'el nombre del asistente en teal');
    const l = E.leerReal('loading-screen.js');
    ok(/#ttl-brand-name\{[^}]*color:#3cc4c8/.test(l) && /#ttl-pct\{[^}]*color:#3cc4c8/.test(l) && /#ttl-bar\{[^}]*linear-gradient\(90deg,#02787c,#3cc4c8\)/.test(l), 'la pantalla de carga con la barra y la marca en teal, no naranja');
  }
};
