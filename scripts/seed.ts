#!/usr/bin/env bun
/**
 * Datos iniciales — crea los roles que el código da por hechos.
 *
 * Uso:
 *   bun run db:seed                         # crea los roles que falten
 *   bun run db:seed --admin ana@correo.com  # y hace administrador a ese usuario
 *
 * Se puede repetir sin duplicar nada. Usa DATABASE_URL (de `.env`, salvo que la definas antes).
 */
import { parseArgs } from 'node:util'
import { and, eq, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from '../app/drizzle/schema.server'
import { USER_ROLE } from '../app/features/security/access/role/constants'

// El registro busca el rol `user` por su nombre; los permisos de administrador, por su id
const ROLES = [
	{ id: USER_ROLE.ADMIN, name: 'admin', displayName: 'Administrador' },
	{ id: USER_ROLE.MANAGER, name: 'manager', displayName: 'Gestor' },
	{ id: USER_ROLE.USER, name: 'user', displayName: 'Usuario' },
]

// biome-ignore lint/suspicious/noConsole: los mensajes son la salida de este script
const log = (message: string) => console.log(message)

async function main() {
	const { values } = parseArgs({ options: { admin: { type: 'string' } } })
	const url = process.env.DATABASE_URL
	if (!url) throw new Error('Falta DATABASE_URL. Ejecuta `bun run setup` para crear `.env`.')

	const { host, pathname } = new URL(url)
	log(`Base de datos: ${host}${pathname}`)

	const client = postgres(url, { max: 1, prepare: false })
	const db = drizzle(client, { schema, casing: 'snake_case' })
	try {
		// Los mensajes esperan al final: si algo falla, la transacción deshace también los roles
		const messages = await db.transaction(async (tx) => {
			await tx.insert(schema.role).values(ROLES).onConflictDoNothing()

			const saved = await tx
				.select({ id: schema.role.id, name: schema.role.name })
				.from(schema.role)
			for (const { id, name } of ROLES) {
				if (!saved.some((role) => role.id === id && role.name === name)) {
					throw new Error(
						`El rol "${name}" debe tener el id ${id}, pero ese id o ese nombre ya está ocupado. No se ha cambiado nada.`
					)
				}
			}
			// Los ids se han puesto a mano: sin esto, el próximo rol intentaría reutilizar el 1
			await tx.execute(
				sql`select setval(pg_get_serial_sequence('roles', 'id'), (select max(id) from roles))`
			)
			const rolesMessage = `Roles listos: ${ROLES.map((role) => role.name).join(', ')}`

			if (values.admin === undefined) return [rolesMessage]
			const identifier = values.admin.trim().toLowerCase()
			const user = await tx.query.user.findFirst({
				where: eq(identifier.includes('@') ? schema.user.email : schema.user.username, identifier),
				columns: { id: true, username: true },
			})
			if (!user) {
				throw new Error(`No existe el usuario "${identifier}". Regístralo primero en /signup.`)
			}

			const adminRole = { userId: user.id, roleId: USER_ROLE.ADMIN }
			const existing = await tx.query.userRole.findFirst({
				where: and(
					eq(schema.userRole.userId, adminRole.userId),
					eq(schema.userRole.roleId, adminRole.roleId)
				),
				columns: { id: true },
			})
			if (!existing) await tx.insert(schema.userRole).values({ ...adminRole, userType: 'user' })
			return [rolesMessage, `${user.username} ${existing ? 'ya era' : 'ahora es'} administrador`]
		})
		for (const message of messages) log(message)
	} finally {
		await client.end()
	}
}

main().catch((error) => {
	// biome-ignore lint/suspicious/noConsole: los mensajes son la salida de este script
	console.error(`✗ ${error instanceof Error ? error.message : error}`)
	process.exit(1)
})
