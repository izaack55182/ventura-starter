import { isRouteErrorResponse, Outlet, useRouteError } from 'react-router'
import { ErrorPage } from '@/components/error-page'
import { SITE_CONFIG } from '@/config/site'
import type { Route } from '@/rr/routes/layout/+types/app-errors'

export function meta({ error }: Route.MetaArgs) {
	return [
		...(error ? [{ title: `Error — ${SITE_CONFIG.name}` }] : []),
		{ name: 'robots', content: 'noindex, nofollow' },
	]
}

// Va dentro de layout-app: un ErrorBoundary en el propio layout lo sustituiría y se perdería el menú
export default function AppErrors() {
	return <Outlet />
}

export function ErrorBoundary() {
	const error = useRouteError()

	return (
		<ErrorPage isEmbedded status={isRouteErrorResponse(error) ? error.status : 500} error={error} />
	)
}
