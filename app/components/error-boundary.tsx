import type { ReactElement } from 'react'
import { type ErrorResponse, isRouteErrorResponse, useParams, useRouteError } from 'react-router'

// UTILS
import { getErrorMessage } from '@/utils/misc'

type StatusHandler = (info: {
	error: ErrorResponse
	params: Record<string, string | undefined>
}) => ReactElement | null

export function GeneralErrorBoundary({
	defaultStatusHandler = ({ error }) => (
		<p>
			{error.status} {error.data}
		</p>
	),
	statusHandlers,
	// El mensaje original puede llevar datos internos: en producción no se enseña
	unexpectedErrorHandler = (error) => (
		<p>
			{import.meta.env.DEV
				? getErrorMessage(error)
				: 'Ocurrió un error inesperado. Inténtalo de nuevo.'}
		</p>
	),
}: {
	defaultStatusHandler?: StatusHandler
	statusHandlers?: Record<number, StatusHandler>
	unexpectedErrorHandler?: (error: unknown) => ReactElement | null
}) {
	const error = useRouteError()
	const params = useParams()
	const isResponse = isRouteErrorResponse(error)

	if (typeof document !== 'undefined') {
		// biome-ignore lint/suspicious/noConsole: We want to log the error to the console
		console.error(error)
	}

	return (
		<div className="container flex items-center justify-center p-20 text-h2 min-h-[400px]">
			{isResponse
				? (statusHandlers?.[error.status] ?? defaultStatusHandler)({
						error,
						params,
					})
				: unexpectedErrorHandler(error)}
		</div>
	)
}
