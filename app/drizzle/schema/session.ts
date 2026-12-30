// CORE

import { createId } from '@paralleldrive/cuid2'
import { index, pgTable } from 'drizzle-orm/pg-core'
import { user } from './user'

export const session = pgTable(
	'session',
	(t) => ({
		id: t
			.varchar({ length: 191 })
			.primaryKey()
			.$defaultFn(() => createId()),
		expirationDate: t.timestamp('expiration_date').notNull(),
		createdAt: t.timestamp('createdAt').defaultNow().notNull(),
		updatedAt: t
			.timestamp('updatedAt')
			.defaultNow()
			.$onUpdate(() => new Date())
			.notNull(),
		userId: t
			.integer('userId')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
	}),
	(table) => [index('session_user_id_index').on(table.userId)]
)
