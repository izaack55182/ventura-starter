import { lt } from 'drizzle-orm'
import * as schema from '@/drizzle/schema.server'
import { db } from '@/utils/db.server'

/** El 2FA activo no tiene `expiresAt`, así que nunca entra en el borrado. */
export async function deleteExpiredAuthData() {
	const now = new Date()
	await db.delete(schema.session).where(lt(schema.session.expirationDate, now))
	await db.delete(schema.verification).where(lt(schema.verification.expiresAt, now))
}
