import type { MiddlewareHandler } from 'hono/types'

export const removeTrailingSlash: MiddlewareHandler = async (c, next) => {
	const url = new URL(c.req.url)

	if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
		// Colapsa las barras: `//otro-sitio.com/` redirigiría fuera del dominio
		const safepath = url.pathname.replace(/\/+/g, '/').replace(/(.)\/$/, '$1')
		const newUrl = `${safepath}${url.search}`

		return c.redirect(newUrl, 302)
	}
	await next()
}
