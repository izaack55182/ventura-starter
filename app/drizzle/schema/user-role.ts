//CORE

import { type InferSelectModel, relations } from 'drizzle-orm'
import { index, pgTable, unique } from 'drizzle-orm/pg-core'
import { role } from './role'
//TYPES & SCHEMAS
import { user } from './user'
// import { branch } from './branch'

export const userRole = pgTable(
	'role-user',
	(t) => ({
		id: t.serial('id').primaryKey(),
		userId: t
			.integer('user_id')
			.notNull()
			.references(() => user.id, { onDelete: 'cascade', onUpdate: 'cascade' }),
		// Sin cascade: un rol que alguien tiene asignado no se puede borrar
		roleId: t
			.integer('role_id')
			.notNull()
			.references(() => role.id),
		createdAt: t.timestamp(),
		updatedAt: t.timestamp(),
		userType: t.varchar({ length: 255 }).notNull(),
		branchId: t.integer(),
		note: t.text(),
	}),

	(table) => [
		index('role_user_role_id_foreign').on(table.roleId),
		index('role_user_branch_id_foreign').on(table.branchId),
		// También sirve de índice por usuario. Sin nullsNotDistinct, branchId vacío admitiría duplicados
		unique('role_user_user_role_branch_unique')
			.on(table.userId, table.roleId, table.branchId)
			.nullsNotDistinct(),
		// index('idx_role_user_user_type_branch_id').on(table.userType, table.branchId),
	]
)

export const userRoleRelations = relations(userRole, ({ one }) => ({
	user: one(user, {
		fields: [userRole.userId],
		references: [user.id],
	}),
	role: one(role, {
		fields: [userRole.roleId],
		references: [role.id],
	}),
	// branch: one(branch,{
	//     fields:[userRole.branchId],
	//     references:[branch.id],
	// })
}))

export type UserRole = InferSelectModel<typeof userRole>
