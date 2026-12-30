# Ventura Stack — Documentación Técnica

> React Router v8 · Cloudflare Workers · Bun · Tailwind CSS v4 · shadcn/ui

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
| **Hosting**    | Cloudflare Workers + Static Assets (nativo)   |
| **Build**      | Vite 8 + `@cloudflare/vite-plugin`            |
| **Estilos**    | Tailwind CSS v4 + shadcn/ui + MagicUI         |
| **Lenguaje**   | TypeScript 7                                  |
| **Base de datos** | PostgreSQL + Drizzle ORM (`postgres-js`)     |
| **Validación** | Zod                                           |
| **Seguridad**  | Honeypot · rate-limit nativo · secure-headers |
| **Calidad**    | Biome (lint + formato)                        |
| **Animaciones**| Framer Motion + View Transition API           |

---

## PostgreSQL y Hyperdrive

El stack usa PostgreSQL con Drizzle ORM y una conexión directa mediante `DATABASE_URL`. Esta es la configuración adecuada para desarrollo local, migraciones y las primeras etapas del producto.

Cuando el ERP crezca en consultas concurrentes desde Cloudflare Workers, se recomienda incorporar **Cloudflare Hyperdrive**. Hyperdrive reutiliza conexiones hacia PostgreSQL y evita que múltiples aislamientos del Worker abran conexiones directas al proveedor de base de datos.

### Cómo se manejan las conexiones

| Dónde | Conexiones |
| --- | --- |
| Node/Bun (`bun run dev`, `preview`) | Un pool compartido: 5 en desarrollo, 10 en producción |
| Workers | Una por petición, compartida por todas sus consultas |

Workers no permite reutilizar un socket entre peticiones. El middleware de `app/root.tsx` abre un
ámbito por petición (`app/utils/request-scope.server.ts`) y `db` guarda ahí su conexión. Dentro de
`db.transaction` usa siempre `tx`: una consulta con `db` se quedaría esperando a la transacción.

En producción, 200 peticiones simultáneas siguen siendo 200 conexiones, así que pon un pooler
delante. Con Neon, usa la URL con `-pooler` como `DATABASE_URL` del Worker y la URL directa para
las migraciones.

### Cuándo pasar a Hyperdrive

La adopción se deja intencionalmente para una fase posterior, cuando haya carga real que la justifique. La migración prevista es:

1. Crear una configuración Hyperdrive apuntando al PostgreSQL de producción.
2. Declarar el binding `HYPERDRIVE` en `wrangler.toml`.
3. Usar `env.HYPERDRIVE.connectionString` en producción.
4. Mantener `DATABASE_URL` para desarrollo local, Drizzle Kit y migraciones.

### Local database and migration workflow

`.env` is the single source of local variables: `bun run dev`, `bun run dev:cloudflare`, Drizzle Kit and the scripts all read it. By default it points to PostgreSQL in Docker.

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

# Same app on the Cloudflare Workers runtime
bun run dev:cloudflare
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

Do not delete `app/drizzle/migrations/` or `meta/_journal.json`: Drizzle uses that history to generate the next delta, and PostgreSQL records which migrations have already run. `db:push:local` is only for disposable local experiments; it must not replace versioned migrations or be used against Neon/production.

### Limpieza de datos caducados

Un cron diario (`[triggers]` en `wrangler.toml`, función `scheduled` de `workers/app.ts`) borra las
sesiones y los códigos de verificación caducados. Solo corre en Cloudflare; para probarlo en local,
abre `/cdn-cgi/handler/scheduled` con `bun run preview:cloudflare`.

### Actualizar una base anterior a la migración 0003

La migración añade claves foráneas y restricciones únicas, y se detiene sin cambiar nada si hay
datos que no las cumplen. Las sesiones de usuarios que ya no existen se pueden borrar sin riesgo:

```sql
DELETE FROM "session" WHERE "userId" NOT IN (SELECT id FROM users);
```

Los roles repetidos o inexistentes de `role-user` y `role_permissions` conviene revisarlos a mano.

---

## Variables de entorno y secrets

| Archivo | Para qué | ¿En git? |
| --- | --- | --- |
| `.env` | Todo el desarrollo local; lo crea `bun run setup` | No |
| `.secrets.production` | Secrets del Worker de producción | No |
| `.secrets.dev` | Secrets de `[env.dev]` (staging) | No |

Los secrets del Worker se suben todos juntos. La primera vez, el comando crea el archivo con
los aleatorios ya generados; rellena el resto y repítelo:

```bash
bun run secrets:push             # producción
bun run secrets:push --env dev   # staging
```

No sube nada si hay valores vacíos, de ejemplo o una base de datos en localhost.

Los obligatorios se declaran en `secrets.required` de `wrangler.toml`. Si falta alguno en
Cloudflare, `wrangler deploy` se detiene: súbelos **antes del primer deploy**.

> `.dev.vars` es opcional: si existe, `dev:cloudflare` lo usa **en lugar de** `.env`. Solo hace
> falta para dar otros valores a workerd, por ejemplo una base de datos de Neon.

