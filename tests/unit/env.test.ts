import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { initEnv } from '@/utils/env.server'
import { getDomainUrl } from '@/utils/misc'

const valid = {
	COOKIE_SECRET: 'a1b2c3',
	SESSION_SECRET: 'd4e5f6',
	HONEYPOT_SECRET: 'g7h8i9',
	RESEND_API_KEY: 're_123',
	DATABASE_URL: 'postgres://localhost/db',
}

describe('initEnv en un build de producción', () => {
	beforeEach(() => {
		vi.stubEnv('PROD', true)
		vi.stubEnv('NODE_ENV', undefined)
		vi.stubEnv('APP_ENV', undefined)
	})
	afterEach(() => vi.unstubAllEnvs())

	it('detecta producción aunque el Worker no defina NODE_ENV', () => {
		expect(initEnv(valid).NODE_ENV).toBe('production')
	})

	it.each(Object.keys(valid))('no arranca si falta %s', (key) => {
		expect(() => initEnv({ ...valid, [key]: undefined })).toThrow(key)
	})

	it('rechaza los secretos de ejemplo', () => {
		expect(() => initEnv({ ...valid, SESSION_SECRET: 'dev_session_secret_change_me' })).toThrow(
			'SESSION_SECRET'
		)
	})
})

describe('getDomainUrl', () => {
	it('ignora las cabeceras X-Forwarded-*', () => {
		const request = new Request('https://ventura.test/reset', {
			headers: { 'X-Forwarded-Host': 'atacante.test', 'X-Forwarded-Proto': 'http' },
		})
		expect(getDomainUrl(request)).toBe('https://ventura.test')
	})
})
