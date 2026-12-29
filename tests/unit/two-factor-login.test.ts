// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { findSession } = vi.hoisted(() => ({ findSession: vi.fn() }))
vi.mock('@/utils/db.server', () => ({ db: { query: { session: { findFirst: findSession } } } }))

import { handleVerification } from '@/features/security/authentication/server/login.server'
import { authSessionStorage } from '@/features/security/authentication/server/session.server'
import { verifySessionStorage } from '@/features/security/authentication/server/verification.server'
import type { VerifyFunctionArgs } from '@/features/security/authentication/server/verify.server'

const VICTIM = { id: 'victim-session', userId: 1, expirationDate: new Date(Date.now() + 60_000) }

/** Login de la víctima con la contraseña correcta, a falta del código 2FA. */
async function verifyAs(target: string) {
	const session = await verifySessionStorage.getSession()
	session.set('unverified-session-id', VICTIM.id)
	const cookie = (await verifySessionStorage.commitSession(session)).split(';')[0] ?? ''
	const submission = {
		status: 'success',
		value: { code: '123456', type: '2fa', target, redirectTo: '/c/dashboard' },
		reply: () => ({ status: 'error' }),
	} as unknown as VerifyFunctionArgs['submission']
	return handleVerification({
		request: new Request('http://localhost/verify', { headers: { cookie } }),
		submission,
		body: new FormData(),
	})
}

describe('verificación 2FA del login', () => {
	beforeEach(() => {
		findSession.mockResolvedValue(VICTIM)
	})

	it('rechaza el código de otro usuario', async () => {
		const result = await verifyAs('2')
		expect(result).toMatchObject({ init: { status: 400 } })
	})

	it('completa el login con el código del propio usuario', async () => {
		const result = await verifyAs('1')
		if (!(result instanceof Response)) throw new Error('Se esperaba una redirección')
		expect(result.headers.get('location')).toBe('/c/dashboard')
		const cookie = result.headers.getSetCookie().find((c) => c.startsWith('kb_session='))
		const session = await authSessionStorage.getSession(cookie)
		expect(session.get('sessionId')).toBe(VICTIM.id)
	})
})
