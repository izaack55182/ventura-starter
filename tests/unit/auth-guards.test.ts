// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const db = vi.hoisted(() => ({
	query: {
		userRole: { findFirst: vi.fn() },
		user: { findFirst: vi.fn() },
		verification: { findFirst: vi.fn() },
	},
	select: vi.fn(),
	delete: vi.fn(),
}))
vi.mock('@/utils/db.server', () => ({ db }))

import {
	logout,
	requireAdminUserId,
	sessionKey,
} from '@/features/security/authentication/server/auth.server'
import { handleNewSession } from '@/features/security/authentication/server/login.server'
import { authSessionStorage } from '@/features/security/authentication/server/session.server'

async function requestWithSession() {
	const session = await authSessionStorage.getSession()
	session.set(sessionKey, 'session-1')
	const cookie = (await authSessionStorage.commitSession(session)).split(';')[0] ?? ''
	return new Request('http://localhost/c', { headers: { cookie } })
}

beforeEach(() => {
	vi.resetAllMocks()
	const chain = {
		from: () => chain,
		innerJoin: () => chain,
		where: () => chain,
		limit: async () => [{ userId: 7, statusAccount: '1' }],
	}
	db.select.mockReturnValue(chain)
})

describe('requireAdminUserId', () => {
	it('responde 403 a quien no es administrador', async () => {
		db.query.userRole.findFirst.mockResolvedValue(undefined)
		await expect(requireAdminUserId(await requestWithSession())).rejects.toMatchObject({
			init: { status: 403 },
		})
	})

	it('devuelve el id del administrador', async () => {
		db.query.userRole.findFirst.mockResolvedValue({ id: 1 })
		await expect(requireAdminUserId(await requestWithSession())).resolves.toBe(7)
	})
})

describe('logout', () => {
	it('no responde hasta haber borrado la sesión', async () => {
		let isDeleted = false
		db.delete.mockReturnValue({
			where: () =>
				new Promise<void>((resolve) =>
					setTimeout(() => {
						isDeleted = true
						resolve()
					}, 20)
				),
		})
		const response = await logout({ request: await requestWithSession() }).catch((e) => e)
		expect(isDeleted).toBe(true)
		expect(response.headers.get('set-cookie')).toContain('kb_session=;')
	})
})

describe('handleNewSession', () => {
	const session = { id: 'session-1', userId: 7, expirationDate: new Date(Date.now() + 60_000) }
	const locationFor = async (redirectTo?: string) => {
		db.query.user.findFirst.mockResolvedValue({ statusAccount: '1' })
		const request = new Request('http://localhost/login')
		const response = await handleNewSession({ request, session, redirectTo })
		return response.headers.get('location')
	}

	it('lleva al panel o a la página que se pidió', async () => {
		expect(await locationFor()).toBe('/c/dashboard')
		expect(await locationFor('/c/orders')).toBe('/c/orders')
		expect(await locationFor('https://malo.com')).toBe('/c/dashboard')
	})
})
