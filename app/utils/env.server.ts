import { z } from 'zod'

const envSchema = z.object({
	NODE_ENV: z
		.enum(['production', 'development', 'preview', 'test'] as const)
		.default('development'),
	APP_ENV: z.enum(['development', 'staging', 'production', 'preview']).default('development'),

	// Los valores por defecto solo sirven en desarrollo: initEnv los rechaza en producción
	COOKIE_SECRET: z.string().default('dev_secret_key_12345'),
	SESSION_SECRET: z.string().default('dev_session_secret_12345'),

	// SEO
	ALLOW_INDEXING: z.enum(['true', 'false']).optional(),

	// SECURITY - Required in production
	HONEYPOT_SECRET: z.string().min(1, 'HONEYPOT_SECRET is required'),
	RESEND_API_KEY: z.string().min(1, 'RESEND_API_KEY is required'),

	DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
})

export type ServerEnv = z.infer<typeof envSchema>
let env: ServerEnv

const SECRET_KEYS = ['COOKIE_SECRET', 'SESSION_SECRET', 'HONEYPOT_SECRET'] as const

/** Los valores de ejemplo están en el repositorio: con ellos cualquiera podría firmar cookies. */
const isInsecureSecret = (value: unknown) => typeof value !== 'string' || /^(dev[_-]|$)/.test(value)

/**
 * Initializes and parses given environment variables using zod
 */
export function initEnv(runtimeEnv?: unknown) {
	const source: Record<string, unknown> = {
		// Cloudflare no define NODE_ENV en runtime: sin esto producción se trataría como desarrollo
		NODE_ENV: import.meta.env.PROD ? 'production' : 'development',
		...(typeof process !== 'undefined' ? process.env : {}),
		...(runtimeEnv && typeof runtimeEnv === 'object' ? runtimeEnv : {}),
	}

	const parsed = envSchema.safeParse(source)
	const isProduction = source.NODE_ENV === 'production' || source.APP_ENV === 'production'
	const invalidKeys = new Set(parsed.error?.issues.map((issue) => String(issue.path[0])))

	if (isProduction) {
		for (const key of SECRET_KEYS) {
			if (isInsecureSecret(source[key])) invalidKeys.add(key)
		}
		if (invalidKeys.size > 0) {
			throw new Error(
				`Configuración de producción inválida. Revisa: ${[...invalidKeys].join(', ')}. ` +
					'Los secretos se configuran con `wrangler secret put <NOMBRE>`.'
			)
		}
	}

	if (!parsed.success) {
		// biome-ignore lint/suspicious/noConsole: aviso de configuración en desarrollo
		console.warn(`Variables de entorno sin configurar: ${[...invalidKeys].join(', ')}`)
		env = {
			...source,
			APP_ENV: source.APP_ENV || 'development',
			COOKIE_SECRET: source.COOKIE_SECRET || 'dev-secret-only',
			SESSION_SECRET: source.SESSION_SECRET || 'dev-session-secret',
			HONEYPOT_SECRET: source.HONEYPOT_SECRET || 'dev-honeypot-secret-12345',
		} as ServerEnv
		return env
	}

	env = parsed.data
	Object.freeze(env)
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
