# syntax=docker/dockerfile:1

FROM oven/bun:1.4.0 AS base
WORKDIR /app

# Dependencias de producción: lo único de node_modules que llega a la imagen final
FROM base AS deps
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts --production

# Build phase
FROM base AS build
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --ignore-scripts

COPY . .
# Para subir los source maps a Sentry, pasa el token como secret y no como ARG:
#   docker build --secret id=SENTRY_AUTH_TOKEN,env=SENTRY_AUTH_TOKEN .
#   RUN --mount=type=secret,id=SENTRY_AUTH_TOKEN,env=SENTRY_AUTH_TOKEN bun run build
ENV NODE_ENV=production
RUN bun run build

# Runner phase
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=3000

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/build ./build
# Para ejecutar las migraciones y el seed dentro del contenedor
COPY package.json tsconfig.json ./
COPY app ./app
COPY scripts ./scripts

USER bun
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
	CMD ["bun", "-e", "const r = await fetch(`http://127.0.0.1:${process.env.PORT}/r/healthcheck`); process.exit(r.ok ? 0 : 1)"]

CMD ["bun", "./build/server/index.js"]
