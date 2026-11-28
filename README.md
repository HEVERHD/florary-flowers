# Florary Flowers & Events

Página pública y panel de cotizaciones de Florary (Cartagena de Indias).

**Stack:** Next.js 16 · React 19 · TypeScript · Prisma 7 · PostgreSQL en Neon · Better Auth (Google) · Zod

| Ruta | Qué es |
|---|---|
| `/` | Página pública: servicios, proceso, Instagram y formulario que abre WhatsApp con el mensaje listo |
| `/panel` | Cotizaciones y cuentas de cobro con PDF A4 de la marca (requiere inicio de sesión) |
| `/panel/calcular` | Calculadora de arreglos con la fórmula del simulador del Excel de costos |
| `/panel/catalogo` | Arreglos de venta e insumos con precio de compra |
| `/panel/ajustes` | Datos del negocio, pagos, firma, políticas, fórmula y respaldo |
| `/api/datos`, `/api/sync` | API del panel (sesión + miembro + RLS) |
| `/api/auth/*` | Better Auth (inicio de sesión con Google) |

## Puesta en marcha

### 1. Neon (PostgreSQL)

> ⚠ Neon es un proveedor externo. El estándar de seguridad aprueba GCP, Azure o AWS: confirmarlo con quien administra la seguridad (alternativa: Neon desde Azure Marketplace).

1. En neon.tech, crea un proyecto en **una región de AWS** (por ejemplo `us-east-1`). El rol dueño es `neondb_owner`.
2. Crea una rama aparte para pruebas (**Branches → Create branch**, por ejemplo `pruebas`). Ahí corre la prueba de aislamiento, nunca en producción.
3. Copia `.env.example` a `.env` y pon en `MIGRACIONES_DATABASE_URL` la conexión **sin pooling** del rol dueño.
4. Aplica las migraciones (tablas + RLS):
   ```bash
   npm run db:migrar
   ```
5. Crea el rol de la app **por SQL**:
   ```bash
   npm run db:rol-app
   ```
   **No lo crees desde la consola de Neon** (Roles → New role): ahí los roles nacen con `BYPASSRLS`, `CREATEDB` y `CREATEROLE`, y como miembros de `neon_superuser`, lo que anula el RLS, y el rol dueño no puede quitárselos. El script crea `florary_app` sin esos privilegios, con permisos mínimos (solo DML), lo verifica y escribe `DATABASE_URL` (con pooling) en `.env` sin mostrar la contraseña. En producción, guarda esa conexión en el gestor de secretos.

### 2. Google (inicio de sesión)

1. Google Cloud Console → **APIs y servicios → Pantalla de consentimiento OAuth**: tipo *Externo*, nombre "Florary".
2. **Credenciales → Crear credenciales → ID de cliente OAuth → Aplicación web**.
   - Orígenes autorizados: `http://localhost:5250` (y la URL de producción).
   - URI de redirección: `http://localhost:5250/api/auth/callback/google` (y `https://TU-DOMINIO/api/auth/callback/google`).
3. Copia el ID y el secreto a `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`, y genera `BETTER_AUTH_SECRET` (el comando está en `.env.example`).

### 3. Negocio y miembros

```bash
# en .env: FLORARY_MIEMBROS="inflorary@gmail.com,otro@gmail.com"
npm run db:semilla
```

Crea el negocio y carga el catálogo y los 233 insumos del Excel. **Solo los correos de `FLORARY_MIEMBROS` pueden entrar.** Para agregar alguien más, súmalo a la lista y vuelve a correr la semilla: es idempotente.

### 4. Desarrollo

```bash
npm ci
npm run dev        # http://localhost:5250
npm test           # lógica + API (401/403/400/429) + aislamiento RLS si hay TEST_*_DATABASE_URL
npm run typecheck
npm run build
```

Para traer datos del prototipo: **Ajustes → Restaurar respaldo** con el JSON descargado del prototipo.

## Seguridad

- **Acceso:** Google + lista de miembros (`user.validateUserInfo`, revisada en cada inicio de sesión). Sesión en cookie HttpOnly y Secure (en producción) guardada en la base. El layout del panel y la API verifican sesión y membresía en cada petición.
- **Base de datos:** RLS **forzado** en `negocio`, `miembro`, `documento`, `catalogo` e `insumo`. La app usa `florary_app`, sin DDL ni BYPASSRLS. El negocio se resuelve en el servidor desde la sesión; nunca se acepta del cliente. Migraciones con el rol dueño, desde el pipeline.
- **API:** validación con Zod (esquema estricto), Prisma parametrizado, defensa CSRF por `Origin`, límite de 120 solicitudes por minuto (429) y errores RFC 9457 sin detalle interno.
- **Web:** CSP con nonce (`proxy.ts`), HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` y fuentes servidas desde el propio sitio. Sin `dangerouslySetInnerHTML`.
- **Precios de compra** solo en la base de datos, detrás del login. `lib/insumosExcel.ts` lo usa únicamente la semilla y no llega al navegador.
- **Dependencias:** versiones exactas, todas con más de 7 días de publicadas; `overrides` para transitivas recientes o vulnerables. `npm audit`: 0 vulnerabilidades. Los scripts de instalación están bloqueados (`.npmrc`); `prisma` y `@prisma/engines` traen uno que descarga el motor de migraciones (binario oficial, solo para desarrollo y CI).

## Despliegue

`output: 'standalone'` genera un contenedor Node para **Cloud Run, Azure App Service o AWS App Runner** (Vercel no está permitido). Secretos en el gestor de la nube (Secret Manager, Key Vault o Secrets Manager); `npm run db:migrar` desde el pipeline con OIDC.

## Pendiente

- Correr la prueba de aislamiento RLS contra la rama de pruebas de Neon.
- Fotos reales de montajes en la página pública.
- Confirmar con el negocio las dos fórmulas duplicadas del Excel (Ajustes → Fórmula).
- Desconectar el despliegue automático de Vercel.
