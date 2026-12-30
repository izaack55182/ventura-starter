# create-ventura

Crea un proyecto nuevo con el **Ventura Stack** (React Router v8 + Bun + Tailwind v4) en un solo comando.

```bash
bunx create-ventura@latest mi-app
cd mi-app
bun run dev
```

Opciones:

```bash
bunx create-ventura@latest mi-app --name "Mi App"   # nombre visible del proyecto
bunx create-ventura@latest mi-app --target vps      # dónde se desplegará
```

| `--target` | Despliegue |
| --- | --- |
| `cloudflare` (por defecto) | Cloudflare Workers |
| `vps` | Servidor propio con Docker, Bun y Caddy |

Si no indicas `--target`, el comando te lo pregunta.

Qué hace:

1. Descarga el template (sin historial de git).
2. `git init` + `bun install` (instala los git hooks vía `prepare`).
3. Genera secrets aleatorios en `.env` y renombra el proyecto, incluidos los archivos de despliegue.
4. Deja un commit inicial limpio.

Requisitos: [Bun](https://bun.sh) y `tar` (incluido en Windows 10+, macOS y Linux).
