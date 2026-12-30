import { createMiddleware } from 'hono/factory'
import { rateLimiter } from 'hono-rate-limiter'
import { getClientIp } from '../utils/client-ip'
import { IS_PROD } from '../utils/misc'

const maxMultiple = !IS_PROD || process.env.PLAYWRIGHT_TEST_BASE_URL ? 10_000 : 1

type RateLimit = Parameters<typeof rateLimiter>[0]

const rateLimitDefault: RateLimit = {
	windowMs: 60 * 1000,
	limit: 1000 * maxMultiple,
	keyGenerator: getClientIp,
	standardHeaders: true,
}

const strongestRateLimit = rateLimiter({
	...rateLimitDefault,
	limit: 10 * maxMultiple,
})

const strongRateLimit = rateLimiter({
	...rateLimitDefault,
	limit: 100 * maxMultiple,
})

const generalRateLimit = rateLimiter(rateLimitDefault)

const strongPaths = [
	'/login',
	'/signup',
	'/verify',
	'/onboarding',
	'/forgot-password',
	'/reset-password',
	'/webauthn',
]

export const rateLimitMiddleware = createMiddleware(async (C, next) => {
	const path = C.req.path
	const method = C.req.method

	const isStrongPath = strongPaths.some((p) => path.includes(p))

	if (method !== 'GET' && method !== 'HEAD') {
		return isStrongPath ? strongestRateLimit(C, next) : strongRateLimit(C, next)
	}

	if (path.includes('/verify')) {
		return strongestRateLimit(C, next)
	}

	return generalRateLimit(C, next)
})
