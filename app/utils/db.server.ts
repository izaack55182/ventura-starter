import { remember } from '@epic-web/remember'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '@/drizzle/schema.server'
import { getServerEnv } from './env.server'
import { oncePerRequest } from './request-scope.server'

const env = getServerEnv()

// Detect if running inside Cloudflare Workers (workerd)
const isCloudflareWorker =
	(typeof globalThis !== 'undefined' && 'WebSocketPair' in globalThis) ||
	(typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers')

function createDb(options: { max: number; idle_timeout?: number }) {
	// prepare: false permite usar un pooler en modo transacción (Neon `-pooler`, PgBouncer)
	const client = postgres(env.DATABASE_URL, { prepare: false, ...options })
	return drizzle(client, { schema, casing: 'snake_case' })
}

type Database = ReturnType<typeof createDb>

/**
 * Workers no permite usar un socket desde otra petición, así que cada petición abre el suyo y
 * lo comparte entre todas sus consultas. Como es uno solo, dentro de `db.transaction` hay que
 * usar siempre `tx`: una consulta con `db` esperaría a que la propia transacción terminara.
 */
function createRequestDb(): Database {
	const getDb = () => oncePerRequest('db', () => createDb({ max: 1, idle_timeout: 1 }))
	return new Proxy({} as Database, {
		get(_target, prop) {
			const instance = getDb()
			const value = Reflect.get(instance, prop)
			return typeof value === 'function' ? value.bind(instance) : value
		},
	})
}

// En Node/Bun el proceso atiende todas las peticiones: un único pool compartido
export const db = isCloudflareWorker
	? createRequestDb()
	: remember('db', () => createDb({ max: env.NODE_ENV === 'production' ? 10 : 5 }))
