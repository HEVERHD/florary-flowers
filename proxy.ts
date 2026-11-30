import { NextResponse, type NextRequest } from 'next/server';

/**
 * Genera un nonce por petición y aplica una CSP estricta (guía oficial de Next.js 16).
 * El acceso al panel lo controla su layout (sesión de Google + lista de miembros) y la API.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const esDev = process.env.NODE_ENV === 'development';
  const esHttps = request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${esDev ? " 'unsafe-eval'" : ''}`,
    // En desarrollo, las herramientas de Next (indicador y overlay de errores) inyectan estilos en línea.
    // Si hay nonce, el navegador ignora 'unsafe-inline', por eso en dev va sin nonce. Producción queda estricta.
    esDev ? "style-src 'self' 'unsafe-inline'" : `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data: https://res.cloudinary.com", // fotos de eventos (Cloudinary)
    "media-src 'self' https://res.cloudinary.com", // video del inicio (Cloudinary)
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'", // service worker del panel (app instalable)
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    esHttps ? 'upgrade-insecure-requests' : '',
  ].filter(Boolean).join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|assets|favicon.ico).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
