import { isRouteErrorResponse, Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/misc'

const MESSAGES: Record<number, string> = {
	400: 'La solicitud no es válida.',
	401: 'Necesitas iniciar sesión para continuar.',
	403: 'No tienes permiso para ver esta página.',
	404: 'No pudimos encontrar la página que buscas.',
	405: 'Esta página no admite esa acción.',
	429: 'Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.',
}

function getMessage(status: number) {
	if (MESSAGES[status]) return MESSAGES[status]
	return status >= 500
		? 'Ocurrió un error inesperado de nuestro lado.'
		: 'No pudimos procesar la solicitud.'
}

function getDetails(error: unknown) {
	if (isRouteErrorResponse(error)) {
		return `${error.status} ${error.statusText}\n${JSON.stringify(error.data, null, 2)}`
	}
	return error instanceof Error ? (error.stack ?? error.message) : null
}

const CORNERS = [
	'-top-1.5 -left-1.5',
	'-top-1.5 -right-1.5',
	'-bottom-1.5 -left-1.5',
	'-bottom-1.5 -right-1.5',
]

type ErrorPageProps = {
	status: number
	/** Solo se muestra en desarrollo: puede llevar datos internos */
	error?: unknown
	/** Dentro del panel (/c), que ya pone el menú y el <main> */
	isEmbedded?: boolean
}

export function ErrorPage({ status, error, isEmbedded = false }: ErrorPageProps) {
	const details = import.meta.env.DEV ? getDetails(error) : null
	const Wrapper = isEmbedded ? 'div' : 'main'

	return (
		<Wrapper
			className={cn(
				'w-full flex flex-col items-center justify-center relative overflow-hidden font-sans',
				isEmbedded ? 'min-h-[calc(100svh-6rem)]' : 'min-h-screen'
			)}
		>
			<div className="relative w-full max-w-4xl aspect-[2/1] md:border md:border-border flex flex-col items-center justify-center">
				{CORNERS.map((position) => (
					<div
						key={position}
						aria-hidden="true"
						className={`hidden md:block absolute ${position} text-muted-foreground/30 text-xs`}
					>
						+
					</div>
				))}

				<div className="relative z-10 flex flex-col items-center text-center px-4 gap-8">
					<svg
						aria-hidden="true"
						width="120"
						height="120"
						viewBox="0 0 120 120"
						fill="none"
						xmlns="http://www.w3.org/2000/svg"
						className="mb-4 text-muted-foreground/40"
					>
						<path
							d="M60 20 L100 90 L20 90 Z"
							stroke="currentColor"
							strokeWidth="1"
							strokeDasharray="2 4"
						/>
						<g transform="translate(85, 80)">
							<circle
								cx="0"
								cy="0"
								r="18"
								className="fill-background"
								stroke="currentColor"
								strokeWidth="1"
							/>
							<path
								d={
									status >= 500
										? 'M0 0 L12.7 12.7 A18 18 0 0 1 -18 0 Z'
										: 'M0 0 L-12.7 12.7 A18 18 0 0 0 18 0 Z'
								}
								className="fill-foreground"
							/>
						</g>
					</svg>

					<div className="space-y-4">
						<h1 className="text-4xl md:text-5xl font-normal tracking-tight">{status}</h1>
						<p className="text-sm md:text-base text-muted-foreground">{getMessage(status)}</p>
					</div>

					<Button asChild variant="secondary" size="lg" className="mt-2">
						{isEmbedded ? (
							<Link to="/c/dashboard">Volver al panel</Link>
						) : (
							<Link to="/">Volver al inicio</Link>
						)}
					</Button>

					{details && (
						<pre className="mt-8 p-4 bg-destructive/10 border border-destructive/20 rounded text-destructive font-mono text-xs max-w-lg max-h-60 overflow-auto text-left w-full">
							{details}
						</pre>
					)}
				</div>
			</div>
		</Wrapper>
	)
}
