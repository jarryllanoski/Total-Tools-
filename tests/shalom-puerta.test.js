/**
 * tests/shalom-puerta.test.js — la puerta del servidor hacia Shalom
 * ==================================================================
 * `functions/shalomPuerta.js` es un módulo de Node normal, así que se prueba
 * directo: sin navegador, sin emulador y sin gastar una sola llamada del plan.
 *
 * Lo que se cuida aquí son las tres cosas que ya costaron caro una vez:
 *   · que la clave no salga NUNCA hacia el navegador, ni dentro de un error;
 *   · que solo se pueda pedir lo que está en la lista blanca;
 *   · que nunca se declare éxito sin dato real (el éxito falso ocultó días
 *     de fallo).
 */
'use strict';
const path = require('path');
const E = require('./_entorno.js');
const P = require(path.join(__dirname, '..', 'functions', 'shalomPuerta.js'));

/* Un `fetch` de mentira. Guarda con qué se le llamó y responde a voluntad. */
function conFetch(respuesta) {
  const visto = {llamadas: 0, url: null, opciones: null};
  const antes = global.fetch;
  global.fetch = async (url, opciones) => {
    visto.llamadas++; visto.url = url; visto.opciones = opciones;
    if (typeof respuesta === 'function') return respuesta();
    return respuesta;
  };
  visto.restaurar = () => { global.fetch = antes; };
  return visto;
}
const resp = (status, cuerpo) => ({
  ok: status >= 200 && status < 300,
  status,
  text: async () => (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo))
});

