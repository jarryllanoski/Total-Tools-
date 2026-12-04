'use strict';

var ICONO = '../marca/icono-192.png?v=2';

function datos(e){
  try{
    var j = e.data ? e.data.json() : {};
    return (j && j.data) || j || {};
  }catch(_){
    return {};
  }
}

function urlSegura(u){
  try{
    var x = new URL(String(u || ''), self.location.href);
    if(x.origin === self.location.origin && /\/seguimiento\.html$/.test(x.pathname)) return x.href;
  }catch(_){}
  return new URL('../seguimiento.html', self.registration.scope).href;
}

self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function(e){
  var d = datos(e);
  var titulo = String(d.titulo || 'Total Tools').slice(0, 80);
  var cuerpo = String(d.cuerpo || 'Hay novedades en tu pedido.').slice(0, 180);
  e.waitUntil(self.registration.showNotification(titulo, {
    body: cuerpo,
    icon: ICONO,
    badge: ICONO,
    tag: String(d.tag || 'pedido').slice(0, 20),
    renotify: true,
    data: {url: urlSegura(d.url)}
  }));
});

self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var url = urlSegura(e.notification.data && e.notification.data.url);
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(function(lista){
    for(var i = 0; i < lista.length; i++){
      if(lista[i].url === url && 'focus' in lista[i]) return lista[i].focus();
    }
    return self.clients.openWindow(url);
  }));
});
