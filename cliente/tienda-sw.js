'use strict';

var VERSION = 'tt-tienda-2';
var C_ARCHIVOS = VERSION + '-archivos';
var C_FOTOS = 'tt-fotos-1';
var C_DATOS = 'tt-datos-1';
var MAX_FOTOS = 400;
var ESPERA_RED = 3500;

function esFoto(u){ return (u.hostname === 'total-tools-24ce8.web.app' && u.pathname.indexOf('/img/') === 0) || (u.hostname === 'firebasestorage.googleapis.com' && /catalogo%2Fimg%2F/.test(u.pathname)); }
function esFicha(u){ return u.hostname === 'firebasestorage.googleapis.com' && /catalogo%2Ffichas%2F/.test(u.pathname); }
function esCatalogo(u){ return (u.hostname === 'us-central1-total-tools-24ce8.cloudfunctions.net' && u.pathname === '/catalogoPublico') || (u.hostname === 'firebasestorage.googleapis.com' && /\/o\/catalogo%2F[a-z0-9-]+\.json$/.test(u.pathname)); }
function esArchivo(u){ return u.origin === self.location.origin && /\/(cliente\/tienda[^/]*\.(js|css)|panel\/pantalla\/tema\.css|vendor\/[^/]+\.js|narrador\/[^/]+|marca\/[^/]+)$/.test(u.pathname) && /[?&]v=/.test(u.search); }
function esPagina(req, u){ return req.mode === 'navigate' && u.origin === self.location.origin && /\/tienda\.html$/.test(u.pathname); }

function guardar(nombre, req, res){
  if(!res || !(res.ok || res.type === 'opaque')) return Promise.resolve();
  return caches.open(nombre).then(function(c){ return c.put(req, res); });
}
function recortar(){
  return caches.open(C_FOTOS).then(function(c){
    return c.keys().then(function(k){ var sobran = k.length - MAX_FOTOS; return Promise.all(k.slice(0, Math.max(0, sobran)).map(function(r){ return c.delete(r); })); });
  });
}
function primeroGuardado(nombre, req, alGuardar){
  return caches.open(nombre).then(function(c){
    return c.match(req).then(function(g){
      if(g) return g;
      return fetch(req).then(function(res){ var copia = res.clone(); guardar(nombre, req, copia).then(alGuardar || function(){}); return res; });
    });
  });
}
function primeroRed(nombre, req, marcar){
  var red = fetch(req).then(function(res){ if(res.ok) guardar(nombre, req, res.clone()); return res; });
  var plazo = new Promise(function(ok){ setTimeout(ok, ESPERA_RED); });
  var guardado = function(){
    return caches.open(nombre).then(function(c){ return c.match(req); }).then(function(g){
      if(!g) return null;
      if(!marcar) return g;
      return g.blob().then(function(b){ var h = new Headers(g.headers); h.set('x-tt-guardado', '1'); h.set('Access-Control-Expose-Headers', 'x-tt-guardado'); return new Response(b, {status: 200, headers: h}); });
    });
  };
  return Promise.race([red.catch(function(){ return null; }), plazo.then(function(){ return 'plazo'; })]).then(function(r){
    if(r && r !== 'plazo' && r.ok) return r;
    return guardado().then(function(g){ return g || red; });
  });
}

self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(k){
    return Promise.all(k.filter(function(n){ return n.indexOf('tt-tienda-') === 0 && n.indexOf(VERSION) !== 0; }).map(function(n){ return caches.delete(n); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var req = e.request;
  if(req.method !== 'GET') return;
  var u = new URL(req.url);
  if(esFoto(u)) return e.respondWith(primeroGuardado(C_FOTOS, req, recortar));
  if(esArchivo(u)) return e.respondWith(primeroGuardado(C_ARCHIVOS, req));
  if(esFicha(u)) return e.respondWith(primeroGuardado(C_DATOS, req));
  if(esCatalogo(u)) return e.respondWith(primeroRed(C_DATOS, req, true));
  if(esPagina(req, u)) return e.respondWith(primeroRed(C_ARCHIVOS, req, false));
});
