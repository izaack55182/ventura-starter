import { randomBytes } from 'node:crypto'

/** Los que se pueden generar al azar; el resto los da un proveedor. */
const GENERATED = ['COOKIE_SECRET', 'SESSION_SECRET', 'HONEYPOT_SECRET']

export const generateSecret = () => randomBytes(32).toString('hex')

/** Contenido inicial de `.secrets.<entorno>`: genera lo que puede y deja vacío el resto. */
export function createSecretsFile(keys: string[]) {
	return keys.map((key) => `${key}=${GENERATED.includes(key) ? generateSecret() : ''}\n`).join('')
}

/** Nombres de los secrets que no deben llegar a un Worker desplegado. */
export function findUndeployable(keys: string[], secrets: Record<string, string | undefined>) {
	return keys.filter((key) => {
		const value = secrets[key]
		return (
			!value || /^(dev[_-]|MOCK_)/.test(value) || /@(localhost|127\.0\.0\.1)(?=[:/]|$)/.test(value)
		)
	})
}
