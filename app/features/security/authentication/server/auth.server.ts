//CORE

import crypto from 'node:crypto'
import { invariant } from '@epic-web/invariant'
import bcrypt from 'bcryptjs'
import { and, eq, gt, inArray, ne } from 'drizzle-orm'
import { data, redirect } from 'react-router'
import { safeRedirect } from 'remix-utils/safe-redirect'
import type { User } from '@/drizzle/schema/user'
import * as schema from '@/drizzle/schema.server'
import {
	INACTIVE_ACCOUNT_TOAST,
	isAccountInactive,
	USER_ROLE,
	USER_STATUS,
} from '@/features/security/access/role/constants'
import { db } from '@/utils/db.server'
import { combineHeaders, getRequestPath } from '@/utils/misc'
import { redirectWithToast } from '@/utils/toast.server'
import { authSessionStorage } from './session.server'

export const SESSION_EXPIRATION_TIME = 1000 * 60 * 60 * 24 * 30
export const getSessionExpirationDate = () => new Date(Date.now() + SESSION_EXPIRATION_TIME)

export const sessionKey = 'sessionId'

export async function getUserId(request: Request) {
	const authSession = await authSessionStorage.getSession(request.headers.get('cookie'))
	const sessionId = authSession.get(sessionKey)
	if (!sessionId) return null
	const [session] = await db
		.select({ userId: schema.session.userId, statusAccount: schema.user.statusAccount })
		.from(schema.session)
		.innerJoin(schema.user, eq(schema.user.id, schema.session.userId))
		.where(and(eq(schema.session.id, sessionId), gt(schema.session.expirationDate, new Date())))
		.limit(1)

	if (!session) {
		throw redirect('/', {
			headers: {
				'set-cookie': await authSessionStorage.destroySession(authSession),
			},
		})
	}
	// Se comprueba en cada petición: desactivar una cuenta expulsa también a quien ya estaba dentro.
	if (isAccountInactive(session.statusAccount)) {
		throw await redirectWithToast('/login', INACTIVE_ACCOUNT_TOAST, {
			headers: { 'set-cookie': await authSessionStorage.destroySession(authSession) },
		})
	}
	return session.userId
}

export async function requireAdminUserId(request: Request) {
	const userId = await requireUserId(request)

	const adminRole = await db.query.userRole.findFirst({
		where: and(eq(schema.userRole.userId, userId), eq(schema.userRole.roleId, USER_ROLE.ADMIN)),
		columns: { id: true },
	})
	if (!adminRole) throw data(null, { status: 403 })

	return userId
}

export async function requireUserId(
	request: Request,
	{ redirectTo }: { redirectTo?: string | null } = {}
) {
	const userId = await getUserId(request)
	if (!userId) {
		redirectTo = redirectTo === null ? null : (redirectTo ?? getRequestPath(request))
		const loginParams = redirectTo ? new URLSearchParams({ redirectTo }) : null
		const loginRedirect = ['/login', loginParams?.toString()].filter(Boolean).join('?')
		throw redirect(loginRedirect)
	}
	return userId
}

export function getPasswordHashParts(password: string) {
	const hash = crypto.createHash('sha1').update(password, 'utf8').digest('hex').toUpperCase()
	return [hash.slice(0, 5), hash.slice(5)] as const
}
export async function isUserEmailUnique(email: string) {
	return await db.query.user.findFirst({
		where: eq(schema.user.email, email),
		columns: { id: true, email: true },
	})
}

/** `exceptUserId` permite que un usuario conserve su propio username al editar el perfil. */
export async function isUsernameTaken(username: User['username'], exceptUserId?: User['id']) {
	const existingUser = await db.query.user.findFirst({
		where: and(
			eq(schema.user.username, username.toLowerCase()),
			exceptUserId === undefined ? undefined : ne(schema.user.id, exceptUserId)
		),
		columns: { id: true },
	})
	return Boolean(existingUser)
}

/** Un username no puede contener `@`, así que cada identificador apunta a una sola columna. */
export async function getUserByUsernameOrEmail(usernameOrEmail: string) {
	const identifier = usernameOrEmail.toLowerCase()
	return db.query.user.findFirst({
		where: eq(identifier.includes('@') ? schema.user.email : schema.user.username, identifier),
		columns: { id: true, email: true, username: true },
	})
}

export async function requireAnonymous(request: Request) {
	const userId = await getUserId(request)
	if (userId) {
		throw redirect('/')
	}
}

export async function resetUserPassword({
	userId,
	password,
}: {
	userId: User['id']
	password: string
}) {
	const hashedPassword = await getPasswordHash(password)
	await db.transaction(async (tx) => {
		const [user] = await tx
			.update(schema.user)
			.set({ password: hashedPassword })
			.where(eq(schema.user.id, userId))
			.returning({ email: schema.user.email, username: schema.user.username })
		if (!user) throw new Error('User not found')

		// Quien conociera la contraseña anterior pierde el acceso, también con otro código pendiente
		await tx.delete(schema.session).where(eq(schema.session.userId, userId))
		await tx
			.delete(schema.verification)
			.where(
				and(
					eq(schema.verification.type, 'reset-password'),
					inArray(schema.verification.target, [user.email, user.username])
				)
			)
	})
}

