// @vitest-environment node
import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { getLoggedUrl } from '../../server/middleware/epic-logger'
import { removeTrailingSlash } from '../../server/middleware/remove-trailing-slash'
import { getClientIp } from '../../server/utils/client-ip'

describe('getClientIp', () => {
	const app = new Hono().get('/', (c) => c.text(getClientIp(c)))
	const ip = async (address: string | undefined, headers = {}) => {
		const env = { requestIP: () => (address ? { address, family: 'IPv4', port: 1 } : null) }
		return (await app.request('/', { headers }, env)).text()
	}

	it('ignora las cabeceras si la conexión no viene del proxy', async () => {
		expect(await ip('203.0.113.7', { 'x-forwarded-for': '1.1.1.1' })).toBe('203.0.113.7')
	})

	it.each([
		'127.0.0.1',
		'::ffff:172.18.0.2',
		'::1',
	])('tras el proxy %s usa el último valor', async (proxy) => {
		expect(
			await ip(proxy, { 'x-forwarded-for': '1.1.1.1, 203.0.113.7', 'cf-connecting-ip': '2.2.2.2' })
		).toBe('203.0.113.7')
	})

	it('funciona sin socket ni cabeceras', async () => {
		expect(await ip(undefined)).toBe('unknown-ip')
	})
})

describe('getLoggedUrl', () => {
	it.each([
		['/verify?type=onboarding&code=123456', '/verify?type=onboarding&code=***'],
		['/verify.data?code=123456&code=654321', '/verify.data?code=***'],
		['/c/orders?search=a%20b', '/c/orders?search=a%20b'],
	])('%s se registra como %s', (url, logged) => {
		expect(getLoggedUrl(new URL(url, 'http://localhost'))).toBe(logged)
	})
})

describe('removeTrailingSlash', () => {
	const app = new Hono().use(removeTrailingSlash).get('*', (c) => c.text('ok'))

	it.each([
		['/login/?a=1', '/login?a=1'],
		['//otro-sitio.com/', '/otro-sitio.com'],
		['///otro-sitio.com//', '/otro-sitio.com'],
	])('%s redirige a %s', async (path, location) => {
		const res = await app.request(`http://localhost${path}`)
		expect(res.status).toBe(302)
		expect(res.headers.get('location')).toBe(location)
	})

	it('no toca la raíz', async () => {
		expect((await app.request('http://localhost/')).status).toBe(200)
	})
})
