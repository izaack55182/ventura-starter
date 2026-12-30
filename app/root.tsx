import {
	data,
	isRouteErrorResponse,
	Links,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
	useRouteError,
	useRouteLoaderData,
} from 'react-router'
import { HoneypotProvider } from 'remix-utils/honeypot/react'
import { SITE_CONFIG } from '@/config/site'
import { getUserId, logout } from '@/features/security/authentication/server/auth.server'
import { getRootUser } from '@/features/user/server/queries'
import { ClientHintCheck, getHints } from '@/utils/client-hints'
import { getColorScheme } from '@/utils/color-scheme.server'
import { cn, combineHeaders, getDomainUrl } from '@/utils/misc'
import { useNonce } from '@/utils/nonce-provider'
import { buildOrganizationSchema, buildWebSiteSchema, JsonLd } from '@/utils/seo/json-ld'
import { getMeta } from '@/utils/seo/meta'
import appleTouchIconAssetUrl from '/favicons/apple-touch-icon.png'
import faviconAssetUrl from '/favicons/favicon.png'
import type { Route } from './+types/root'
import { EpicProgress } from './components/epic-progress'
import { EpicToaster } from './components/epic-toaster'
import { ErrorPage } from './components/error-page'
import { useOptionalTheme } from './routes/resource/color-scheme.tsx'
import fontStyleSheetUrl from './styles/font.css?url'
import tailwindStyleSheetUrl from './styles/tailwind.css?url'
import { getHoneypot } from './utils/honeypot.server.ts'
import { runInRequestScope } from './utils/request-scope.server'
import { getServerTimeHeader, makeTimings } from './utils/timing.server'
import { getToast } from './utils/toast.server'

export const meta: Route.MetaFunction = ({ loaderData, matches, error }) => {
	return getMeta({
		title: loaderData && !error ? SITE_CONFIG.name : 'Error',
		description: SITE_CONFIG.description,
		matches,
	})
}

export const links: Route.LinksFunction = () => {
	return [
		{
			rel: 'preload',
			href: '/fonts/Inter/Inter-latin.woff2',
			as: 'font',
			type: 'font/woff2',
			crossOrigin: 'anonymous',
		} as const,
		{ rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
		{ rel: 'apple-touch-icon', href: appleTouchIconAssetUrl },
		{ rel: 'manifest', href: '/site.webmanifest', crossOrigin: 'use-credentials' } as const,
		{ rel: 'icon', type: 'image/png', href: faviconAssetUrl },
		{ rel: 'stylesheet', href: tailwindStyleSheetUrl },
		{ rel: 'stylesheet', href: fontStyleSheetUrl },
	].filter(Boolean)
}

// Cubre loaders, actions y render: comparten conexión (en Workers) y consulta de sesión
export const middleware: Route.MiddlewareFunction[] = [(_args, next) => runInRequestScope(next)]

export async function loader({ request }: Route.LoaderArgs) {
	const timing = makeTimings('root loader')

	const userId = await getUserId(request)
	const user = userId ? await getRootUser(userId) : null

	const hints = getHints(request)
	const colorScheme = await getColorScheme(request)
	const origin = getDomainUrl(request)

	const title = SITE_CONFIG.name
	const description = SITE_CONFIG.description
	const error = `Error | ${SITE_CONFIG.name}`

	const theme = colorScheme === 'system' ? hints.theme : colorScheme

	if (userId && !user) {
		// something weird happened... The user is authenticated but we can't find
		// them in the database. Maybe they were deleted? Let's log them out.
		await logout({ request, redirectTo: '/' })
	}
	const honeyProps = await getHoneypot().getInputProps()
	const { toast, headers: toastHeaders } = await getToast(request)

	return data(
		{
			user,
			requestInfo: {
				hints,
				origin: getDomainUrl(request),
				userPrefs: { colorScheme },
			},
			meta: { title, description, error },

			theme,
			toast,
			origin,
			honeyProps,
			ENV: {
				ALLOW_INDEXING:
					(typeof process !== 'undefined' ? process.env.ALLOW_INDEXING : undefined) || 'true',
			},
		},
		{
			headers: combineHeaders(toastHeaders, { 'Server-Timing': getServerTimeHeader(timing) }),
		}
	)
}

/**
 * Wrapper for the entire HTML document.
 */
function Document({
	children,
	colorScheme,
	env = {},
	allowIndexing = true,
	origin = '',
}: {
	children: React.ReactNode
	colorScheme?: string
	env?: Record<string, string | undefined>
	allowIndexing?: boolean
	origin?: string
}) {
	const nonce = useNonce()
	return (
		<html
			lang={SITE_CONFIG.lang}
			className={cn(colorScheme, 'h-full overflow-x-hidden')}
			suppressHydrationWarning={true}
		>
			<head>
				<ClientHintCheck nonce={nonce} />
				<Meta />
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				{allowIndexing ? null : <meta name="robots" content="noindex, nofollow" />}

				<meta
					name="theme-color"
					content={colorScheme === 'dark' ? SITE_CONFIG.themeColor : '#ffffff'}
				/>
				{origin && (
					<>
						<JsonLd data={buildOrganizationSchema(origin)} />
						<JsonLd data={buildWebSiteSchema(origin)} />
					</>
				)}

				<Links />
			</head>
			<body className="bg-background text-foreground">
				{children}
				<script
					nonce={nonce}
					// biome-ignore lint/security/noDangerouslySetInnerHtml: serialized server-controlled environment data
					dangerouslySetInnerHTML={{
						__html: `window.ENV = ${JSON.stringify(env)}`,
					}}
				/>
				<ScrollRestoration nonce={nonce} />
				<Scripts nonce={nonce} />
			</body>
		</html>
	)
}

export function Layout({ children }: { children: React.ReactNode }) {
	const data = useRouteLoaderData<typeof loader>('root')
	const theme = useOptionalTheme()
	const allowIndexing = data?.ENV?.ALLOW_INDEXING !== 'false'
	const colorScheme = data ? theme : undefined

	return (
		<Document
			env={data?.ENV}
			colorScheme={colorScheme}
			allowIndexing={allowIndexing}
			origin={data?.origin}
		>
			{children}
		</Document>
	)
}

export default function App({ loaderData }: Route.ComponentProps) {
	const { honeyProps } = loaderData

	return (
		<HoneypotProvider {...honeyProps}>
			<Outlet />
			<EpicToaster toast={loaderData.toast} />
			<EpicProgress />
		</HoneypotProvider>
	)
}

export function ErrorBoundary() {
	const error = useRouteError()

	return <ErrorPage status={isRouteErrorResponse(error) ? error.status : 500} error={error} />
}
