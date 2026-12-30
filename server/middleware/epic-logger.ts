import { createMiddleware } from 'hono/factory'

function formatDuration(duration: number) {
	if (duration < 1000) return `${duration.toFixed(2)}ms`
	if (duration < 60000) return `${(duration / 1000).toFixed(2)}s`
	if (duration < 3600000)
		return `${Math.floor(duration / 60000)}min ${((duration % 60000) / 1000).toFixed(2)}s`
	return `${Math.floor(duration / 3600000)}h ${Math.floor((duration % 3600000) / 60000)}min`
}

/** Parámetros que no deben quedar en los logs: `code` es el código de verificación de un solo uso. */
const SECRET_PARAMS = ['code']

export function getLoggedUrl(url: URL) {
	if (url.pathname === '/__manifest') return url.pathname
	const params = new URLSearchParams(url.search)
	const secrets = SECRET_PARAMS.filter((name) => params.has(name))
	if (secrets.length === 0) return url.pathname + url.search
	for (const name of secrets) params.set(name, '***')
	return `${url.pathname}?${params}`
}

export const epicLogger = (logger?: { logName?: string }) =>
	createMiddleware(async (c, next) => {
		const start = performance.now()
		const name = (logger?.logName ?? 'EPIC LOGGER').toUpperCase()

		const colors = {
			reset: '\x1b[0m',
			bold: '\x1b[1m',
			green: '\x1b[32m',
			yellow: '\x1b[33m',
			red: '\x1b[31m',
			cyan: '\x1b[36m',
			magenta: '\x1b[35m',
		}

		const method = c.req.method
		const url = getLoggedUrl(new URL(c.req.url))

		const epic = `${colors.bold}[🔍 ${'-'.repeat(name.length)} 🔍]${colors.reset}`
		// biome-ignore lint/suspicious/noConsole: es la salida del logger
		console.log(`${epic} ${method} ${url}  Processing...`)

		await next()
		const duration = performance.now() - start
		const status = c.res.status

		const getEmotion = (status: number) => {
			if (status >= 200 && status < 300) return `🚀 ${name} 🚀`
			if (status >= 400 && status < 500) return '😢 CLIENT ERROR 😢'
			if (status >= 500) return '🔥 SERVER ERROR 🔥'
			return '🔄 OTHER 🔄'
		}

		const methodStyled = `${colors.bold}${method === 'GET' ? colors.green : colors.yellow}${method}${colors.reset}`
		const statusStyled = `${status >= 200 && status < 300 ? colors.green : status >= 400 && status < 500 ? colors.yellow : status >= 500 ? colors.red : colors.cyan}${status}${colors.reset}`
		const emotion = getEmotion(status)
		const formattedDuration = formatDuration(duration)

		// biome-ignore lint/suspicious/noConsole: es la salida del logger
		console.log(
			`${colors.magenta}[${emotion}]${colors.reset} ${methodStyled} ${url} ${statusStyled} (${formattedDuration})`
		)
	})