> `preview:cloudflare` y los tests e2e corren en modo producción: con los secrets `dev_*` de
> ejemplo responden 500. `bun run setup` ya los crea aleatorios.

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
├── workers/                        # ★ Entry del Cloudflare Worker (nativo)
│   ├── app.ts                      #   fetch() + middleware (rate-limit, headers, logger)
│   └── logger.ts                   #   Epic logger con colores (solo dev)
│
├── public/                         # Archivos estáticos (los sirve la plataforma)
│   ├── favicons/
│   ├── icons/
│   └── images/
│
├── server/                         # Puente de contexto server-side
│   └── context.ts                  #   getLoadContext (env validado + bindings CF)
│
├── vite.config.ts                  # Vite + React Router + @cloudflare/vite-plugin
├── tsconfig.json                   # TypeScript config (paths "@/")
├── wrangler.toml                   # Config del Worker (assets, ratelimits, secrets)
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

## Cloudflare Workers

### Arquitectura de Despliegue

```
[Browser] → Static Assets (gratis, edge) → Cloudflare Worker (SSR)
                  │                              │
            build/client/                  workers/app.ts
            (HTML, CSS, JS)         (middleware + React Router SSR)
```

> Los assets se sirven **antes** que el Worker (gratis e ilimitado). Si no hay
> asset en la ruta, cae al Worker. Esto elimina el bug de entrega de assets que
> tenía el adaptador de Hono sobre Pages.

### Configuración de Vite

```typescript
// vite.config.ts
export default defineConfig({
    plugins: [
        cloudflare({ viteEnvironment: { name: 'ssr' } }),
        reactRouter(),
        tailwindcss(),
        tsconfigPaths(),
        // iconsSpritesheet(...)
    ],
});
```

> El plugin de Cloudflare se activa solo con el modo `cloudflare`. Docker es el flujo normal de desarrollo y workerd queda disponible para validar Cloudflare y Neon.

### Comandos

| Comando              | Uso                                        |
| -------------------- | ------------------------------------------ |
| `bun run dev`        | Desarrollo local con Node/Bun y PostgreSQL en Docker |
| `bun run dev:cloudflare` | Desarrollo en workerd, el runtime de Cloudflare |
| `bun run build`      | Build local sin runtime de Cloudflare |
| `bun run build:cloudflare` | Build para Cloudflare Workers |
| `bun run preview`    | Build + `vite preview` (Node)              |
| `bun run preview:cloudflare` | Lo mismo, con el Worker en local   |
| `bun run deploy`     | Build + `wrangler deploy` (manual)         |
| `bun run secrets:push` | Sube los secrets del Worker a Cloudflare |
| `bun run typecheck`  | `wrangler types` + `react-router typegen` + `tsc` |
| `bun run lint`       | Biome check (lint + formato)               |
| `bun run format`     | Biome check --write (auto-fix)             |

### CI/CD con GitHub Actions

El deploy se gestiona en **un solo job** (`.github/workflows/deploy.yml`). Build y
deploy van JUNTOS porque `wrangler deploy` necesita la config redirigida que
genera el build (`.wrangler/deploy/config.json` → `build/server/wrangler.json`),
que no viaja entre jobs.

```
git push main → GitHub Actions (un job):
  ┌────────────────────────────────────────────────┐
  │  • Checkout · Setup Bun · bun install           │
  │  • Typecheck                                    │
  │  • Build                                        │
  │  • wrangler deploy     ← solo si push a main    │
  └────────────────────────────────────────────────┘
```

- **Pull Requests** → typecheck + build (sin deploy)
- **Push a main** → typecheck + build + `wrangler deploy` a Cloudflare Workers

El deploy está desactivado hasta que crees la **variable** `CLOUDFLARE_DEPLOY` con valor `true`
(GitHub → Settings → Secrets and variables → Actions → Variables).

**Secrets requeridos** (GitHub → Settings → Secrets → Actions):
- `CLOUDFLARE_API_TOKEN` — Token con permiso **Workers Scripts: Edit**
- `CLOUDFLARE_ACCOUNT_ID` — Account ID de Cloudflare

> No hace falta conectar el repo en el dashboard: el GitHub Action es el CI/CD. El Worker
> se crea al subir sus secrets, que deben estar puestos antes del primer deploy.

### Worker Entry Point

```typescript
// workers/app.ts — entry nativo del Worker
import { createRequestHandler } from 'react-router'
import { getLoadContext } from '../server/context'

const handler = createRequestHandler(
    () => import('virtual:react-router/server-build'),
    import.meta.env.MODE,
)

export default {
    async fetch(request, env, ctx) {
        // middleware nativo: trailing-slash, rate-limit, secure-headers, logger…
        return handler(request, getLoadContext(env))
    },
} satisfies ExportedHandler<Env>
```

Los **bindings de Cloudflare** (`env`) llegan directos a `getLoadContext` y de ahí
a `context.cloudflare.env` en loaders/actions — sin el puente de Hono.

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
- **Node.js** ≥ 18 (para Wrangler compatibility)

### Inicio rápido

```bash
# Instalar dependencias
bun install

# Desarrollo local
bun run dev

# Type checking
bun run typecheck

# Preview con Wrangler (simula Cloudflare)
bun run preview:cloudflare
```

### Notas importantes

- **No usar npm** — El proyecto usa exclusivamente Bun (`bun.lock`)
- `package-lock.json` está en `.gitignore`
- El type generation de React Router se ejecuta con `react-router typegen`
- Los tipos generados se guardan en `.react-router/types/`
