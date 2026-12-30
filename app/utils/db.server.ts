import { remember } from '@epic-web/remember'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '@/drizzle/schema.server'
import { getServerEnv } from './env.server'

const env = getServerEnv()

function createDb(max: number) {
	const client = postgres(env.DATABASE_URL, { prepare: false, max })
	return drizzle(client, { schema, casing: 'snake_case' })
}

export const db = remember('db', () => createDb(env.NODE_ENV === 'production' ? 10 : 5))
