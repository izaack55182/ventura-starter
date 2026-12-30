// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const postgres = vi.hoisted(() => vi.fn())
vi.mock('postgres', () => ({ default: postgres }))
vi.mock('drizzle-orm/postgres-js', () => ({
	drizzle: (client: object) => ({ select: () => client, insert: () => client }),
}))

describe('conexiones en Workers', () => {
	beforeEach(() => {
		vi.resetModules()
		vi.stubGlobal('WebSocketPair', class {})
		postgres.mockReset().mockImplementation(() => ({}))
	})
	afterEach(() => vi.unstubAllGlobals())

	// resetModules crea otra instancia del ámbito: hay que usar la misma que db.server
	async function load() {
		const { db } = await import('@/utils/db.server')
		const scope = await import('@/utils/request-scope.server')
		return { db, ...scope }
	}

	it('todas las consultas de una petición comparten una conexión', async () => {
		const { db, runInRequestScope } = await load()
		await runInRequestScope(async () => {
			const first = db.select()
			await Promise.resolve()
			expect(db.insert({} as never)).toBe(first)
		})
		expect(postgres).toHaveBeenCalledTimes(1)
		expect(postgres).toHaveBeenCalledWith(undefined, expect.objectContaining({ max: 1 }))
	})

	it('dos peticiones simultáneas nunca comparten conexión', async () => {
		const { db, runInRequestScope } = await load()
		const request = () =>
			runInRequestScope(async () => {
				await Promise.resolve()
				return db.select()
			})
		const [a, b] = await Promise.all([request(), request()])
		expect(a).not.toBe(b)
	})
})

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
	})
})
