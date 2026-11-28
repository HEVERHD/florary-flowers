import { NextResponse, type NextRequest } from 'next/server';

/**
 * 1. Bloquea el panel en producción mientras no tenga inicio de sesión
 *    (se puede abrir a propósito con FLORARY_PANEL_SIN_LOGIN=permitir, solo en una red privada).
 * 2. Genera un nonce por petición y aplica una CSP estricta (guía oficial de Next.js 16).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const esPanel = pathname === '/panel' || pathname.startsWith('/panel/');
  if (esPanel && process.env.NODE_ENV === 'production' && process.env.FLORARY_PANEL_SIN_LOGIN !== 'permitir') {
    return new NextResponse('No encontrado', { status: 404, headers: { 'X-Robots-Tag': 'noindex' } });
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const esDev = process.env.NODE_ENV === 'development';
  const esHttps = request.nextUrl.protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${esDev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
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
