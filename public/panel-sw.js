// Service worker mínimo del panel: solo permite instalar la app en el escritorio.
// No guarda nada en caché (los datos del negocio son privados y siempre se piden al servidor).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => { /* sin caché: el navegador hace la petición normal */ });
