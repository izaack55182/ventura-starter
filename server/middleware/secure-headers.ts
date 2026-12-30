import type { Context, Next } from 'hono'
import { secureHeaders } from 'hono/secure-headers'

const secureHeadersConfig = secureHeaders({
	referrerPolicy: 'same-origin',
	crossOriginEmbedderPolicy: false,
	xFrameOptions: 'DENY',
	xXssProtection: '1; mode=block',
	xContentTypeOptions: 'nosniff',
	// Lo pone poweredBy() en index.ts
	removePoweredBy: false,
})

export const secureHeadersMiddleware = async (c: Context, next: Next) => {
	await next()
	if (c.res.headers.get('Content-Type')?.includes('text/html')) {
		await secureHeadersConfig(c, () => Promise.resolve())
	}
}
