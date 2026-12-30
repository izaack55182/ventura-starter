// CORE
import * as fs from 'node:fs'
import * as Sentry from '@sentry/react-router'
import { serveStatic } from 'hono/bun'
import { createMiddleware } from 'hono/factory'
import { poweredBy } from 'hono/powered-by'
import { Hono } from 'hono/quick'
import { createHonoServer } from 'react-router-hono-server/bun'
import sourceMapSupport from 'source-map-support'
import { db } from '@/utils/db.server'
import { getLoadContext } from './context'
import { epicLogger } from './middleware/epic-logger'
import { rateLimitMiddleware } from './middleware/rate-limit'
import { removeTrailingSlash } from './middleware/remove-trailing-slash'
import { secureHeadersMiddleware } from './middleware/secure-headers'
import { scheduleCleanup } from './utils/cleanup'
import { ALLOW_INDEXING, IS_DEV } from './utils/misc'
import { initSentry } from './utils/monitoring'

initSentry()
if (!IS_DEV) scheduleCleanup()

sourceMapSupport.install({
	retrieveSourceMap: (source) => {
		// get source file without the `file://` prefix or `?t=...` suffix
		const match = source.match(/^file:\/\/(.*)\?t=[.\d]+$/)
		if (match) {
			return {
				url: source,
				map: fs.readFileSync(`${match[1]}.map`, 'utf8'),
			}
		}
		return null
	},
})

export default await createHonoServer({
	app: new Hono(),
	defaultLogger: false,
	getLoadContext,
	// Sin esto el contenedor ignora SIGTERM y Docker lo mata a mitad de las peticiones
	onGracefulShutdown: () => db.$client.end({ timeout: 5 }),
	configure: (server) => {
		// Handle MCP agent
		// server.get('/mcp', handleMcpHttpTransport)
		// server.post('/mcp', handleMcpHttpTransportPost)
		// server.delete('/mcp', handleMcpHttpTransport)
		// server.get('/sse', handleMcpSseTransport)
		// server.post('/messages', handleMcpSseTransportPost)
		// Apply logger middleware
		server.use('*', epicLogger())

		// Handle no ending slashes (SEO)
		server.use(removeTrailingSlash)

		// https://docs.sentry.io/platforms/javascript/guides/remix/profiling/browser/
		server.get('/', async (c, next) => {
			c.header('Document-Policy', 'js-profiling')
			await next()
		})

		server.use('*', secureHeadersMiddleware)
		server.use('*', rateLimitMiddleware)
		server.use('*', poweredBy({ serverName: 'VENTURA' }))

		// `build/client` ya lo sirve createHonoServer, con caché, antes de estos middlewares.
		// No sirvas `/build`: publicaría el código del servidor.
		if (!IS_DEV) {
			server.use('/uploads/*', serveStatic({ root: './public' }))
		}

		// Return 404 for missing images/favicons
		// if we made it past the static for these, then we're missing something.
		// So we'll just send a 404 and won't bother calling other middleware.
		server.on('GET', ['/favicons/*', '/images/*', '/uploads/*'], (c) => {
			return c.text('Not found', 404)
		})

		// No indexing if configured
		if (!ALLOW_INDEXING) {
			server.use(
				createMiddleware(async (c, next) => {
					await next()
					c.header('X-Robots-Tag', 'noindex, nofollow')
				})
			)
		}

		// Health check endpoint
		server.get('/r/healthcheck', (c) => {
			return c.json(
				{
					status: 'ok',
					timestamp: new Date().toISOString(),
					uptime: process.uptime(),
				},
				200
			)
		})

		server.onError(async (err, c) => {
			// biome-ignore lint/suspicious/noConsole: server errors must remain visible in logs
			console.error(`${err}`)
			Sentry.captureException(err)
			return c.text('Internal Server Error', 500)
		})
	},
})