module.exports = async ({bloque, ok}) => {

  bloque('La sesion de Shalom Pro: medible, y sin que una contraseña pase por el navegador');

  {
    /* ⚠️ EL MOTIVO POR EL QUE ESTO SE HACE AHORA Y NO DESPUES.
       `POST /instances/login` pide usuario y contraseña de Shalom Pro, y el
       cuerpo de una operacion llega DEL NAVEGADOR (`paso.datos` en
       functions/index.js). Sin una reja, el camino "la contraseña viaja por
       el panel" existiria aunque hoy nadie lo use — y los caminos que
       existen se acaban usando.

       `cuerpoCampos` es la misma idea que `pedidoPublico.CAMPOS` y que
       `ORDER_FIELDS`: lista blanca. Lo que no esta declarado no sale. Para
       `login` la lista esta VACIA a proposito: el navegador no puede mandar
       NADA. Las credenciales las pondra el servidor desde Secret Manager. */
    /* ⚠️ LA REJA CAMBIO DE SITIO, Y A UNO MEJOR (3/10/2026).
       Antes era `soloMedir` + `cuerpoCampos: []`: el navegador SI alcanzaba
       la operacion, y lo que la protegia era que el cuerpo se vaciaba. Ahora
       que el login se usa de verdad, es `soloServidor`: la barrera lo corta
       ANTES de mirar el cuerpo, asi que el navegador no la alcanza siquiera.

       Mas estricto, no menos. Y lo que se prueba abajo ya no es el filtrado
       del cuerpo —eso ni se ejecuta— sino LA PUERTA REAL, que es por donde
       entra todo lo que viene de fuera. */
    ok(P.PERMITIDAS.instanceLogin &&
       P.PERMITIDAS.instanceLogin.soloServidor === true,
       '`instanceLogin` es solo-servidor: el navegador no la alcanza');
    ok(P.PERMITIDAS.instanceCrear &&
       P.PERMITIDAS.instanceCrear.soloServidor === true,
       'y crear instancias tambien: con 900 slots, un creador al alcance de ' +
       'la consola llena la cuenta de instancias sueltas');
  }

  {
    /* ⚠️ DE COMPORTAMIENTO, Y POR LA PUERTA REAL. `barreras()` es el unico
       sitio por el que entra lo que manda el navegador (functions/index.js).
       Si alguien pega credenciales en la consola, tienen que morir AHI —
       antes de que exista ninguna peticion a Shalom. */
    const sesionOk = {uid: 'u1', correo: 'jarryllanoski@gmail.com'};
    const intento = P.barreras({
      sesion: sesionOk, admins: ['jarryllanoski@gmail.com'], encendida: true,
      cuerpo: {op: 'instanceLogin', datos: {instanceId: 'abc',
        username: 'jarry@totaltools', password: 'laQueSea123'}}
    });
    ok(intento.ok !== true,
       'mandar credenciales desde el navegador NO pasa la puerta');
    ok(JSON.stringify(intento).indexOf('laQueSea123') < 0,
       'y la contraseña no viaja ni dentro del rechazo');

    // Ni disfrazado de diagnostico, que es como se colo `register` una vez.
    const medir = P.barreras({
      sesion: sesionOk, admins: ['jarryllanoski@gmail.com'], encendida: true,
      cuerpo: {op: 'esquema', de: 'instanceLogin', datos: {password: 'x'}}
    });
    ok(medir.ok !== true, 'ni llamandolo "medir"');

    const crear = P.barreras({
      sesion: sesionOk, admins: ['jarryllanoski@gmail.com'], encendida: true,
      cuerpo: {op: 'instanceCrear', datos: {name: 'La que me apetezca'}}
    });
    ok(crear.ok !== true,
       'y nadie crea una instancia con el nombre que quiera desde la consola');
  }

  {
    const f = conFetch(resp(200, {isLoggedIn: true}));
    await P.llamar('instanceMe', 'sk_clave', {
      instanceId: 'inst-123', password: 'secreta', loQueSea: 1
    });
    f.restaurar();
    ok(f.opciones.method === 'GET' && !f.opciones.body,
       '`/instance/me` es GET: no lleva cuerpo');
    ok(f.url === P.BASE + '/instance/me?instanceId=inst-123',
       'el instanceId va en la URL, y NADA MAS — salió: ' + f.url);
  }

  {
    const f = conFetch(resp(200, {}));
    await P.llamar('track', 'sk_clave',
        {orderNumber: '97698639', orderCode: 'MCHN', instanceId: 'x', extra: 1});
    const cuerpo = JSON.parse(f.opciones.body);
    f.restaurar();
    ok(cuerpo.numero === '97698639' && cuerpo.codigo === 'MCHN' && Object.keys(cuerpo).length === 2,
       'track traduce a numero/codigo (API nueva) y no manda nada más — salió: ' + Object.keys(cuerpo).join(','));
  }

  {
    /* ⚠️ `POST /instances/logout` NO ESTA, Y ES DELIBERADO.
       Su documentacion: "borra la sesion Y LAS CREDENCIALES GUARDADAS -> se
       acaba el auto-login". Y dos lineas antes, sobre el 401 por sesion
       caida: "ese es el fallo mas repetido de esta API".
       Un boton cuyo unico efecto es recrear el fallo mas comun de la API
       tiene valor negativo. Si algun dia entra, que sea una decision y no un
       descuido — por eso esta prueba. */
    ok(!P.PERMITIDAS.instanceLogout,
       'logout NO esta en la puerta: borraria las credenciales y mataria el ' +
       'auto-login, que es el fallo mas repetido de esta API');
    const r = await P.llamar('instanceLogout', 'sk_clave', {});
    ok(r.ok === false && r.motivo === 'NO_PERMITIDO',
       'y pedirlo se rechaza, no se intenta');
  }

  {
    /* ⚠️ `POST /instances` (CREAR) ESTABA EXCLUIDO, y el motivo escrito era
       «ya hay una, y crear otra devuelve 403 por limite». Ese motivo se
       murio el 3/10/2026: el plan paso de 1 instancia a 900 y el 403 ya no
       llega. El limite era lo que protegia, no una decision nuestra.

       Ahora existe, pero `soloServidor`: el navegador no la alcanza, y la
       orquestacion solo crea si no habia ninguna con el correo declarado.
       «Una sola vez» por construccion, no por confianza. */
    ok(P.PERMITIDAS.instanceCrear &&
       P.PERMITIDAS.instanceCrear.soloServidor === true,
       'crear instancias existe, pero fuera del alcance del navegador');
    ok(!P.PERMITIDAS.instanceBorrar && !P.PERMITIDAS.instanceLogout,
       'borrar y cerrar sesion siguen SIN estar: su doc dice que el logout ' +
       'borra las credenciales guardadas y se acaba el auto-login, que es ' +
       'justo lo contrario de lo que el dueño pidio');
  }

  {
    /* soloMedir de verdad: se puede MIRAR la forma, no USAR la operacion. */
    const f = conFetch(resp(400, {error: 'x'}));
    const r = await P.llamar('instanceLogin', 'sk_clave', {});
    f.restaurar();
    ok(f.llamadas === 1, 'llamar() si deja medir (es lo que usa `esquema`)');
    /* `instanceStatus` ya tiene traductor (S2), asi que el ejemplo de
       soloMedir es ahora `instanceLogin`, que sigue sin el. */
    const t = P.traducir('instanceLogin', {ok: true});
    ok(t && t.ok === false && t.motivo === 'SIN_TRADUCTOR',
       'una operacion en soloMedir responde SIN_TRADUCTOR, no un ' +
       'a-medio-entender');
  }


  bloque('La clave no sale de aquí ni dentro de un error');

  ok(P.sanear('falló con sk_live_ABCdef123456 dentro') ===
     'falló con sk_*** dentro', 'una clave en un texto se tapa antes de salir');
  ok(P.sanear('dos: sk_aaaaaaaa y sk_bbbbbbbb').indexOf('sk_aaaa') < 0 &&
     P.sanear('dos: sk_aaaaaaaa y sk_bbbbbbbb').indexOf('sk_bbbb') < 0,
     'todas, no solo la primera');
  ok(P.sanear(null) === '' && P.sanear(undefined) === '',
     'y no revienta con lo que no es texto');
  ok(P.sanear('x'.repeat(5000)).length <= 300,
     'los textos larguísimos se recortan: un volcado entero no ayuda a nadie');

  {
    const f = conFetch(resp(403, {message: 'clave sk_live_SECRETA123 vencida'}));
    const r = await P.llamar('validate', 'sk_live_SECRETA123');
    f.restaurar();
    ok(r.detalle.indexOf('sk_live_SECRETA123') < 0,
       'si Shalom devolviera la clave en su mensaje de error, tampoco sale');
  }

  bloque('Instancias de la API nueva: varias, una o ninguna');

  {
    const r = P.traducirInstancias({instances: [
      {instanceId: 'd14b120a', name: 'Total', username: 'Totaltools@gmail.com', isLoggedIn: true},
      {instanceId: '29bf1b07', name: 'Otra', username: 'otra@ejemplo.pe', isLoggedIn: true}
    ]});
    ok(r.ok === false && r.motivo === 'VARIAS_INSTANCIAS', 'con dos, no se elige por nadie');
    ok(r.instancias.length === 2 && r.instancias[0].id === 'd14b120a' && r.instancias[0].usuario === 'Totaltools@gmail.com' &&
       r.instancias[0].conectada === true, 'pero entrega la lista con id, nombre, correo y estado');
    ok(!('isLoggedIn' in r.instancias[0]) && !('name' in r.instancias[0]), 'en el vocabulario del panel');
  }

  {
    const formas = [
      {instances: [{id: 'i1', name: 'Total', username: 'a@b', isLoggedIn: true}]},
      {data: [{instance_id: 'i1', name: 'Total', email: 'a@b', loggedIn: true}]},
      [{instanceId: 'i1', nombre: 'Total', usuario: 'a@b', status: 'LOGGED_IN'}],
      {success: true, data: {instances: [{instanceId: 'i1', name: 'Total', username: 'a@b', session: {active: true}}]}},
    ];
    formas.forEach((f) => {
      const r = P.traducirInstancias(f);
      ok(r.ok === true && r.sesion.id === 'i1' && r.sesion.usuario === 'a@b' && r.sesion.conectada === true,
         'la lista se entiende aunque cambien los nombres de los campos: ' + JSON.stringify(f).slice(0, 70));
    });
    ok(P.traducirInstancias({instances: [{instanceId: 'i1', status: 'LOGGED_OUT'}]}).sesion.conectada === false &&
       P.traducirInstancias({instances: [{instanceId: 'i1', status: 'inactive'}]}).sesion.conectada === false &&
       P.traducirInstancias({instances: [{instanceId: 'i1'}]}).sesion.conectada === false,
       '⚠️ sin una señal clara de sesión viva, NO se da por conectada');
  }

  {
    const r = P.traducirInstancias({instances: []});
    ok(r.ok === false && r.motivo === 'SIN_INSTANCIA' && Array.isArray(r.instancias) && r.instancias.length === 0,
       'sin ninguna: se dice, con la lista vacía (no ausente)');
    ['', null, {instances: 'nada'}, {x: 1}].forEach((malo) => {
      ok(P.traducirInstancias(malo).motivo === 'FORMATO_DESCONOCIDO', 'lo que no es una lista no se adivina: ' + JSON.stringify(malo));
    });
    ok(P.traducirInstancias({instances: [null, {name: 'sin id'}]}).motivo === 'SIN_INSTANCIA', 'filas sin id no cuentan');
  }

  bloque('/instance/me: la sesión viva o caída, sin adivinar');

  {
    const vivas = [{isLoggedIn: true}, {loggedIn: true, username: 'a@b'}, {data: {logged_in: true}},
      {instance: {status: 'active', username: 'a@b'}}, {success: true, session: {active: true}}];
    vivas.forEach((x) => ok(P.traducirInstanceMe(x).ok === true && P.traducirInstanceMe(x).sesion.conectada === true,
      'viva: ' + JSON.stringify(x)));
    const caidas = [{isLoggedIn: false}, {status: 'LOGGED_OUT'}, {data: {status: 'expired'}}, {session: {active: false}}];
    caidas.forEach((x) => ok(P.traducirInstanceMe(x).ok === true && P.traducirInstanceMe(x).sesion.conectada === false,
      'caída: ' + JSON.stringify(x)));
    ok(P.traducirInstanceMe({instance: {isLoggedIn: true, username: 'a@b'}}).sesion.usuario === 'a@b', 'trae el correo cuando viene');
    ['', null, [], {isLoggedIn: 'si'}, {success: true}, {message: 'ok'}].forEach((malo) => {
      ok(P.traducirInstanceMe(malo).motivo === 'FORMATO_DESCONOCIDO', '⚠️ sin señal de sesión no se afirma nada: ' + JSON.stringify(malo));
    });
    const a = P.traducirInstancias({instances: [{id: 'i1', name: 'n', username: 'u', isLoggedIn: true}]});
    const b = P.traducirInstanceMe({isLoggedIn: true, username: 'u'});
    ok(Object.keys(a.sesion).sort().join() === Object.keys(b.sesion).sort().join(), 'las dos fuentes hablan con los mismos campos');
  }

  bloque('Una instancia ajena o borrada NO es una clave bloqueada');

  {
    ok(P.motivoDeHttp(403, 'Invalid API Key or instance access') === 'SIN_INSTANCIA_VALIDA' &&
       P.motivoDeHttp(404, 'Instancia no encontrada') === 'SIN_INSTANCIA_VALIDA',
       'un 403 o 404 que habla de la instancia dice SIN_INSTANCIA_VALIDA (con la clave nueva, la vieja no existe)');
    ok(P.motivoDeHttp(403, 'Forbidden') === 'BLOQUEADO' && P.motivoDeHttp(404, 'Not found') === 'NO_ENCONTRADO' &&
       P.motivoDeHttp(401, 'instance') === 'BLOQUEADO', 'los demás siguen igual');
    const f = conFetch(resp(404, {detail: 'x', message: 'Instancia no encontrada'}));
    const r = await P.llamar('instanceMe', 'sk_clave', {instanceId: 'vieja-123'});
    f.restaurar();
    ok(r.ok === false && r.motivo === 'SIN_INSTANCIA_VALIDA', 'y llega así hasta la cuenta, que se reconecta sola — salió: ' + r.motivo);
  }

  bloque('`register` NO es alcanzable desde el navegador, ni para medir');

  {
    /* ⚠️ EL RIESGO QUE ESTO CIERRA, y no es teorico.
       `POST /account/register` CREA UN ENVIO DE VERDAD, se paga y no se
       puede anular. Si estuviera en la puerta como las demas, bastaria con
       {op:"esquema", de:"register", datos:{…cuerpo completo…}} desde la
       consola del navegador para crear un envio — "medir" lo habria
       registrado. Medir tiene que ser gratis SIEMPRE.

       Por eso `soloServidor`: la barrera lo corta ANTES de mirar si es
       diagnostico. Solo lo llama la orquestacion del servidor, que lee el
       pedido de Firestore y arma el cuerpo ella misma. */
    ok(P.PERMITIDAS.register && P.PERMITIDAS.register.soloServidor === true,
       '`register` esta marcado solo-servidor');

    const comoOperacion = await P.barreras({
      metodo: 'POST', authorization: 'Bearer t',
      cuerpo: {op: 'register', datos: {instanceId: 'x'}}
    }, {verificar: async () => ({email: 'jarryllanoski@gmail.com',
      email_verified: true}), admins: ['jarryllanoski@gmail.com']});
    ok(comoOperacion.corte && comoOperacion.corte.motivo === 'NO_PERMITIDO',
       'pedirlo como operacion se corta');

    const comoEsquema = await P.barreras({
      metodo: 'POST', authorization: 'Bearer t',
      cuerpo: {op: 'esquema', de: 'register', datos: {instanceId: 'x'}}
    }, {verificar: async () => ({email: 'jarryllanoski@gmail.com',
      email_verified: true}), admins: ['jarryllanoski@gmail.com']});
    ok(comoEsquema.corte && comoEsquema.corte.motivo === 'NO_PERMITIDO',
       'y MEDIRLO tambien: medir no puede costar un envio');
  }

  {
    /* La orquestacion si pasa — pero es otra cosa: no reenvia un cuerpo del
       navegador, lee el pedido de Firestore y lo arma ella. */
    const r = await P.barreras({
      metodo: 'POST', authorization: 'Bearer t',
      cuerpo: {op: 'registrarEnvio', datos: {pedidoId: 'id_1'}}
    }, {verificar: async () => ({email: 'jarryllanoski@gmail.com',
      email_verified: true}), admins: ['jarryllanoski@gmail.com']});
    ok(!r.corte && r.orquestar === 'registrarEnvio',
       'la orquestacion pasa la barrera y se enruta aparte');
    ok(r.datos && r.datos.pedidoId === 'id_1',
       'y lleva el id del pedido, que es LO UNICO que manda el navegador');
  }

  {
    /* Y sigue exigiendo sesion y administrador, como todo lo demas. */
    const sinSesion = await P.barreras({
      metodo: 'POST', authorization: '', cuerpo: {op: 'registrarEnvio'}
    }, {verificar: async () => ({}), admins: ['x@y.com']});
    ok(sinSesion.corte && sinSesion.corte.motivo === 'SIN_SESION',
       'sin sesion no se registra nada');
    const noAdmin = await P.barreras({
      metodo: 'POST', authorization: 'Bearer t', cuerpo: {op: 'registrarEnvio'}
    }, {verificar: async () => ({email: 'otro@x.com', email_verified: true}),
      admins: ['jarryllanoski@gmail.com']});
    ok(noAdmin.corte && noAdmin.corte.motivo === 'SIN_PERMISO',
       'y sin ser administrador, tampoco');
  }

  {
    /* El cuerpo que SI sale cuando lo arma el servidor. */
    const f = conFetch(resp(200, {guia: '98014733'}));
    await P.llamar('register', 'sk_clave', {
      instanceId: 'i', origen: 576, destino: 499, documento: '73483547',
      name: 'JARLYN', firstname: 'LLANOS', lastname: 'ARTEAGA',
      phone: '918642656', content: 'PAQUETE S', cantidad: 1, clave: '5773',
      declaracion_jurada: '', loQueSea: 'basura'
    });
    const c = JSON.parse(f.opciones.body);
    f.restaurar();
    ok(c.destino === 499 && typeof c.destino === 'number',
       'el ter_id viaja como NUMERO: un numero no lleva cero delante, y un ' +
       'cero delante significa AEREO en esta API');
    ok(c.clave === '5773', 'la clave de recojo viaja');
    ok(!('loQueSea' in c),
       'y lo que no esta declarado se cae, aunque lo arme el servidor');
  }

  bloque('Solo se puede pedir lo de la lista blanca');

  {
    const f = conFetch(resp(200, {valid: true}));
    const r = await P.llamar('instances/logout', 'k');
    f.restaurar();
    ok(r.ok === false && r.motivo === 'NO_PERMITIDO', 'lo que no está, no se pide');
    ok(f.llamadas === 0, 'y ni siquiera se llama a Shalom: no es un proxy ciego');
  }
  /* Lo que hay que vigilar NO es el nombre, es el MÉTODO. `GET /instances`
     solo lista; `DELETE /instances` borra la instancia y mata el auto-login.
     Son la misma palabra y cosas opuestas: una lista de nombres prohibidos
     habría dejado pasar el peligroso o —como pasó— bloqueado el inofensivo. */
  {
    const claves = Object.keys(P.PERMITIDAS);
    const metodos = claves.map((k) => P.PERMITIDAS[k].metodo);
    const rutas = claves.map((k) => P.PERMITIDAS[k].ruta);
    const otros = claves.filter((k) => P.PERMITIDAS[k].metodo !== 'GET' && P.PERMITIDAS[k].metodo !== 'POST');
    const bp = P.PERMITIDAS.borrarPendiente || {};
    const av = P.PERMITIDAS.avisosConfigurar || {};
    ok(otros.join() === 'borrarPendiente,avisosConfigurar', 'solo dos operaciones que no son GET ni POST');
    ok(bp.metodo === 'DELETE' && bp.ruta === '/account/pending-shipments' &&
       bp.soloServidor === true && JSON.stringify(bp.cuerpoCampos) === '["instanceId","guia"]',
       'un solo DELETE: el del envio pendiente vencido, solo del servidor y solo con instanceId y guia (nada de instancias ni sesiones)');
    ok(av.metodo === 'PUT' && av.ruta === '/webhooks' && av.soloServidor === true &&
       JSON.stringify(av.cuerpoCampos) === '["url","rotateSecret"]',
       'un solo PUT: configurar el webhook, solo del servidor (el navegador no lo alcanza)');
    ok(rutas.every((r) => !/logout/i.test(r)), 'nada que cierre la sesion');
    ok(claves.filter((k) => /subscriptions|webhooks/i.test(P.PERMITIDAS[k].ruta)).every((k) => P.PERMITIDAS[k].soloServidor === true),
       'webhooks y suscripciones: solo el servidor');

    /* ⚠️ `login` SALIÓ DE LA LISTA NEGRA DE NOMBRES, Y NO ES UN AFLOJE.
       Prohibirlo por el nombre decía "aquí no entra una contraseña". Pero el
       dueño necesita el login, así que prohibirlo por nombre solo habría
       obligado a borrar esta línea el día que hiciera falta — y borrar una
       reja es más fácil que razonarla.
       Se cambia por la condición que de verdad importaba todo el tiempo:
       puede existir, pero el NAVEGADOR NO PUEDE MANDARLE NADA. Las
       credenciales las pone el servidor desde Secret Manager. Esto es más
       estricto que el nombre, no menos: cubre también cualquier ruta futura
       que pida credenciales aunque no se llame "login". */
    claves.filter((k) => /login|password|credencial/i.test(
        k + ' ' + P.PERMITIDAS[k].ruta)).forEach((k) => {
      const d = P.PERMITIDAS[k];
      const cc = d.cuerpoCampos;
      /* ⚠️ DOS FORMAS DE CUMPLIRLO, Y LA CONDICION ES LA MISMA: el navegador
         no puede poner nada ahí dentro.
           · `cuerpoCampos: []`  → alcanza la operación, pero el cuerpo se
             vacía. Es lo que valía mientras el login era solo un hueco.
           · `soloServidor`      → ni siquiera la alcanza. Más estricto.
         Lo que NO se admite es una ruta de credenciales que acepte campos
         del navegador, se llame como se llame. */
      ok(d.soloServidor === true || (Array.isArray(cc) && cc.length === 0),
         k + ': una ruta de credenciales, o es solo-servidor, o tiene la ' +
         'lista de campos vacía — el navegador nunca pone nada ahí');
    });
    ok(!P.PERMITIDAS['instances/logout'] && !P.PERMITIDAS['webhooks'] &&
       !P.PERMITIDAS['tracking/subscriptions'],
       'y los destructivos siguen fuera por su nombre también');
  }
  {
    /* ⚠️ LA REGLA DE FONDO, y es la numero 10 del proyecto: una operacion sin
       traductor tiene que estar en `soloMedir`. Sin esto, abrir un endpoint
       nuevo y olvidarse del traductor devuelve al panel algo a medio
       entender — que es peor que un error, porque parece que funciona.

       Se comprueba la REGLA y no los nombres: asi cubre tambien el endpoint
       que alguien añada dentro de seis meses. Una mutacion se me escapo
       justo por nombrar `instanceLogin` en vez de preguntar por la regla. */
    Object.keys(P.PERMITIDAS).forEach((op) => {
      const r = P.traducir(op, {});
      const sinTraductor = !!(r && r.motivo === 'SIN_TRADUCTOR');
      const soloMedir = P.PERMITIDAS[op].soloMedir === true;
      const soloServidor = P.PERMITIDAS[op].soloServidor === true;
      /* `soloServidor` tambien vale como exencion, y es MAS fuerte que
         `soloMedir`: con soloMedir el navegador puede pedir la forma cruda;
         con soloServidor no puede llegar al endpoint de ninguna manera, y
         quien interpreta la respuesta es la orquestacion con
         `registroShalom.resultado()`, no el panel. El riesgo que la regla
         evita —que al panel le llegue algo a medio entender— no existe. */
      ok(!sinTraductor || soloMedir || soloServidor,
         op + ': sin traductor, debe ser soloMedir o soloServidor — si no, ' +
         'el panel recibe algo a medio entender y parece que funciona');
      ok(!(soloMedir && !sinTraductor),
         op + ': ya tiene traductor, asi que sobra el soloMedir — dejarlo ' +
         'puesto esconde una conexion que ya se podria usar');
    });
  }

  ok(Object.keys(P.PERMITIDAS).join(',') ===
     'validate,track,trackLote,instanceList,instanceMe,agencies,dni,instanceLogin,' +
     'instanceCrear,register,pendientes,borrarPendiente,suscribir,avisosConfigurar,trackingList',
  'hoy hay quince, y en el orden en que se reconstruyen');
  ok(!P.PERMITIDAS.track.soloMedir,
     'track ya no es solo medible: su forma se midió y se tradujo');
  ok(P.PERMITIDAS.instanceList.metodo === 'GET' && P.PERMITIDAS.instanceMe.metodo === 'GET',
     'listar y mirar la sesión son solo lectura (GET)');

  {
    /* El catálogo de agencias va por la variante PÚBLICA: misma estructura y
       NO CONSUME CUOTA, así que refrescarlo sale gratis. Y a un endpoint
       público no se le manda la clave — una credencial no viaja donde no
       hace falta, ni siquiera a un sitio de confianza. */
    const a = P.PERMITIDAS.agencies;
    ok(a.ruta === '/public/agencies',
       'agencias va por la ruta pública: no consume cuota');
    ok(a.publico === true, 'y marcada como pública');
    ok(!a.soloMedir,
       'y ya no es solo medible: su forma se midió el 24/09/2026 y se tradujo');

    const f = conFetch(resp(200, {data: []}));
    await P.llamar('agencies', 'sk_la_clave_secreta');
    const cab = (f.opciones && f.opciones.headers) || {};
    f.restaurar();
    ok(cab['x-api-key'] === undefined,
       'y la clave NO viaja en la petición, aunque la puerta la tenga');

    const f2 = conFetch(resp(200, {data: []}));
    const r2 = await P.llamar('agencies', '');
    f2.restaurar();
    ok(r2.ok === true,
       'y sin clave configurada igual se puede consultar: un endpoint público ' +
       'no se bloquea por una credencial que no necesita');

    const f3 = conFetch(resp(200, {valid: true}));
    await P.llamar('validate', 'sk_la_clave_secreta');
    const cab3 = (f3.opciones && f3.opciones.headers) || {};
    f3.restaurar();
    ok(cab3['x-api-key'] === 'sk_la_clave_secreta',
       'pero a los que SÍ la necesitan se les sigue mandando');
  }

  {
    /* ⚠️ UN PARAMETRO DE RUTA NO SE PUEDE ESCAPAR.
       En un querystring o en un cuerpo, un valor raro ensucia un dato. En la
       RUTA, un "../" cambia el endpoint al que llamas: `/account/dni/../..
       /instances` es otra llamada entera, con la clave adjunta. Por eso no se
       codifica: se EXIGE la forma y, si no cuadra, la peticion NO SALE. */
    const d = P.PERMITIDAS.dni;
    ok(d.ruta === '/account/dni/{dni}', 'el DNI viaja en la ruta');
    ok(d.rutaParam && d.rutaParam.dni instanceof RegExp,
       'y su forma va declarada, no improvisada en el sitio de uso');
    ok(d.rutaParam.dni.test('12345678') && !d.rutaParam.dni.test('1234567') &&
       !d.rutaParam.dni.test('123456789') && !d.rutaParam.dni.test('1234567a'),
       'ocho dígitos exactos, que es lo que documenta su API');
    ok(!d.soloMedir,
       'y ya no es solo medible: su forma se midió el 26/09/2026 y se tradujo');

    {
      const f = conFetch(resp(200, {}));
      const r = await P.llamar('dni', 'k', {dni: '12345678'});
      f.restaurar();
      ok(r.ok === true, 'con un DNI válido, sale');
      ok(String(f.url).indexOf('/account/dni/12345678') > 0,
         'y a la ruta correcta, con el dato dentro');
    }

    const malos = ['../../instances', '1234567', '123456789', '1234567a',
      '12345678/../x', '%2e%2e%2f', '', '   ', '1234 678'];
    for (let i = 0; i < malos.length; i++) {
      const f = conFetch(resp(200, {}));
      const r = await P.llamar('dni', 'k', {dni: malos[i]});
      f.restaurar();
      ok(r.motivo === 'SIN_DATO' && f.llamadas === 0,
         'y con «' + (malos[i] || '(vacío)').slice(0, 18) + '» NO sale ' +
         'ninguna petición — ni siquiera se intenta');
    }
    {
      const f = conFetch(resp(200, {}));
      const r = await P.llamar('dni', 'k', {});
      f.restaurar();
      ok(r.motivo === 'SIN_DATO' && f.llamadas === 0, 'ni sin el parámetro');
    }
    {
      // Un hueco sin rellenar: la declaración y lo que llegó no coinciden.
      P.PERMITIDAS.__hueco = {metodo: 'GET', ruta: '/x/{falta}/y'};
      const f = conFetch(resp(200, {}));
      const r = await P.llamar('__hueco', 'k', {});
      f.restaurar();
      delete P.PERMITIDAS.__hueco;
      ok(r.motivo === 'SIN_DATO' && f.llamadas === 0,
         'y una ruta con una llave sin rellenar no se llama: antes de pedir ' +
         'una URL con un `{` dentro, no se pide');
    }
    {
      // Los que NO tienen parámetros de ruta siguen igual.
      const f = conFetch(resp(200, {valid: true}));
      await P.llamar('validate', 'k');
      f.restaurar();
      ok(String(f.url).indexOf('/validate') > 0 && String(f.url).indexOf('{') < 0,
         'los endpoints de ruta fija no se enteran de nada');
    }
  }

  bloque('Cada endpoint por su traductor, nunca por el de otro');

  ok(P.traducir('validate', {valid: true, limit: 5, currentUsage: 1,
    remaining: 4}).ok === true, 'validate por el suyo');
  ok(P.traducir('track', {estado: 'En origen', etapas: {origen: {fecha: 'x'}}}).estado ===
     'En origen', 'track por el suyo');
  ok(P.traducir('inventado', {}).motivo === 'SIN_TRADUCTOR',
     'y uno sin traductor no devuelve su JSON crudo: eso es como una forma mal ' +
     'entendida llega a la pantalla haciéndose pasar por un dato bueno');

  {
    const f = conFetch(resp(200, {valid: true}));
    const r = await P.llamar('validate', '');
    f.restaurar();
    ok(r.ok === false && r.motivo === 'BLOQUEADO', 'sin clave no se intenta');
    ok(f.llamadas === 0, 'tampoco se gasta una llamada del plan');
  }

  bloque('Cómo se pide');

  {
    const f = conFetch(resp(200, {valid: true}));
    await P.llamar('validate', 'sk_x');
    f.restaurar();
    ok(f.url === 'https://shalom.webnova.pe/validate' && P.BASE === 'https://shalom.webnova.pe', 'la URL es la de la API nueva');
    ok(f.opciones.method === 'GET', 'y el método');
    ok(f.opciones.headers['x-api-key'] === 'sk_x',
       'la clave viaja en x-api-key, no en la URL: una URL queda en los registros');
    ok(!!f.opciones.signal, 'con corte por tiempo: Shalom colgado no cuelga la función');
  }

  {
    const f = conFetch(resp(200, {search: {}, statuses: {}}));
    await P.llamar('track', 'sk_x', {orderNumber: '82037653', orderCode: 'TT9C'});
    f.restaurar();
    ok(f.url === 'https://shalom.webnova.pe/track', 'track va a su propia ruta');
    ok(f.opciones.method === 'POST', 'y es POST, no GET');
    ok(f.opciones.headers['Content-Type'] === 'application/json',
       'con su Content-Type: sin él, Shalom no lee el cuerpo');
    ok(JSON.parse(f.opciones.body).numero === '82037653',
       'y los datos viajan en el cuerpo');
  }

  bloque('Cada fallo de Shalom con su nombre');

  const motivoDe = async (status) => {
    const f = conFetch(resp(status, {message: 'no'}));
    const r = await P.llamar('validate', 'k');
    f.restaurar();
    return r.motivo;
  };
  ok(await motivoDe(401) === 'BLOQUEADO', '401 es la clave, no un error suyo');
  ok(await motivoDe(403) === 'BLOQUEADO', '403 también');
  ok(await motivoDe(429) === 'LIMITE', '429 es cuota agotada, no clave inválida');
  ok(await motivoDe(404) === 'NO_ENCONTRADO', '404 es el dato');
  ok(await motivoDe(500) === 'ERROR_SHALOM', '500 es un tropiezo suyo');
  ok(await motivoDe(503) === 'ERROR_SHALOM', '503 también');

  {
    const f = conFetch(() => { throw Object.assign(new Error('down'), {name: 'x'}); });
    const r = await P.llamar('validate', 'k');
    f.restaurar();
    ok(r.motivo === 'SIN_RED', 'sin red es del panel, no de Shalom');
  }
  {
    const f = conFetch(() => {
      throw Object.assign(new Error('t'), {name: 'TimeoutError'});
    });
    const r = await P.llamar('validate', 'k');
    f.restaurar();
    ok(r.motivo === 'ERROR_SHALOM', 'un corte por tiempo sí es de Shalom');
  }
  {
    const f = conFetch(resp(200, '<html>error</html>'));
    const r = await P.llamar('validate', 'k');
    f.restaurar();
    ok(r.ok === false && r.motivo === 'FORMATO_DESCONOCIDO',
       'un 200 que no es JSON no es un éxito');
  }

  bloque('Las cuatro barreras, y en ese orden');

  const ADMINS = ['jarryllanoski@gmail.com', 'redbolima@gmail.com'];
  // Si el corte no llega, la prueba tiene que FALLAR diciéndolo, no reventar
  // y llevarse por delante las que vienen detrás.
  const motivo = (r) => (r && r.corte ? r.corte.motivo : 'NO CORTÓ');
  const http = (r) => (r && r.corte ? r.corte.http : 0);

  const pasar = (op) => {
    op = op || {};
    const visto = {verificaciones: 0};
    return P.barreras({
      metodo: op.metodo || 'POST',
      authorization: 'token' in op ? op.token : 'Bearer T',
      cuerpo: op.cuerpo || {op: 'validate'}
    }, {
      admins: op.admins || ADMINS,
      legado: op.legado,
      verificar: async (t) => {
        visto.verificaciones++;
        if (op.tokenMalo) throw new Error('invalido');
        return {
          email: 'correo' in op ? op.correo : 'jarryllanoski@gmail.com',
          // Google siempre verifica. Un registro con contraseña, no.
          email_verified: op.verificado === undefined ? true : op.verificado
        };
      }
    }).then((r) => Object.assign(r, {visto: visto}));
  };

  ok(http(await pasar({metodo: 'GET'})) === 405, 'GET no entra');
  ok(motivo(await pasar({token: null})) === 'SIN_SESION',
     'sin cabecera de sesión: SIN_SESION');
  ok(motivo(await pasar({token: 'Basic abc'})) === 'SIN_SESION',
     'una cabecera que no es Bearer tampoco vale');
  ok(http(await pasar({tokenMalo: true})) === 401,
     'un token que no verifica: 401');
  ok(motivo(await pasar({correo: 'otro@gmail.com'})) === 'SIN_PERMISO',
     'con sesión pero fuera de la lista de admins: SIN_PERMISO');
  ok(motivo(await pasar({correo: ''})) === 'SIN_PERMISO',
     'un token sin correo tampoco pasa');
  ok((await pasar({correo: 'JARRYLlanoski@Gmail.com'})).ok === true,
     'el correo no distingue mayúsculas: nadie se bloquea a sí mismo por eso');
  ok((await pasar({admins: ['JARRYLLANOSKI@GMAIL.COM']})).ok === true,
     'la lista tampoco');

  {
    /* ⚠️ LA PROPIEDAD MÁS IMPORTANTE DE TODO ESTE ARCHIVO.
       Firebase deja que cualquiera cree una cuenta con CUALQUIER correo sin
       comprobar que sea suyo. Si el correo valiera por sí solo, alguien que
       sepa el del dueño se registra con él, pone su propia contraseña, y
       entra. Sin hackear nada. `email_verified` solo llega en true cuando el
       proveedor confirmó la identidad — Google siempre lo hace; un registro
       con contraseña, nunca. */
    const r = await pasar({correo: 'jarryllanoski@gmail.com', verificado: false});
    ok(motivo(r) === 'SIN_PERMISO',
       'un correo de la lista SIN VERIFICAR no entra: registrarse con el ' +
       'correo de otro no puede ser una forma de entrar');
    ok(P.esAdminDe({email: 'jarryllanoski@gmail.com'}, ADMINS) === false,
       'ni cuando el token no trae el dato: ausente se trata como no verificado');
    ok(P.esAdminDe({email: 'jarryllanoski@gmail.com', email_verified: 'true'},
        ADMINS) === false, 'ni con un "true" de texto, que parece verdadero');
    ok(P.esAdminDe({email: 'jarryllanoski@gmail.com', email_verified: true},
        ADMINS) === true, 'verificado y en la lista: pasa');
  }
  {
    /* NO HAY EXCEPCIONES, y esto se prueba a propósito.
       Hubo una —admin@totaltools.com, creada a mano desde la consola, sin
       correo verificado— y se retiró el 20 sep 2026 junto con la cuenta. Una
       contraseña de un buzón que no existe no se puede cambiar ni recuperar:
       no era una llave de emergencia, era una llave perdida esperando a que
       alguien la encontrara. */
    ok(P.esAdminDe({email: 'admin@totaltools.com', email_verified: false},
        ADMINS) === false, 'la cuenta vieja ya no entra');
    ok(P.esAdminDe({email: 'admin@totaltools.com', email_verified: true},
        ADMINS) === false, 'ni aunque llegara verificada: no está en la lista');
    ok(P.esAdminDe.length === 2,
       'y la función ya no acepta un tercer parámetro de excepción: quitar la ' +
       'puerta es quitarla, no dejarla desactivada esperando');
    const idx = E.leer('functions/index.js');
    ok(idx.indexOf('admin@totaltools.com') < 0,
       'el correo viejo no aparece en ningún sitio del backend');
    const reglas = E.leer('firestore.rules');
    const activo = reglas.split('\n').filter((l) => l.indexOf('//') < 0).join('\n');
    ok(activo.indexOf('admin@totaltools.com') < 0,
       'ni en las reglas — solo en el comentario que explica por qué se fue');
    ok(/email_verified == true/.test(activo),
       'y las reglas siguen exigiendo el correo verificado');
  }

  ok(P.esAdminDe(null, ADMINS) === false && P.esAdminDe({}, ADMINS) === false,
     'sin usuario o sin correo, no');

  {
    // EL ORDEN IMPORTA. Sin sesión, la respuesta es SIN_SESION — nunca
    // NO_PERMITIDO: eso último le confirmaría a un desconocido qué
    // operaciones existen y cuáles no.
    const r = await pasar({token: null, cuerpo: {op: 'instances/logout'}});
    ok(motivo(r) === 'SIN_SESION', 'sin sesión no se llega a mirar la operación');
    ok(r.visto.verificaciones === 0, 'y sin Bearer ni se intenta verificar nada');
  }
  {
    const r = await pasar({correo: 'otro@gmail.com', cuerpo: {op: 'validate'}});
    ok(motivo(r) === 'SIN_PERMISO' && !r.destino,
       'un no-admin no obtiene destino: la clave no se acerca a él');
  }

  {
    // El caso que distingue el orden de la barrera 2 y la 3. Si la lista
    // blanca se mirara primero, a un desconocido se le respondería
    // NO_PERMITIDO — y eso le confirma qué operaciones existen y cuáles no.
    // Un no-admin siempre se topa con SIN_PERMISO, diga lo que diga.
    const r = await pasar({correo: 'otro@gmail.com',
      cuerpo: {op: 'instances/logout'}});
    ok(motivo(r) === 'SIN_PERMISO',
       'a un no-admin no se le dice si la operación existe: siempre SIN_PERMISO');
  }
  {
    const r = await pasar({correo: 'otro@gmail.com', cuerpo: {op: 'inventada'}});
    ok(motivo(r) === 'SIN_PERMISO',
       'ni con una operación inventada: la lista blanca no se filtra por ahí');
  }

  ok(motivo(await pasar({cuerpo: {op: 'instances/logout'}})) === 'NO_PERMITIDO',
     'ni siendo admin se puede pedir algo fuera de la lista');
  ok(motivo(await pasar({cuerpo: {op: ''}})) === 'NO_PERMITIDO',
     'una operación vacía tampoco');
  ok(motivo(await pasar({cuerpo: {op: 'toString'}})) === 'NO_PERMITIDO',
     'ni un nombre heredado de Object: la lista se consulta con hasOwnProperty');

  {
    const r = await pasar({cuerpo: {op: 'validate'}});
    ok(r.ok === true && r.destino === 'validate' && r.diagnostico === false,
       'admin + operación de la lista: pasa');
  }
  {
    const r = await pasar({cuerpo: {op: 'track'}});
    ok(r.ok === true && r.destino === 'track', 'track ya pasa como operación normal');
  }
  {
    const r = await pasar({cuerpo: {op: 'esquema', de: 'validate'}});
    ok(r.ok === true && r.destino === 'validate' && r.diagnostico === true,
       'el diagnóstico pasa por la misma lista blanca');
  }
  ok(motivo(await pasar({cuerpo: {op: 'esquema', de: 'instances/logout'}})) ===
     'NO_PERMITIDO',
     'y no sirve para asomarse a un endpoint que no está permitido');
  {
    /* 11/11/2026: la lista de instancias de la cuenta de la API incluye
       las de otros negocios (con sus correos). Ya NO llega al navegador: la
       lee solo el servidor (functions/cuentaShalom.js). */
    for (const op of ['instances', 'instanceStatus']) {
      const r = await pasar({cuerpo: {op: op, datos: {instanceId: 'x'}}});
      ok(motivo(r) === 'NO_PERMITIDO', '⚠️ ' + op + ': el navegador ya no la puede pedir');
      const d = await pasar({cuerpo: {op: 'esquema', de: op}});
      ok(motivo(d) === 'NO_PERMITIDO', '⚠️ ' + op + ': ni para «mirar la forma»');
    }
    const c = await pasar({cuerpo: {op: 'estadoShalom'}});
    ok(c.ok === true && c.orquestar === 'estadoShalom', 'el estado de la cuenta va por la orquestación del servidor');
  }
  {
    /* La guarda de `soloMedir` no se prueba con un endpoint ya conectado: se
       prueba con uno que lo esté de verdad, o deja de probarse el día que
       todos se conecten. Se monta uno de mentira. */
    const falso = {metodo: 'GET', ruta: '/nada', soloMedir: true};
    P.PERMITIDAS.__prueba = falso;
    ok(motivo(await pasar({cuerpo: {op: '__prueba'}})) === 'SIN_TRADUCTOR',
       'un endpoint en `soloMedir` NO se puede usar: sin traductor devolvería ' +
       'su JSON crudo por la puerta de otro, que es justo cómo una forma mal ' +
       'entendida llega a la pantalla como si fuera un dato bueno');
    const d = await pasar({cuerpo: {op: 'esquema', de: '__prueba'}});
    ok(d.ok === true && d.diagnostico === true,
       '…pero MIRARLE la forma sí: medir antes de traducir, siempre');
    delete P.PERMITIDAS.__prueba;
  }

  bloque('Traducir /validate — jamás ok:true sin dato real');

  const tv = P.traducirValidate;
  ok(tv({valid: true, limit: 1000, currentUsage: 137, remaining: 863}).ok === true,
     'la respuesta documentada se traduce');
  ok(tv({valid: true, limit: 1000, currentUsage: 137, remaining: 863}).restante === 863,
     'y trae el consumo');
  ok(tv({valid: false}).ok === false && tv({valid: false}).motivo === 'BLOQUEADO',
     'una clave rechazada es BLOQUEADO, no un éxito con valida:false');
  ok(tv({}).motivo === 'FORMATO_DESCONOCIDO', 'sin `valid` no sabemos qué nos dijeron');
  ok(tv({valid: 'true'}).motivo === 'FORMATO_DESCONOCIDO',
     'un "true" de texto tampoco: parece verdadero y no lo es');
  ok(tv(null).motivo === 'FORMATO_DESCONOCIDO' &&
     tv([]).motivo === 'FORMATO_DESCONOCIDO', 'ni null ni un array');

  {
    // Contradicción 5 de docs/SHALOM-API.md: la doc muestra limit:1000, pero
    // con plan ilimitado llega null. Convertirlo a 0 diría justo lo contrario.
    const r = tv({valid: true, limit: null, currentUsage: 137, remaining: null});
    ok(r.ok === true && r.limite === null && r.ilimitado === true,
       'limit:null es PLAN ILIMITADO, y se dice con una bandera aparte');
    ok(r.limite !== 0, 'nunca se traduce a 0, que se leería como "sin cuota"');
    ok(r.usado === 137, 'y el consumo se conserva igual');
  }

  {
    // LA FORMA REAL, medida contra la API el 13 sep 2026. Son SEIS campos, no
    // los cuatro de la documentación: userId y message no aparecen en ella.
    const real = {valid: true, userId: 'u_123', limit: null,
      currentUsage: 0, remaining: null, message: 'API key válida'};
    const r = tv(real);
    ok(r.ok === true, 'la respuesta REAL de la API se traduce');
    ok(r.mensaje === 'API key válida',
       'se devuelve lo que Shalom dice de la clave: sus palabras antes que las mías');
    ok(!('userId' in r),
       'userId NO viaja al navegador: ninguna pantalla lo necesita');
    ok(r.usado === 0 && r.ilimitado === true, 'y el resto sale bien');
  }
  ok(tv({valid: true, campoNuevo: 1, limit: 5, currentUsage: 1,
    remaining: 4}).ok === true,
     'un campo que Shalom añada mañana no rompe nada: lo desconocido se ignora');
  ok(tv({valid: true, limit: 5, currentUsage: 1, remaining: 4}).mensaje === null,
     'y si no manda message, se dice null en vez de inventar un texto');

  bloque('Traducir /track (API nueva) — el paso más avanzado con fecha');

  const tt = P.traducirTrack;
  const real = (etapas, extra) => Object.assign({numero: '102891097', codigo: 'WJ3C', ose_id: 123456,
    estado: 'Entregado', entregado: true, ultima_fecha: '2026-09-08T15:30:00+00:00', orden: {ose_id: 123456},
    etapas: Object.assign({
      registrado: {fecha: '2026-09-05T10:00:00+00:00'},
      origen: {fecha: '2026-09-05T12:00:00+00:00'},
      transito: {fecha: '2026-09-06T08:00:00+00:00'},
      destino: {fecha: '2026-09-07T09:00:00+00:00'},
      reparto: null,
      entregado: {fecha: '2026-09-08T15:30:00+00:00', cliente: {nombre: 'Ana', documento: '12345678'}},
      demora: null,
    }, etapas || {})}, extra || {});

  {
    const r = tt(real());
    ok(r.ok === true && r.estado === 'Entregado' && r.pasos === 3, 'gana el paso más avanzado que tenga fecha');
    ok(r.fecha === '2026-09-08T15:30:00+00:00', 'la fecha se devuelve TAL CUAL');
    ok(r.recibio && r.recibio.nombre === 'Ana' && r.recibio.documento === '12345678', 'y quién recibió el paquete');
    ok(Object.keys(r.arbol).length === 4 && r.arbol.registrado === undefined, 'el árbol tiene los pasos reales; `registrado` no es un paso');
    ok(r.registrado && r.registrado.fecha === '2026-09-05T10:00:00+00:00', 'el registro viaja aparte');
    ok(tt({success: true, data: real()}).estado === 'Entregado' && tt({tracking: real()}).estado === 'Entregado',
       'se entiende también envuelto en data o tracking');
    ok(tt(real({}, {etapas: [{etapa: 'origen', fecha: 'a'}, {etapa: 'En tránsito', fecha: 'b'}], estado: 'En tránsito', entregado: false})).estado === 'En tránsito',
       'y con las etapas como lista');
  }
  {
    const r = tt(real({demora: {fecha: '2026-09-06T20:00:00+00:00'}}));
    ok(r.estado === 'Entregado' && r.demora && r.demora.fecha === '2026-09-06T20:00:00+00:00',
       '⚠️ con demora Y entregado sigue siendo Entregado; la demora viaja aparte');
    ok(P.PASOS.every((p) => p.clave !== 'demora' && p.clave !== 'registrado'), 'demora y registrado NO son pasos');
    const t = tt(real({entregado: null, destino: null, demora: {fecha: 'x'}}, {estado: 'Demora de envíos', entregado: false}));
    ok(t.estado === 'En tránsito' && t.pasos === 1 && t.demora !== null, 'sin entregar, la demora tampoco reemplaza al paso real, pero se avisa');
    ok(tt(real({entregado: null, destino: null}, {estado: 'En tránsito', entregado: false, delayed: true})).demora !== null, 'delayed:true también avisa demora');
  }
  {
    ok(tt(real({entregado: null, reparto: {fecha: 'r'}}, {estado: 'En reparto', entregado: false})).estado === 'En reparto',
       'reparto va después de destino aunque compartan paso');
    ok(tt(real({entregado: null}, {estado: 'En destino', entregado: false})).estado === 'En destino', 'sin reparto se queda en destino');
    const solo = tt({estado: 'En destino', ultima_fecha: '2026-09-07T09:00:00+00:00', entregado: false, etapas: {}});
    ok(solo.ok && solo.estado === 'En destino' && solo.fecha === '2026-09-07T09:00:00+00:00', 'sin etapas, el estado en texto basta, con la última fecha');
    ok(tt({estado: 'En destino', entregado: true, ultima_fecha: 'z', etapas: {}}).estado === 'Entregado', 'entregado:true manda aunque el texto diga otra cosa');
  }

  bloque('`registrado` no es `origen` — la distinción que costó un pedido (API nueva)');

  {
    const r = tt({estado: 'Registrado', entregado: false, ultima_fecha: 'x', etapas: {registrado: {fecha: 'x'}, origen: null}});
    ok(r.ok === false && r.motivo === 'SOLO_REGISTRADO' && r.registrado.fecha === 'x', '⚠️ guía registrada sin entrar a la agencia: SOLO_REGISTRADO');
    ok(r.estado === undefined && r.pasos === undefined, 'sin paso no hay estado que nadie use para avanzar');
    ok(tt({estado: 'Registrado', etapas: {}}).motivo === 'SOLO_REGISTRADO', 'también si solo lo dice el texto');
    const o = tt({estado: 'En origen', etapas: {registrado: {fecha: 'x'}, origen: {fecha: '2026-10-02T09:00:00Z'}}});
    ok(o.ok && o.estado === 'En origen' && o.pasos === 0 && o.fecha === '2026-10-02T09:00:00Z', 'con origen CON FECHA sí: el paquete entró a la agencia');
    ok(tt({estado: 'En origen', ultima_fecha: 'u', etapas: {}}).estado === 'En origen', 'o con el texto «En origen»');
    ok(tt({estado: '', etapas: {registrado: null, origen: null}}).motivo === 'SIN_DATO', 'sin nada: SIN_DATO, no SOLO_REGISTRADO');
  }

  bloque('/track — jamás ok:true sin dato real (API nueva)');

  ok(tt({estado: '', etapas: {origen: {fecha: '   '}}}).motivo === 'SIN_DATO', 'una fecha en blanco no cuenta como paso');
  ok(tt({success: false, message: 'No se encontró información'}).motivo === 'NO_ENCONTRADO' &&
     tt({success: false, message: 'No se encontró información'}).detalle === 'No se encontró información',
     'success:false es una guía sin seguimiento, con lo que dijo Shalom');
  ok(tt({message: 'Guía no encontrada'}).motivo === 'NO_ENCONTRADO', 'un mensaje de «no encontrada» sin estado también');
  ok(tt({}).motivo === 'FORMATO_DESCONOCIDO' && tt(null).motivo === 'FORMATO_DESCONOCIDO' && tt([{}]).motivo === 'FORMATO_DESCONOCIDO' &&
     tt({statuses: {data: {origen: {fecha: 'x'}}}}).motivo === 'FORMATO_DESCONOCIDO',
     'lo que no tiene estado ni etapas no se adivina (ni la forma de la API anterior)');
  ok(tt(real({entregado: {fecha: 'f'}})).recibio === null, 'entregado sin datos del cliente: no se inventa quién');
  ok(tt(real({entregado: null}, {estado: 'En destino', entregado: false})).recibio === null, 'y si no se entregó, no hay quién recibió');

  bloque('Rastreo en lote: 50 por llamada, en orden, sin repetidos');

  {
    const muchos = Array.from({length: 120}, (_, i) => ({orderNumber: String(102000000 + i), orderCode: 'ab' + (i % 10) + 'c'}));
    const lotes = P.prepararLote(muchos.concat([muchos[0], {orderNumber: '12', orderCode: 'X'}, null]));
    ok(P.LOTE_MAX === 50 && lotes.length === 3 && lotes[0].length === 50 && lotes[2].length === 20, '120 guías: 3 llamadas (50, 50, 20)');
    ok(lotes[0][0].numero === '102000000' && lotes[0][0].codigo === 'AB0C', 'en el formato nuevo (numero/codigo, código en mayúsculas)');
    ok(lotes.flat().length === 120, 'sin repetidos ni guías mal formadas');
    ok(P.PERMITIDAS.trackLote.ruta === '/track/batch' && P.PERMITIDAS.trackLote.soloServidor === true &&
       P.PERMITIDAS.trackLote.cuerpoCampos.join() === 'envios', 'POST /track/batch, solo desde el servidor');
    const env = [{numero: '102891097', codigo: 'WJ3C'}, {numero: '102891098', codigo: 'AAAA'}, {numero: '102891099', codigo: 'BBBB'}];
    const partes = P.partirLote({results: [{numero: '102891097', estado: 'En destino', etapas: {}},
      {error: 'No se encontró', status: 404}, {status: 500, error: 'buscar returned status 403'}]}, env);
    ok(partes[0].ok && P.traducirTrack(partes[0].json).estado === 'En destino', 'cada resultado se traduce como un /track');
    ok(partes[1].ok === false && partes[1].motivo === 'NO_ENCONTRADO', 'una guía que falla trae su motivo');
    ok(partes[2].motivo === 'SHALOM_SIN_RESPUESTA', 'y la falla del servicio se reconoce (va al respaldo)');
    ok(P.partirLote([{estado: 'x'}], env).every((x) => x.motivo === 'FORMATO_DESCONOCIDO'), '⚠️ si vuelven menos de los enviados, nada se asigna a ciegas');
    ok(P.partirLote({data: [{numero: '102891098'}, {}, {}]}, env)[0].motivo === 'FORMATO_DESCONOCIDO', 'ni si vuelven en otro orden');
    ok(P.partirLote({data: [{}, {}, {}]}, env).every((x) => x.ok), 'y se acepta como lista directa o dentro de data');
    const idx = E.leer('functions/index.js');
    const loop = idx.slice(idx.indexOf('const sel = barrido.aConsultar'), idx.indexOf('let escritas = 0;'));
    ok(/_porLaPuerta\("trackLote", \{envios: lotes\[li\]\}\)/.test(loop) && !/_porLaPuerta\("track",/.test(loop),
       'los horarios consultan por lote, no guía por guía');
  }

  bloque('Lista de seguimiento de la cuenta (respaldo)');

  {
    ok(P.ultimaPagina({meta: {last_page: 3}}) === 3 && P.ultimaPagina({data: {meta: {lastPage: 2}}}) === 2 &&
       P.ultimaPagina({totalPages: 4}) === 4 && P.ultimaPagina({}) === 1, 'reconoce la última página en varias formas');
    const filas = [{numero: '103379262', estado: 'En tránsito'}, {guideNumber: '100000001', packageDelivered: true},
      {orderNumber: '100000002', status: 'Registrado'}];
    ok(P.deSeguimientoPro(filas, '103379262').estado === 'En tránsito' && P.deSeguimientoPro(filas, '100000001').estado === 'Entregado',
       'encuentra la guía con los nombres de campo nuevos y viejos');
    ok(P.deSeguimientoPro(filas, '100000002') === null && P.deSeguimientoPro(filas, '999') === null, 'registrado o ausente: no afirma nada');
    ok(P.PERMITIDAS.trackingList.consulta.per_page.test('100'), 'pide 100 por página');
  }

  bloque('El esquema describe la forma, sin un solo valor');

  {
    const f = P.forma({valid: true, limit: null, nombre: 'Jarry',
      lista: [{guia: '94578959', costo: 12.5}]});
    const texto = JSON.stringify(f);
    ok(texto.indexOf('Jarry') < 0 && texto.indexOf('94578959') < 0,
       'ni un nombre ni una guía aparecen en el esquema');
    ok(f.valid === 'boolean' && f.limit === 'null' && f.nombre === 'string',
       'sí los tipos');
    ok(String(f.lista).indexOf('array[1]') === 0, 'y cuántos elementos hay');
  }
  {
    // Baja lo suficiente: con el corte anterior (4), la rama
    // `statuses.data.entregado.cliente` de /track salía como "objeto" a secas
    // — y ahí es donde vive quién recibió el paquete.
    const hondo = {statuses: {data: {entregado: {cliente: {nombre: 'x',
      documento: '123'}}}}};
    const f = JSON.stringify(P.forma(hondo));
    ok(f.indexOf('nombre') > 0 && f.indexOf('documento') > 0,
       'llega hasta statuses.data.entregado.cliente, que es donde hacía falta');
    ok(f.indexOf('123') < 0 && f.indexOf('"x"') < 0, 'y sigue sin traer valores');
  }
  {
    // El formato de fecha decide si se puede ordenar y mostrar bien, y no está
    // documentado. Se destapa la FORMA tapando los dígitos — sin pedir un
    // valor real, o sea sin que un dato de un cliente pase por el chat.
    const f = P.forma({fecha: '2026-09-08 15:30', nombre: 'Ana Perez',
      monto: '45.50', guia: '82037653', cod: 'TT9C',
      direccion: 'Av. Bayovar 311'});
    ok(f.fecha === 'string(####-##-## ##:##)', 'una fecha revela su formato');
    ok(f.monto === 'string(##.##)', 'y un monto también');
    ok(f.nombre === 'string' && f.direccion === 'string',
       'pero un nombre o una dirección NO: cualquier texto con letras sale a secas');
    ok(f.cod === 'string', 'ni un código que empieza por letra');
    ok(JSON.stringify(f).indexOf('Ana') < 0 &&
       JSON.stringify(f).indexOf('Bayovar') < 0, 'no se escapa ni una palabra');
  }
  ok(P.forma({x: '1'.repeat(60)}).x === 'string',
     'un texto larguísimo de puros dígitos no se destapa: no es una fecha');

  ok(JSON.stringify(P.forma({a: {b: {c: {d: {e: {f: {g: {h: {i: 1}}}}}}}}}))
      .indexOf('objeto') > 0, 'pero tiene fondo: no se hunde para siempre');

  bloque('Texto «true» no es sesión viva');

  {
    const r = P.traducirInstancias({instances: [{instanceId: 'x', isLoggedIn: 'true'}]});
    ok(r.ok === true && r.sesion.conectada === false,
       '⚠️ un "true" de TEXTO no cuenta como conectada: el día que llegue "false" como texto, el panel no diría «conectada»');
  }

  bloque('Los motivos nuevos tienen palabras en el panel');
  {
    /* Un motivo sin traducción sale como código en la pantalla, y
       "VARIAS_INSTANCIAS" no le dice nada a nadie. */
    const html = E.leer('index.html');
    ['VARIAS_INSTANCIAS', 'PLAN_LLENO', 'CREDENCIALES_MALAS', 'SIN_CREDENCIALES', 'SIN_SESION_SHALOM']
        .forEach((m) => ok(new RegExp(m + ":\\s*'[^']+'").test(html), m + ' se explica con palabras'));
  }

  bloque('Traducir GET /public/agencies — el catálogo, sin sorpresas');

  {
    /* FORMA REAL, medida el 24/09/2026 contra la API desplegada: 34 campos
       por agencia, NO los 48 que la documentación promete para `/agencies`.
       Faltan `hora_domingo` y `referencia` — contradicción nº 8. Se comprobó
       que no las usa nadie antes de aceptar la pérdida. */
    const cruda = {
      success: true, message: 'ok', total: 2, query: null,
      data: [
        {ter_id: 3, ter_abrebiatura: 'CHA', zona: 'CHACHAPOYAS',
          ter_zona: 'CHACHAPOYAS', provincia: 'CHACHAPOYAS',
          departamento: 'AMAZONAS', lugar: null,
          latitud: '-6.238673', longitud: '-77.868008', sp: '1',
          direccion: 'JR. DOS DE MAYO CDRA. 15 S/N',
          telefono: '(01) 500 7878',
          hora_atencion: 'LUNES A VIERNES - 8AM A 8PM',
          nombre: 'AMAZONAS / CHACHAPOYAS / CHACHAPOYAS / CO DOS DE MAYO',
          lugar_over: 'CHACHAPOYAS', estadoAgencia: 'ACTIVO', ter_aereo: 0},
        {ter_id: 671, zona: 'VENTANILLA', provincia: 'CALLAO',
          departamento: 'CALLAO', nombre: 'CALLAO / CALLAO / VENTANILLA',
          direccion: 'AV. X 100', telefono: '', hora_atencion: '',
          latitud: '', longitud: ''}
      ]
    };
    const ta = P.traducirAgencias;

    {
      const r = ta(cruda);
      ok(r.ok === true && r.total === 2, 'la forma medida se traduce');

      /* EL DETALLE QUE FALLARÍA EN SILENCIO. La API manda `ter_id` como
         NÚMERO; el catálogo guardado lo tiene como TEXTO ("3"). El día que se
         verifique la agencia antes de registrar, `3 !== "3"` dejaría pasar un
         envío sin verificar — pagado, y quizá a otra ciudad. */
      ok(r.agencias[0].ter_id === '3',
         'el ter_id se normaliza a TEXTO: llega como número y el catálogo lo ' +
         'guarda como texto, y 3 !== "3" no avisa, simplemente falla');
      ok(typeof r.agencias[1].ter_id === 'string', 'todos, no solo el primero');

      // La API no manda `distrito`: manda `zona`. Mismo mapeo que el navegador.
      ok(r.agencias[0].distrito === 'CHACHAPOYAS',
         'el distrito sale de `zona`, que es como lo manda esta API');
      ok(r.agencias[0].horario === 'LUNES A VIERNES - 8AM A 8PM',
         'y el horario de `hora_atencion`, que es el que el formulario ya lee');
      ok(r.agencias[0].referencia === '' && r.agencias[0].horarioDom === '',
         'lo que la variante pública NO manda queda vacío, no inventado');
      ok(r.agencias[0].nombre.indexOf('CO DOS DE MAYO') > 0,
         'el nombre completo, que es el que guarda el catálogo');
    }

    {
      /* Que la traducción NO rompa el buscador: el esquema tiene que ser
         exactamente el del catálogo que el formulario ya lee. Se compara
         contra el archivo REAL del repositorio, no contra una lista escrita
         a mano que se desfasaría. */
      const real = JSON.parse(E.leer('data/agencias-shalom.json'));
      const esperados = Object.keys(real.agencias[0]).sort().join(',');
      const salen = Object.keys(ta(cruda).agencias[0]).sort().join(',');
      ok(salen === esperados,
         'el esquema traducido es IDÉNTICO al del catálogo en uso — si no, el ' +
         'buscador del formulario dejaría de encontrar campos' +
         (salen === esperados ? '' : ('\n      espera: ' + esperados +
           '\n      sale  : ' + salen)));
    }

    {
      // El extractor busca la lista por unos nombres concretos; `lista` no
      // está entre ellos y `agencias` sí. Se afirma el nombre, no se confía.
      const ext = E.leer('agencias-extractor.js');
      const claves = /var claves = \[([^\]]+)\]/.exec(ext);
      ok(claves && claves[1].indexOf("'agencias'") >= 0,
         'la clave `agencias` es de las que el extractor sabe buscar');
      ok(ta(cruda).agencias !== undefined,
         'y el traductor la devuelve con ese nombre, no con otro');
    }

    bloque('…y el catálogo no se reemplaza con basura');

    ok(ta(null).motivo === 'FORMATO_DESCONOCIDO', 'sin respuesta, nada');
    ok(ta([]).motivo === 'FORMATO_DESCONOCIDO', 'un array suelto tampoco');
    ok(ta({data: [{ter_id: 1, nombre: 'X'}]}).motivo === 'FORMATO_DESCONOCIDO',
       'sin `success: true` no se afirma nada, aunque vengan agencias');
    ok(ta({success: true, data: 'nada'}).motivo === 'FORMATO_DESCONOCIDO',
       'si `data` deja de ser una lista, se dice');
    ok(ta({success: true, data: []}).motivo === 'FORMATO_DESCONOCIDO',
       '554 agencias que se vuelven 0 NO es un catálogo vacío: es que cambió ' +
       'la forma. Reemplazar el catálogo con eso lo dejaría inservible');

    {
      const cojo = {success: true, data: [
        {ter_id: 3, nombre: 'BUENA', zona: 'Z'},
        {nombre: 'SIN ID'}, {ter_id: null, nombre: 'NULA'}, null, 'texto'
      ]};
      const r = ta(cojo);
      ok(r.ok === true && r.total === 1,
         'una agencia sin id no entra: no sirve para registrar y ensucia el ' +
         'catálogo');
      ok(r.sinId === 4,
         'y cuántas se descartaron se DICE, no se calla — 4 de 5 en silencio ' +
         'sería un catálogo roto que parece bueno');
    }

    ok(ta({success: true, data: [Object.assign({campoNuevo: 1},
        cruda.data[0])]}).ok === true,
       'un campo que Shalom añada mañana no rompe nada: lo que no se reconoce ' +
       'se ignora');
    ok(P.traducir('agencies', cruda).total === 2,
       'y el despachador manda agencies a SU traductor');
  }

  bloque('Traducir el espejo de RENIEC — el nombre YA partido');

  {
    /* FORMA REAL, medida el 26/09/2026. La documentación solo decía "espejo
       de datos registrales": ni un campo. */
    const real = {success: true, message: 'ok', data: {
      dni: '12345678', nombres: 'JARLYN ENRIQUE', apellidoPaterno: 'LLANOS',
      apellidoMaterno: 'ARTEAGA', digitoVerificador: 3}};
    const td = P.traducirDni;

    {
      const r = td(real);
      ok(r.ok === true, 'la forma medida se traduce');
      ok(r.persona.nombres === 'JARLYN ENRIQUE' &&
         r.persona.apePaterno === 'LLANOS' &&
         r.persona.apeMaterno === 'ARTEAGA',
         'y el nombre llega PARTIDO en tres: es justo lo que pide ' +
         '`POST /account/register`, y lo que partir a ojo se equivoca con ' +
         'cualquier nombre compuesto');
      ok(r.persona.completo === 'JARLYN ENRIQUE LLANOS ARTEAGA',
         'y armado para mostrar');
      ok(r.persona.digitoVerificador === undefined,
         'el dígito verificador NO viaja: el registro no lo pide, y lo que no ' +
         'hace falta no sale del servidor');
    }

    {
      /* ⚠️ EL HALLAZGO. Se midió con un DNI de ejemplo y `apellidoMaterno`
         llegó null. Midiendo solo con el del dueño no se habría visto, y el
         traductor habría reventado el día que le tocara un cliente sin
         apellido materno. */
      const sinMat = JSON.parse(JSON.stringify(real));
      sinMat.data.apellidoMaterno = null;
      const r = td(sinMat);
      ok(r.ok === true, 'un `apellidoMaterno` null NO rompe nada');
      ok(r.persona.apeMaterno === '',
         'queda vacío, no "null" de texto ni inventado');
      ok(r.persona.completo === 'JARLYN ENRIQUE LLANOS',
         'y el nombre completo se arma sin él, sin dobles espacios');
    }

    ok(td({success: true, data: {nombres: '  ANA  ', apellidoPaterno: ' PEREZ '}})
        .persona.completo === 'ANA PEREZ',
       'los espacios de sobra no llegan al formulario');

    bloque('…y jamás se rellena un nombre que no se ha medido');

    ok(td(null).motivo === 'FORMATO_DESCONOCIDO', 'sin respuesta, nada');
    ok(td([]).motivo === 'FORMATO_DESCONOCIDO', 'un array tampoco');
    ok(td({data: {nombres: 'ANA'}}).motivo === 'FORMATO_DESCONOCIDO',
       'sin `success: true` no se afirma: no se ha medido qué significa un ' +
       'success false, y suponerlo aquí sería rellenar el nombre de un ' +
       'cliente con lo que sea');
    ok(td({success: true}).motivo === 'FORMATO_DESCONOCIDO', 'sin `data` tampoco');
    ok(td({success: true, data: {apellidoPaterno: 'LLANOS'}}).motivo ===
       'FORMATO_DESCONOCIDO',
       'y sin `nombres` NO se afirma con los apellidos sueltos: un nombre a ' +
       'medias en el formulario es peor que no tener ninguno');
    ok(td({success: true, data: {nombres: '   '}}).motivo === 'FORMATO_DESCONOCIDO',
       'ni con unos espacios por nombre');
    ok(td({success: true, data: {nombres: 123}}).motivo === 'FORMATO_DESCONOCIDO',
       'ni con un número donde va un nombre');
    ok(td({success: true, data: Object.assign({campoNuevo: 1}, real.data)}).ok === true,
       'y un campo que añadan mañana no rompe nada');
    ok(P.traducir('dni', real).persona.nombres === 'JARLYN ENRIQUE',
       'el despachador manda dni a SU traductor');
  }
};