export async function login({
	username,
	password,
}: {
	username: User['username']
	password: string
}) {
	const user = await verifyUserPasswordByUsername(username, password)
	if (!user) return null
	const [session] = await db
		.insert(schema.session)
		.values({
			expirationDate: getSessionExpirationDate(),
			userId: user.id,
		})
		.returning({
			id: schema.session.id,
			expirationDate: schema.session.expirationDate,
			userId: schema.session.userId,
		})
	return session
}

export async function signup({
	email,
	username,
	password,
	name,
}: {
	email: User['email']
	username: User['username']
	name: User['name']
	password: string
}) {
	const hashedPassword = await getPasswordHash(password)

	const [newUser] = await db
		.insert(schema.user)
		.values({
			email: email.toLowerCase(),
			username: username.toLowerCase(),
			firstName: name,
			password: hashedPassword,
			statusAccount: USER_STATUS.ACTIVE,
		})
		.returning({ id: schema.user.id })

	if (!newUser) throw new Error('Failed to create user')

	const userRoleRecord = await db.query.role.findFirst({
		where: eq(schema.role.name, 'user'),
		columns: { id: true },
	})

	if (userRoleRecord) {
		await db.insert(schema.userRole).values({
			userId: newUser.id,
			roleId: userRoleRecord.id,
			userType: 'user',
		})
	}

	const [session] = await db
		.insert(schema.session)
		.values({
			userId: newUser.id,
			expirationDate: getSessionExpirationDate(),
		})
		.returning({ id: schema.session.id, expirationDate: schema.session.expirationDate })

	if (!session) throw new Error('Failed to create session')

	return session
}

export async function logout(
	{
		request,
		redirectTo = '/',
	}: {
		request: Request
		redirectTo?: string
	},
	responseInit?: ResponseInit
) {
	const authSession = await authSessionStorage.getSession(request.headers.get('cookie'))
	const sessionId = authSession.get(sessionKey)

	if (sessionId) {
		// Con await: Workers cancela lo que siga pendiente al responder y la sesión seguiría viva
		try {
			await db.delete(schema.session).where(eq(schema.session.id, sessionId))
		} catch (error) {
			// biome-ignore lint/suspicious/noConsole: la cookie se borra igualmente, pero debe quedar rastro
			console.error('No se pudo borrar la sesión al salir', error)
		}
	}

	throw redirect(safeRedirect(redirectTo), {
		...responseInit,
		headers: combineHeaders(
			{ 'set-cookie': await authSessionStorage.destroySession(authSession) },
			responseInit?.headers
		),
	})
}

export async function getPasswordHash(password: string) {
	const hash = await bcrypt.hash(password, 10)
	return hash
}

export async function verifyUserPasswordByEmail(email: string, password: User['password']) {
	const userWithPassword = await db.query.user.findFirst({
		where: eq(schema.user.email, email),
		columns: { id: true, password: true, statusAccount: true },
	})
	if (!userWithPassword?.password) {
		return null
	}

	invariant(password, 'Password es requerida')
	const isValid = await bcrypt.compare(password, userWithPassword.password)

	if (!isValid) {
		return null
	}
	return { id: userWithPassword.id, statusAccount: userWithPassword.statusAccount }
}

export async function verifyUserPasswordByUsername(username: string, password: User['password']) {
	const userWithPassword = await db.query.user.findFirst({
		where: eq(schema.user.username, username),
		columns: { id: true, password: true, statusAccount: true },
	})
	if (!userWithPassword?.password) {
		return null
	}

	invariant(password, 'Password es requerida')
	const isValid = await bcrypt.compare(password, userWithPassword.password)

	if (!isValid) {
		return null
	}
	return { id: userWithPassword.id, statusAccount: userWithPassword.statusAccount }
}

export async function verifyUserPasswordById(id: User['id'], password: User['password']) {
	const userWithPassword = await db.query.user.findFirst({
		where: eq(schema.user.id, id),
		columns: { id: true, password: true },
	})
	if (!userWithPassword?.password) {
		return null
	}

	invariant(password, 'Password es requerida')
	const isValid = await bcrypt.compare(password, userWithPassword.password)

	if (!isValid) {
		return null
	}
	return { id: userWithPassword.id }
}
export async function checkIsCommonPassword(password: string) {
	const [prefix, suffix] = getPasswordHashParts(password)

	try {
		const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
			signal: AbortSignal.timeout(1000),
		})

		if (!response.ok) return false

		const data = await response.text()
		return data.split(/\r?\n/).some((line) => {
			const [hashSuffix, _ignoredPrevalenceCount] = line.split(':')
			return hashSuffix === suffix
		})
	} catch (error) {
		if (error instanceof DOMException && error.name === 'TimeoutError') {
			return false
		}

		return false
	}
}
