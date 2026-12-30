// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'

describe('consulta de sesión', () => {
	it('se comparte entre loaders, pero no con una action', async () => {
		vi.resetModules()
		const limit = vi.fn(async () => [{ userId: 7, statusAccount: '1' }])
		const chain = { from: () => chain, innerJoin: () => chain, where: () => chain, limit }
		vi.doMock('@/utils/db.server', () => ({ db: { select: () => chain } }))
		const scope = await import('@/utils/request-scope.server')
		const { getUserId, sessionKey } = await import(
			'@/features/security/authentication/server/auth.server'
		)
		const { authSessionStorage } = await import(
			'@/features/security/authentication/server/session.server'
		)
		const session = await authSessionStorage.getSession()
		session.set(sessionKey, 'session-1')
		const cookie = (await authSessionStorage.commitSession(session)).split(';')[0] ?? ''
		const request = (method: string) =>
			new Request('http://localhost/c', { method, headers: { cookie } })

		await scope.runInRequestScope(async () => {
			await getUserId(request('POST'))
			expect(await Promise.all([getUserId(request('GET')), getUserId(request('GET'))])).toEqual([
				7, 7,
			])
		})
		expect(limit).toHaveBeenCalledTimes(2)

		await scope.runInRequestScope(() => getUserId(request('GET')))
		expect(limit).toHaveBeenCalledTimes(3)
		// Carga en frío todo el módulo de autenticación: con la máquina ocupada supera los 5 s
	}, 20_000)
})
