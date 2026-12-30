import type { Context } from 'hono'

const PRIVATE_ADDRESS =
	/^(::1$|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|f[cd][0-9a-f]{2}:|fe80:)/i

type BunServer = { requestIP?: (request: Request) => { address: string } | null }

/** En producción `c.env` es el servidor de Bun; el de desarrollo de Vite no expone el socket. */
function getSocketAddress(c: Context) {
	const server = c.env as BunServer | undefined
	return server?.requestIP?.(c.req.raw)?.address.replace(/^::ffff:/i, '')
}

/**
 * IP real del cliente. `X-Forwarded-For` solo cuenta si la conexión viene del proxy (red privada),
 * y de ella solo el último valor, el que añade el proxy: los anteriores los puede inventar el
 * cliente. El puerto de la app no debe quedar abierto a internet.
 */
export function getClientIp(c: Context) {
	const address = getSocketAddress(c)
	if (address && !PRIVATE_ADDRESS.test(address)) return address
	const forwarded = c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim()
	return forwarded || address || 'unknown-ip'
}
