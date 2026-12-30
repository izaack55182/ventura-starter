import { describe, expect, it } from 'vitest'
import { createSecretsFile, findUndeployable } from '../../scripts/lib/secrets'

const KEYS = ['COOKIE_SECRET', 'DATABASE_URL', 'RESEND_API_KEY']

describe('createSecretsFile', () => {
	it('genera los secrets aleatorios y deja vacíos los que da un proveedor', () => {
		expect(createSecretsFile(KEYS)).toMatch(
			/^COOKIE_SECRET=[0-9a-f]{64}\nDATABASE_URL=\nRESEND_API_KEY=\n$/
		)
	})
})

describe('findUndeployable', () => {
	it('detecta valores ausentes, de ejemplo y bases de datos locales', () => {
		expect(findUndeployable(KEYS, {})).toEqual(KEYS)
		expect(
			findUndeployable(KEYS, {
				COOKIE_SECRET: 'dev_cookie_secret_change_me',
				DATABASE_URL: 'postgres://u:p@localhost:5433/db',
				RESEND_API_KEY: 'MOCK_re_1',
			})
		).toEqual(KEYS)
	})

	it('acepta valores reales', () => {
		expect(
			findUndeployable(KEYS, {
				COOKIE_SECRET: 'a'.repeat(64),
				DATABASE_URL: 'postgresql://u:p@ep-x.neon.tech/db?sslmode=require',
				RESEND_API_KEY: 're_abc',
			})
		).toEqual([])
	})
})
