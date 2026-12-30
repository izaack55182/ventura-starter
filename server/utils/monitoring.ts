import * as Sentry from '@sentry/react-router'
import { getServerEnv } from '@/utils/env.server'

const env = getServerEnv()
let initialized = false

/** Initializes the same Sentry client used by React Router's server helpers. */
export function initSentry() {
	if (initialized || env.NODE_ENV !== 'production') return

	Sentry.init({
		dsn: env.SENTRY_DSN,
		environment: env.APP_ENV,
		tracesSampleRate: 1,
		denyUrls: [
			/\/r\/healthcheck/,
			/\/build\//,
			/\/favicons\//,
			/\/images\//,
			/\/fonts\//,
			/\/favicon.ico/,
			/\/site\.webmanifest/,
		],
		tracesSampler(samplingContext) {
			// ignore healthcheck transactions by other services (consul, etc.)
			if (samplingContext.normalizedRequest?.url?.includes('/r/healthcheck')) {
				return 0
			}
			return 1
		},
		beforeSendTransaction(event) {
			// ignore all healthcheck related transactions
			//  note that name of header here is case-sensitive
			if (event.request?.headers?.['x-healthcheck'] === 'true') {
				return null
			}

			return event
		},
	})

	initialized = true
}
