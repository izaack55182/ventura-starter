import { type Config, defineConfig } from 'drizzle-kit'

// drizzle-kit carga .env por su cuenta; env.server depende de Vite y aquí no está disponible
const url = process.env.DATABASE_URL
if (!url) throw new Error('DATABASE_URL is required')

export default defineConfig({
	schema: 'app/drizzle/schema/*',
	dialect: 'postgresql',
	casing: 'snake_case',
	out: 'app/drizzle/migrations',
	dbCredentials: {
		url,
	},
	verbose: true,
	strict: true,
}) satisfies Config
