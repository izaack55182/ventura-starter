import { z } from 'zod'

/** Vacía (`CLAVE=`) cuenta como no definida. */
const optional = z
	.string()
	.optional()
	.transform((value) => value || undefined)

const envSchema = z.object({
	NODE_ENV: z
		.enum(['production', 'development', 'preview', 'test'] as const)
		.default('development'),
	APP_ENV: z.enum(['development', 'staging', 'production', 'preview']).default('development'),

	// Dominio público, sin ruta. Obligatorio en producción; en desarrollo sale de la petición
	APP_URL: optional.pipe(
		z
			.string()
			.url('debe ser una URL, por ejemplo https://midominio.com')
			.regex(/^https?:\/\//, 'debe empezar por https://')
			.transform((value) => new URL(value).origin)
			.optional()
	),

	// BASE DE DATOS
	DATABASE_URL: z.string().min(1, 'está vacía'),

	// SECRETS: initEnv rechaza los de ejemplo en producción
	COOKIE_SECRET: z.string().min(1, 'está vacía'),
	SESSION_SECRET: z.string().min(1, 'está vacía'),
	HONEYPOT_SECRET: z.string().min(1, 'está vacía'),

	// CORREO: con un valor `MOCK_*` no se envía nada
	RESEND_API_KEY: z.string().min(1, 'está vacía'),

	// SENTRY: sin DSN no envía nada
	SENTRY_DSN: optional,

	// SEO
	ALLOW_INDEXING: z.enum(['true', 'false']).optional(),
})

export type ServerEnv = z.infer<typeof envSchema>
let env: ServerEnv

const SECRET_KEYS = ['COOKIE_SECRET', 'SESSION_SECRET', 'HONEYPOT_SECRET'] as const

/** Reglas que solo aplican en producción; en desarrollo valen los valores de `.env.example`. */
function getProductionErrors(source: Record<string, string | undefined>) {
	const errors: Record<string, string[]> = {}
	for (const key of SECRET_KEYS) {
		// Los valores de ejemplo están en el repositorio: con ellos cualquiera podría firmar cookies
		if (/^dev[_-]/.test(source[key] ?? '')) errors[key] = ['es el valor de ejemplo']
	}
	if (!source.APP_URL) {
		errors.APP_URL = ['falta']
	} else if (!/^https:\/\/|^http:\/\/localhost(?=[:/]|$)/.test(source.APP_URL)) {
		errors.APP_URL = ['debe usar https: las cookies y las passkeys no funcionan sin él']
	}
	return errors
}

/** Valida las variables de entorno. Si algo falta, la app no arranca. */
export function initEnv() {
	const source: Record<string, string | undefined> = {
		...process.env,
		// Si el servidor no define NODE_ENV, un build de producción no debe tratarse como desarrollo
		NODE_ENV: process.env.NODE_ENV ?? (import.meta.env.PROD ? 'production' : 'development'),
	}
	const isProduction = source.NODE_ENV === 'production' || source.APP_ENV === 'production'

	const parsed = envSchema.safeParse(source)
	const errors = {
		...(isProduction ? getProductionErrors(source) : {}),
		...parsed.error?.flatten().fieldErrors,
	}

	if (!parsed.success || Object.keys(errors).length > 0) {
		// Solo nombres y motivos: los valores pueden ser secretos
		const details = Object.entries(errors).map(
			([key, reasons]) => `  ${key}: ${reasons?.join(', ')}`
		)
		throw new Error(
			`Variables de entorno inválidas:\n${details.join('\n')}\n` +
				'En local, créalas con `bun run setup`; en el VPS, defínelas en el servidor.'
		)
	}

	env = Object.freeze(parsed.data)
	return env
}

export function getServerEnv() {
	if (!env) {
		return initEnv()
	}
	return env
}

/**
 * Helper function which returns a subset of the environment vars which are safe expose to the client.
 */
export function getClientEnv() {
	const serverEnv = getServerEnv()
	return {
		MODE: serverEnv.NODE_ENV,
		ALLOW_INDEXING: serverEnv.ALLOW_INDEXING,
	}
}

export type ClientEnvVars = ReturnType<typeof getClientEnv>

declare global {
	var ENV: ClientEnvVars
	interface Window {
		ENV: ClientEnvVars
	}
}
