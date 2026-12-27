'use strict';
const vm = require('vm');
const E = require('./_entorno.js');

function cargar(extra) {
  const w = Object.assign({document: {getElementById: () => null}, localStorage: {getItem: () => ''}}, extra || {});
  vm.runInNewContext(E.leerReal('panel/config/guias.js'), {window: w, Date, setTimeout, clearTimeout, URL});
  return {G: w.Guias, w};
}

module.exports = async ({bloque, ok}) => {
  const {G} = cargar();

  bloque('Guías: el texto se convierte en ficha (como la imagen de procedimiento)');
  {
    const f = G.parsear('# PROCEDIMIENTO\n## Cuando no llegó\n> Pasos a seguir\n1. Pedir video | Del paquete completo.\n2. Verificar | Revisar el «ticket».\n> Opciones\n[verde] Opción 1: Enviar | Sin costo; Flete al recibir\n[amarillo] Opción 2: Reembolso | Nota de crédito\n> Registrar\n- Proforma | Etiquetar NUEVO PEDIDO.\n! Ojo con esto\n@plantilla:pl-pedir-video\nTexto suelto');
    ok(f.titulo === 'PROCEDIMIENTO' && f.sub === 'Cuando no llegó', 'título y subtítulo');
    const tipos = f.bloques.map((b) => b.tipo).join(',');
    ok(tipos === 'seccion,pasos,seccion,opciones,seccion,registro,nota,plantilla,texto', 'secciones, pasos, opciones, registro, aviso, plantilla y texto: ' + tipos);
    ok(f.bloques[1].l.length === 2 && f.bloques[1].l[1].d === 'Revisar el «ticket».' && f.bloques[3].l[0].color === 'ficha-verde' && f.bloques[3].l[0].l.join('|') === 'Sin costo|Flete al recibir', 'cada paso con detalle; opciones con color y puntos');
    const h = G.fichaHtml(f, G.BASE.filter((x) => x.tipo === 'plantilla'));
    ok(/class="gf-tit">PROCEDIMIENTO/.test(h) && /class="gf-n">1<\/span>/.test(h) && /--c:var\(--ficha-verde\)/.test(h) && /data-copiarpl="pl-pedir-video"/.test(h) && /<b>«ticket»<\/b>/.test(h), 'se dibuja como ficha, con colores de la paleta y botón para copiar la plantilla');
    const malo = G.fichaHtml(G.parsear('# <img src=x onerror=alert(1)>\n1. <script>x</script> | "hola"'), []);
    ok(!/<img|<script/.test(malo), '⚠️ todo el texto se escapa (nadie puede meter código)');
    const tx = G.textoPlano(f);
    ok(/^\*PROCEDIMIENTO\*/.test(tx) && /1\. \*Pedir video\*: Del paquete completo\./.test(tx) && /• \*Opción 1: Enviar\*: Sin costo, Flete al recibir/.test(tx), 'también se copia como texto para WhatsApp (con negritas)');
  }

  bloque('Contenido inicial: procesos, casos y plantillas');
  {
    const pls = G.BASE.filter((x) => x.tipo === 'plantilla').map((x) => x.id);
    const guias = G.BASE.filter((x) => x.tipo === 'guia');
    ok(guias.length >= 10 && pls.length >= 8, guias.length + ' guías y ' + pls.length + ' plantillas listas para usar');
    const refs = guias.flatMap((g) => G.parsear(g.texto).bloques.filter((b) => b.tipo === 'plantilla').map((b) => b.id));
    ok(refs.length >= 5 && refs.every((r) => pls.indexOf(r) >= 0), 'cada guía que enlaza una plantilla, la enlaza a una que existe');
    ok(guias.every((g) => G.parsear(g.texto).bloques.some((b) => b.tipo === 'pasos')), 'todas las guías tienen pasos');
    const noLlego = G.BASE.find((x) => x.id === 'caso-no-llego');
    const fl = G.parsear(noLlego.texto);
    ok(fl.bloques.filter((b) => b.tipo === 'opciones')[0].l.length === 3 && fl.bloques.some((b) => b.tipo === 'registro'), '«No llegó su producto» trae las 3 opciones y el registro, como tu imagen');
    ok(G.BASE.every((x) => /^[a-z0-9-]+$/.test(x.id)) && new Set(G.BASE.map((x) => x.id)).size === G.BASE.length, 'cada una con un código único');
  }

  bloque('Plantillas: se llenan con los datos del pedido');
  {
    ok(G.llenar('Hola {nombre}, en {tienda}. {link}', null, 'TIENDA DEMO') === 'Hola [nombre], en TIENDA DEMO. [link]', 'sin pedido: deja [espacios] visibles para completar');
    const {G: G2} = cargar({fillVars: (t, s) => t.replace('{nombre}', s.name)});
    ok(G2.llenar('Hola {nombre} de {tienda}', {name: 'ANA DEMO'}, 'TIENDA DEMO') === 'Hola ANA DEMO de TIENDA DEMO', 'con pedido: usa los mismos datos que los mensajes de Configuración');
    const pl = G.BASE.find((x) => x.id === 'pl-recordar-recojo');
    ok(/\{clave\}/.test(pl.texto) && /\{orden\}/.test(pl.texto), 'la clave de recojo va solo en el mensaje (y solo sale si pagó, como el resto del panel)');
  }

  bloque('Tus cambios: editar, agregar, borrar y restaurar');
  {
    const base = [{id: 'a', tipo: 'guia', t: 'A', texto: '1. x'}, {id: 'b', tipo: 'guia', t: 'B', texto: '1. y'}];
    const l = G.combinar(base, [{id: 'a', t: 'A editada'}, {id: 'c', tipo: 'plantilla', t: 'C'}, {id: 'b', borrado: true}]);
    ok(l.map((x) => x.id).join() === 'a,c' && l[0].t === 'A editada' && l[0].editado && !l[1].base, 'editar una de base, agregar nuevas y ocultar las que borras');
    ok(G.limpiarItem({id: 'X Y!', t: 'a'.repeat(200), cat: 'Inventada', texto: 'z'}).id === 'xy' && G.limpiarItem({id: 'q', t: 'a'.repeat(200)}).t.length === 90 && G.limpiarItem({id: 'q', cat: 'Inventada'}).cat === 'Procesos', 'los datos se limpian antes de guardar');
    ok(G.limpiarItem({id: ''}) === null && G.limpiarItem({id: 'z', borrado: true}).borrado, 'sin código no se guarda; borrar queda marcado');
  }

  bloque('Toby: entiende como hablas (sin IA, sin internet)');
  {
    const ind = G.indexar(G.BASE);
    const top = (q) => (G.buscar(q, ind, 3)[0] || {}).id;
    ok(top('cliente dice que no llegó su pedido') === 'caso-no-llego', '«cliente dice que no llegó su pedido» → la guía del caso');
    ok(top('el producto vino roto') === 'caso-danado', 'sinónimos: «vino roto» → producto dañado');
    ok(top('como saco el ticket de shalom') === 'pr-shalom' || top('como saco el ticket de shalom') === 'caso-vencio-24h', '«cómo saco el ticket de shalom» → Shalom');
    ok(top('invnetario') === 'pr-inventario', 'errores de tipeo: «invnetario» → inventario');
    ok(top('watsap demora') === 'pl-demora', 'escrito como sale: «watsap demora» → plantilla de demora');
    ok(G.buscar('extraviado', ind, 3).some((d) => d.id === 'caso-no-llego'), 'sinónimos: «extraviado» también encuentra «no llegó»');
    ok(top('recojo agencia pago') === 'caso-no-recoge' && top('cliente no recoge clave') === 'caso-no-recoge', 'gana la que tiene todas tus palabras');
    ok(G.buscar('xyz qwerty', ind).length === 0, 'si no sabe, no inventa (y lo anota como pregunta sin respuesta)');
    ok(G.distancia('garantia', 'garnatia') <= 2 && G.distancia('ticket', 'tiket') === 1, 'tolera letras cambiadas');
    const src = E.leerReal('panel/config/guias.js');
    ok(/anotarSinRespuesta\(t\);/.test(src) && /appendMissingElements/.test(src) && /contarUso\(r\[0\]\.id\)/.test(src) && /🔥 Lo más consultado por el equipo/.test(src), 'aprende: guarda lo que no supo responder y muestra lo más consultado por el equipo');
    ok(/Ayuda\.docs = function\(\)\{ return DOCS; \};/.test(E.leerReal('panel/pantalla/ayuda.js')) && /global\.Ayuda && global\.Ayuda\.docs/.test(src), 'también busca en la Ayuda de cada pantalla');
  }

  bloque('Toby siempre visible y sin estorbar');
  {
    const fl = E.leerReal('panel/pantalla/toby-flota.js');
    ok(/id = 'tobyBtn'/.test(fl) && /aria-label', 'Preguntar a Toby, el asistente'/.test(fl) && /toby\.webp/.test(fl), 'botón con la cara de Toby y nombre accesible');
    ok(/pointermove/.test(fl) && /o\.x = r\.left < innerWidth \/ 2 \? 4 : innerWidth - r\.width - 4/.test(fl), 'se arrastra y se pega al borde que elijas (se recuerda)');
    ok(/minimizar: function\(si\)/.test(fl) && /\.toby-flota\.min\{/.test(fl), 'se puede minimizar a un punto pequeño');
    ok(/if\(tip !== hoy && !st\.min\)/.test(fl) && /setTimeout\(function\(\)\{ t\.remove\(\); \}, 9000\)/.test(fl), 'un consejo al día como máximo, que se va solo');
    ok(/prefers-reduced-motion/.test(fl), 'respeta «reducir movimiento»');
    ok(/sc\.src = 'panel\/pantalla\/toby-flota\.js\?v=\d+'/.test(E.leerReal('panel/pantalla/ayuda-puerta.js')) && E.leerReal('index.html').indexOf('toby-flota.js') < 0, 'carga después de abrir el panel (no lo hace más lento)');
    ok(/onclick="Shalom\.modulo\('guias'\)\.then\(function\(\)\{Guias\.abrir\(\)\}/.test(E.leerReal('index.html')), 'botón 📕 Guías, casos y plantillas arriba del Centro de recursos');
  }
};
