# Florary Flowers & Events

Página pública y panel de cotizaciones de Florary (Cartagena de Indias), en **Next.js 16 + React 19 + TypeScript**.

| Ruta | Qué es |
|---|---|
| `/` | Página pública: servicios, proceso, Instagram y formulario que abre WhatsApp con el mensaje listo |
| `/panel` | Cotizaciones y cuentas de cobro con PDF A4 de la marca |
| `/panel/calcular` | Calculadora de arreglos con la fórmula del simulador del Excel de costos |
| `/panel/catalogo` | Arreglos de venta + 233 insumos con precio de compra |
| `/panel/ajustes` | Datos del negocio, pagos, firma, políticas, fórmula y respaldo |

## Desarrollo

```bash
npm ci          # instala exactamente lo del lockfile (sin scripts de instalación, ver .npmrc)
npm run dev     # http://localhost:5250
npm test        # pruebas de la lógica (fórmula, valor en letras, lista de WhatsApp, anticipos)
npm run typecheck
npm run build
```

## Estructura

```
app/(sitio)/        página pública (layout raíz propio)
app/(panel)/panel/  panel (layout raíz propio)
components/panel/   pantallas del panel
lib/                lógica pura y probada: formula.ts, numeroALetras.ts, lista.ts, negocio.ts
lib/almacen.ts      persistencia (hoy localStorage; punto único para cambiar a una API)
lib/insumosExcel.ts insumos generados desde "LISTADO DE PRECIOS NUEVO 2026.xlsx"
proxy.ts            CSP con nonce + bloqueo del panel en producción
```

## Seguridad

- **CSP estricta con nonce** por petición (`proxy.ts`), sin `unsafe-inline`. HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy` y `X-Frame-Options` en `next.config.ts`.
- **Fuentes servidas desde el propio sitio** (`next/font`): el navegador no llama a Google.
- **Nada de `dangerouslySetInnerHTML`**. El formulario público no envía datos a ningún servidor.
- **El panel responde 404 en producción** porque todavía no tiene inicio de sesión. Solo para una red privada se puede habilitar con `FLORARY_PANEL_SIN_LOGIN=permitir`. No publicarlo en internet así.
- **Dependencias** con versiones exactas, todas con más de 7 días de publicadas. `overrides` fija `sharp`, `caniuse-lite` y `baseline-browser-mapping`, que tenían versiones demasiado recientes. `npm audit`: 0 vulnerabilidades.

## Despliegue

`output: 'standalone'` genera un servidor Node para contenedor (Cloud Run, Azure App Service o AWS App Runner) con HTTPS. Variable opcional: `SITIO_URL` (URL pública, para Open Graph).

## Pendiente

- Fotos reales de montajes para reemplazar las ilustraciones.
- Backend con inicio de sesión y base de datos para usar el panel desde varios dispositivos.
- Confirmar con el negocio las dos fórmulas duplicadas del Excel (Ajustes → Fórmula).
