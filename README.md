# Ventura Stack — Documentación Técnica

> React Router v8 · Bun · PostgreSQL · Tailwind CSS v4 · shadcn/ui

<div align="center">
  <img src="./public/images/logo/ventura-long-dark.svg" alt="Arquitectura del Ventura Stack" width="100%" />
</div>

## Inspiración
Este stack nació adoptando las mejores ideas, convenciones y patrones de arquitectura de grandes proyectos de la comunidad:
- **[The Epic Stack](https://github.com/epicweb-dev/epic-stack):** Nos inspiramos en su enfoque "baterías incluidas", adoptando sus sólidos patrones de autenticación, gestión de base de datos, estructuración de directorios por dominios lógicos (Features) y buenas prácticas enfocadas a producción.
- **[TanStack](https://tanstack.com/):** Tomamos su filosofía de simplicidad, rendimiento sin compromisos, modularidad y DX (Developer Experience) de primer nivel para construir la mejor base posible.

---

## Stack Tecnológico

| Capa           | Tecnología                                    |
| -------------- | --------------------------------------------- |
| **Runtime**    | Bun (local + CI)                              |
| **Framework**  | React Router v8 (SSR, framework mode)         |
| **Hosting**    | VPS (servidor propio)                         |
| **Build**      | Vite 8                                        |
| **Estilos**    | Tailwind CSS v4 + shadcn/ui + MagicUI         |
| **Lenguaje**   | TypeScript 7                                  |
| **Base de datos** | PostgreSQL + Drizzle ORM (`postgres-js`)     |
| **Validación** | Zod                                           |
| **Seguridad**  | Honeypot · CSP con nonce · passkeys · 2FA      |
| **Calidad**    | Biome (lint + formato)                        |
| **Animaciones**| Framer Motion + View Transition API           |

---

## PostgreSQL

El stack usa PostgreSQL con Drizzle ORM y una conexión directa mediante `DATABASE_URL`. El proceso
del servidor comparte un único pool entre todas las peticiones: 5 conexiones en desarrollo y 10 en
producción (`app/utils/db.server.ts`).

### Local database and migration workflow

`.env` is the single source of local variables: `bun run dev`, Drizzle Kit and the scripts all read it. By default it points to PostgreSQL in Docker.

```bash
# First run: create .env without overwriting an existing one
bun run setup

# Normal development with local PostgreSQL
bun run db:up
bun run db:migrate
bun run db:seed
bun run dev

# Make an existing user an administrator
bun run db:seed --admin user@example.com
```

Schema changes in `app/drizzle/schema/` are incremental:

```bash
# Creates only the next schema delta
bun run db:generate -- --name add-invoices

# Verifies migration snapshots and the journal
bun run db:check

# Applies only migrations that are still pending
bun run db:migrate
```

Do not delete `app/drizzle/migrations/` or `meta/_journal.json`: Drizzle uses that history to generate the next delta, and PostgreSQL records which migrations have already run. `db:push:local` is only for disposable local experiments; it must not replace versioned migrations or be used against production.

### Limpieza de datos caducados

`deleteExpiredAuthData` (`app/features/security/authentication/server/cleanup.server.ts`) borra las
sesiones y los códigos de verificación caducados. El servidor la ejecuta en producción
al arrancar y cada 24 horas (`server/utils/cleanup.ts`).

### Actualizar una base anterior a la migración 0003

La migración añade claves foráneas y restricciones únicas, y se detiene sin cambiar nada si hay
datos que no las cumplen. Las sesiones de usuarios que ya no existen se pueden borrar sin riesgo:

```sql
DELETE FROM "session" WHERE "userId" NOT IN (SELECT id FROM users);
```

Los roles repetidos o inexistentes de `role-user` y `role_permissions` conviene revisarlos a mano.

---

## Variables de entorno y secrets

En local salen de `.env`, que crea `bun run setup` y no se sube a git. En el VPS, define las mismas
variables en el entorno del servidor. `app/utils/env.server.ts` las valida: si falta alguna, la app no arranca y dice cuál.

En producción define también `APP_URL` con tu dominio (`https://midominio.com`). De ahí salen los
enlaces de los correos, el dominio de las passkeys y las URLs de SEO.

> En modo producción la app no arranca si falta alguna variable o si los secrets son los `dev_*` de
> ejemplo. `bun run setup` ya los crea aleatorios.

---

## Estructura del Proyecto

```
Ventura-stack/
├── app/
│   ├── root.tsx                    # Layout raíz, tema, meta tags, ENV
│   ├── routes.ts                   # Router central (compone todas las features)
│   ├── entry.server.tsx            # SSR entry point
│   │
│   ├── features/                   # ★ Módulos de negocio
│   │   ├── marketing/              #   Landing page (home pública, SEO)
│   │   ├── security/               #   Login, flujo de autenticación
│   │   ├── core/                   #   Dashboard principal y navegación app
│   │   ├── crm/                    #   Cliente, leads, oportunidades
│   │   ├── user/                   #   Gestión de cuenta y perfil
│   │   ├── settings/               #   Configuración global de la app
│   │   ├── accounting/             #   Contabilidad y finanzas
│   │   ├── inventory/              #   Inventario y stock
│   │   ├── invoicing/              #   Facturación
│   │   └── analytics/              #   KPIs, paneles analíticos
│   │
│   ├── routes/
│   │   └── layout/                 # Layouts compartidos para grupos de rutas
│   │       ├── layout-public.tsx   #   Layout público (landing, marketing)
│   │       ├── layout-app.tsx      #   Layout de aplicación autenticada (/c)
│   │       └── components/         #   Header, sidebar, footer públicos, etc.
│   │
│   ├── components/                 # Componentes globales reutilizables
│   │   ├── ui/                     #   shadcn/ui + MagicUI (genéricos)
│   │   ├── epic-progress.tsx       #   Barra de progreso global
│   │   └── error-boundary.tsx      #   Error boundary global
│   │
│   ├── utils/                      # Utilidades compartidas
│   │   ├── env.server.ts           #   Variables de entorno
│   │   ├── color-scheme.server.ts  #   Cookie de tema (server-only)
│   │   ├── client-hints.tsx        #   Client hints del navegador
│   │   ├── headers.server.ts       #   Utilidades de headers
│   │   └── misc.ts                 #   Helpers varios (dominio, etc.)
│   │
│   ├── utils/hooks/                # Custom hooks
│   │   └── use-mobile.tsx
│   │
│   └── styles/                     # CSS global
│       ├── tailwind.css            #   Tokens, temas, View Transition CSS
│       └── font.css                #   Tipografía
│
├── public/                         # Archivos estáticos 
│   ├── favicons/
│   ├── icons/
│   └── images/
│
├── server/                         # Código del servidor
│   ├── index.ts                    #   Servidor Hono (en desarrollo)
│   ├── context.ts                  #   getLoadContext (env validado)
│   ├── middleware/                 #   Rate limit, cabeceras, trailing slash, logger
│   └── utils/                      #   Entorno y monitoreo
│
├── vite.config.ts                  # Vite + React Router
├── tsconfig.json                   # TypeScript config (paths "@/")
├── components.json                 # Configuración shadcn/ui
└── package.json
```

---

## Arquitectura Modular (Features)

Cada feature es un módulo independiente con sus propias rutas, componentes y lógica de dominio.

### Estructura de una Feature

```
app/
└── features/
    └── [feature-name]/
        ├── routes.ts[x]         # Definición de rutas del módulo
        ├── routes/              # (opcional) Subrutas de la feature
        │   └── index.tsx
        ├── components/          # Componentes exclusivos de la feature
        │   └── ...
        └── [sub-feature]/       # (opcional) Sub-módulos adicionales
            ├── routes/
            └── components/
```

### Registro de Rutas (router central)

Cada feature exporta un array de rutas que se compone en `app/routes.ts`.  
Convenciones de URL:

- `/` → rutas públicas (marketing)
- `/c/*` → aplicación autenticada (core, crm, accounting, etc.)
- `/r/*` → resource routes (acciones como cambio de tema)

Ejemplo real simplificado de `app/routes.ts`:

```typescript
import { layout, prefix, type RouteConfig, route } from '@react-router/dev/routes'
import { accountingRoutes } from './features/accounting/routes'
import { analyticsRoutes } from './features/analytics/routes'
import { coreRoutes } from './features/core/routes'
import { crmRoutes } from './features/crm/routes'
import { inventoryRoutes } from './features/inventory/routes'
import { invoicingRoutes } from './features/invoicing/routes'
import { marketingRoutes } from './features/marketing/routes'
import { securityRoutes } from './features/security/routes'
import { settingsRoutes } from './features/settings/routes'
import { userRoutes } from './features/user/routes'

export default [
  // 1. PUBLIC / MARKETING
  ...marketingRoutes,

  // 2. AUTHENTICATION (SECURITY)
  ...securityRoutes,

  // 3. APPLICATION (CENTRALIZED)
  ...prefix('c', [
    layout('routes/layout/layout-app.tsx', [
      ...coreRoutes,
      ...crmRoutes,
      ...userRoutes,
      ...settingsRoutes,
      ...accountingRoutes,
      ...inventoryRoutes,
      ...invoicingRoutes,
      ...analyticsRoutes,
    ]),
  ]),

  // 4. RESOURCE ROUTES
  ...prefix('r', [
    route('color-scheme', 'routes/resource/color-scheme.tsx'),
  ]),

  // 5. SYSTEM / ERRORS
  route('404', 'routes/404.tsx'),
  route('500', 'routes/500.tsx'),
  route('*', 'routes/catch-all.tsx'),
] satisfies RouteConfig
```

### Ejemplo: Feature Marketing (Home pública)

```typescript
// app/features/marketing/home/routes/index.tsx
import type { MetaFunction } from 'react-router'
import Home from '../components/home'

export async function loader() {
  return { title: 'Ventura Stack - Home' }
}

export default function Index() {
  return <Home />
}

export const meta: MetaFunction<typeof loader> = ({ data }) => {
  return [{ title: data?.title ?? 'Ventura Stack' }]
}
```

### Agregar una nueva Feature

1. Crear `app/features/[nombre]/routes.ts[x]` exportando un array de rutas.
2. Crear `app/features/[nombre]/components/` con los componentes específicos.
3. Importar la nueva feature y hacer `...miNuevaFeatureRoutes` en `app/routes.ts`.

---

## Comandos y CI

| Comando              | Uso                                        |
| -------------------- | ------------------------------------------ |
| `bun run dev`        | Desarrollo local con PostgreSQL en Docker  |
| `bun run build`      | Build de producción                        |
| `bun run preview`    | Build + servidor de producción en :4173     |
| `bun run typecheck`  | `react-router typegen` + `tsc`             |
| `bun run start`      | Servidor de producción (tras `build`)      |
| `bun run lint`       | Biome check (lint + formato)               |
| `bun run format`     | Biome check --write (auto-fix)             |

Los PRs pasan lint, typecheck, tests y build (`.github/workflows/ci.yml`). Con la
variable `VPS_DEPLOY=true` en GitHub, cada push despliega: `vps-main` a producción (`/var/www/ventura-production`) y `vps-dev` a staging
(`/var/www/ventura-staging`). También necesitan los secrets `VPS_HOST`, `VPS_USERNAME` y `VPS_SSH_KEY`.

## Despliegue en el VPS

| Archivo | Qué levanta |
| --- | --- |
| `docker-compose.proxy.yml` + `Caddyfile` | Caddy con HTTPS automático, compartido |
| `docker-compose.production.yml` | App, PostgreSQL y migraciones de producción |
| `docker-compose.staging.yml` | Lo mismo para staging, con su propia base |

Con el DNS ya apuntando al VPS, la primera vez:

```bash
cp .env.proxy.example .env.proxy                 # rellena los valores
cp .env.production.example .env.production       # rellena los valores
chmod 600 .env.proxy .env.production

docker network create proxy
docker compose --env-file .env.production -f docker-compose.production.yml up -d --build --wait
docker compose --env-file .env.proxy -f docker-compose.proxy.yml up -d
```

Para actualizar, migra antes de reemplazar la app. Si la migración falla, detente ahí: la versión
anterior sigue funcionando. Con `up --build` directo, en cambio, la web se quedaría caída.

```bash
docker compose --env-file .env.production -f docker-compose.production.yml build &&
docker compose --env-file .env.production -f docker-compose.production.yml run --rm migrate &&
docker compose --env-file .env.production -f docker-compose.production.yml up -d --wait
```

Para crear los roles y el primer administrador:

```bash
docker compose --env-file .env.production -f docker-compose.production.yml exec web bun run db:seed --admin tu@correo.com
```

---

## Sistema de Temas (Dark/Light)

### Flujo

```
Cookie `kb-color-scheme` (httpOnly, firmada) ──┐
prefers-color-scheme (client hint)           ──┤
                                               ▼
                       root.tsx loader → resuelve  theme: "light" | "dark"
                                               ▼
                  root.tsx Layout → <Document>     ← <html class={theme}>
                                               ▼
         ColorSchemeSwitch (Componente)      ─ fetcher.submit({ colorScheme }) ─►
                                               ▼
              /r/color-scheme  action()  ← valida con Zod + Set-Cookie
```

**Resiliencia (sin parpadeo, incluso si el loader raíz cae):**

1. `App` espeja el tema resuelto en `localStorage.theme` en cada render.
2. Un **script inline anti-FOUC** en el `<head>` aplica el tema **antes del primer
   paint**: lee `localStorage.theme` y, si no hay, cae al `prefers-color-scheme` del SO.
3. En el **ErrorBoundary** (loader raíz sin datos) la cookie es `httpOnly` y no se
   puede leer desde el cliente → ese script es el que restaura la preferencia, por eso
   la página de error también respeta el tema.

### Componentes del Sistema

| Archivo | Responsabilidad |
| --- | --- |
| `app/utils/color-scheme.server.ts` | Cookie `kb-color-scheme` (httpOnly + firmada): `getColorScheme`/`setColorScheme` |
| `app/utils/client-hints.tsx` | Detecta `prefers-color-scheme` (+ time-zone, reduced-motion) |
| `app/root.tsx` loader | Resuelve tema: cookie → client hint → "light" |
| `app/root.tsx` Layout/Document | `<html class={theme}>` + script anti-FOUC en `<head>` |
| `app/root.tsx` App | Espeja `localStorage.theme` (fuente del fallback en error) |
| `app/routes/resource/color-scheme.tsx` | `action` en `/r/color-scheme` (Zod + Set-Cookie); hooks `useTheme`/`useOptionalTheme`; componente `<ColorSchemeSwitch>` |

### Paleta de Colores (OKLCH)

Definida en `styles/tailwind.css` usando **OKLCH** para mayor consistencia perceptual:

- **Light:** Fondo blanco puro `oklch(1 0 0)`, texto negro suave `oklch(0.1 0 0)`
- **Dark:** Fondo oscuro `oklch(0.1 0 0)`, texto blanco suave `oklch(0.98 0 0)`
- **Sistema monocromático** con acentos semánticos (destructive en rojo desaturado)



## UI & Componentes

### Stack de UI

- **shadcn/ui** — Componentes base (Button, Separator, Tooltip, etc.)
- **MagicUI** — Componentes animados (Dock)
- **Lucide React** — Iconografía
- **Framer Motion** — Animaciones complejas
- **CVA** (class-variance-authority) — Variantes de componentes

### Alias de importación

```json
// tsconfig.json
"paths": {
    "@/*": ["./app/*"]
}
```

Uso: `import { Button } from "@/components/ui/button"`

### Configuración shadcn

Definida en `components.json` — utilidades en `@/lib/utils`, componentes en `@/components/ui`.

---

## Desarrollo Local

### Requisitos

- **Bun** (runtime y package manager)

### Inicio rápido

```bash
# Instalar dependencias
bun install

# Desarrollo local
bun run dev

# Type checking
bun run typecheck

# Preview del build de producción
bun run preview
```

### Notas importantes

- **No usar npm** — El proyecto usa exclusivamente Bun (`bun.lock`)
- `package-lock.json` está en `.gitignore`
- El type generation de React Router se ejecuta con `react-router typegen`
- Los tipos generados se guardan en `.react-router/types/`
