// Guarda la aplicación para que funcione sin conexión. Sube VERSION al publicar cambios.
const VERSION = 'medios-v6';
const SESION = 'medios-sesion';
const ARCHIVOS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
let token = null;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== SESION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// La página avisa de la sesión de Drive. Se guarda para no perderla si el navegador para este archivo.
self.addEventListener('message', e => {
  if (!e.data || !('token' in e.data)) return;
  token = e.data.token;
  e.waitUntil(caches.open(SESION).then(c => token ? c.put('token', new Response(token)) : c.delete('token')));
});
async function sesion() {
  if (token) return token;
  const r = await (await caches.open(SESION)).match('token');
  return token = r ? await r.text() : null;
}
// Vídeo y audio de Drive: se piden con la sesión del usuario y por trozos, para que empiecen enseguida.
async function medio(peticion, id) {
  const t = await sesion();
  if (!t) return new Response('', { status: 401 });
  const cabeceras = { Authorization: 'Bearer ' + t };
  const trozo = peticion.headers.get('Range');
  if (trozo) cabeceras.Range = trozo;
  const r = await fetch('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media&supportsAllDrives=true', { headers: cabeceras });
  if (r.status === 401) { token = null; (await caches.open(SESION)).delete('token'); }
  return r;
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const m = url.pathname.match(/\/drive-medio\/([\w-]+)$/);
  if (m) { e.respondWith(medio(e.request, m[1]).catch(() => new Response('', { status: 502 }))); return; }
  // Primero la red, para recibir las actualizaciones; sin conexión, la copia guardada.
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
