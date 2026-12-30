import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getDomainUrl } from '@/utils/domain.server'
import { initEnv } from '@/utils/env.server'

const valid = {
	APP_URL: 'https://ventura.test',
	COOKIE_SECRET: 'a1b2c3',
	SESSION_SECRET: 'd4e5f6',
	HONEYPOT_SECRET: 'g7h8i9',
	RESEND_API_KEY: 're_123',
	DATABASE_URL: 'postgres://localhost/db',
}

const set = (values: Record<string, string | undefined>) => {
	for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value)
}
afterEach(() => vi.unstubAllEnvs())

describe('initEnv en un build de producción', () => {
	beforeEach(() => {
		vi.stubEnv('PROD', true)
		set({ ...valid, NODE_ENV: undefined, APP_ENV: undefined })
	})

	it('detecta producción aunque el servidor no defina NODE_ENV', () => {
		expect(initEnv().NODE_ENV).toBe('production')
	})

	it.each(Object.keys(valid))('no arranca si falta %s', (key) => {
		set({ [key]: undefined })
		expect(() => initEnv()).toThrow(key)
		set({ [key]: '' })
		expect(() => initEnv()).toThrow(key)
	})

	it('rechaza los secretos de ejemplo sin mostrar su valor', () => {
		set({ SESSION_SECRET: 'dev_session_secret_change_me' })
		expect(() => initEnv()).toThrow(/SESSION_SECRET: (?!.*change_me)/)
	})

	it.each([
		'http://ventura.test',
		'http://localhost.atacante.test',
		'ventura.test',
	])('rechaza APP_URL=%s', (url) => {
		set({ APP_URL: url })
		expect(() => initEnv()).toThrow('APP_URL')
	})

	it('acepta http en localhost, para probar el build', () => {
		set({ APP_URL: 'http://localhost:4173' })
		expect(initEnv().APP_URL).toBe('http://localhost:4173')
	})
})

describe('initEnv en desarrollo', () => {
	it('no exige APP_URL y acepta los secretos de ejemplo', () => {
		set({ ...valid, NODE_ENV: 'development', APP_URL: '', COOKIE_SECRET: 'dev_x' })
		expect(initEnv().APP_URL).toBeUndefined()
	})
})

describe('getDomainUrl', () => {
	const request = new Request('http://interno:3000/reset', {
		headers: { 'X-Forwarded-Host': 'atacante.test', 'X-Forwarded-Proto': 'http' },
	})

	it('usa APP_URL, sin ruta ni barra final', () => {
		set({ ...valid, APP_URL: 'https://ventura.test/' })
		initEnv()
		expect(getDomainUrl(request)).toBe('https://ventura.test')
	})

	it('sin APP_URL usa la petición e ignora X-Forwarded-*', () => {
		set({ ...valid, NODE_ENV: 'development', APP_URL: undefined })
		initEnv()
		expect(getDomainUrl(request)).toBe('http://interno:3000')
	})
})
