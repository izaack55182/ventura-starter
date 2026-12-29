import { detectPlatform, HotkeysProvider } from '@tanstack/react-hotkeys'
import { Outlet } from 'react-router'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'
import { appHotkeys } from '@/config/hotkeys'
import { requireUserId } from '@/features/security/authentication/server/auth.server'
import type { Route } from '@/rr/routes/layout/+types/layout-app'
import AppSidebar from './components/app-sidebar'

export const meta = () => [{ name: 'robots', content: 'noindex, nofollow' }]

// El menú lateral necesita un usuario: sin sesión, todo /c redirige al login.
// Los loaders corren en paralelo, así que cada ruta con datos privados debe comprobarla también.
export async function loader({ request }: Route.LoaderArgs) {
	await requireUserId(request)
	// La preferencia se guarda al plegar el menú; leerla aquí evita que reaparezca al recargar
	const isCollapsed = /(?:^|;\s*)sidebar_state=false/.test(request.headers.get('cookie') ?? '')
	return {
		sidebarOpen: !isCollapsed,
		// Para que el servidor ya escriba «Ctrl» o «⌘» según el equipo
		platform: detectPlatform(request.headers.get('user-agent')),
	}
}

export default function LayoutApp({ loaderData }: Route.ComponentProps) {
	return (
		<HotkeysProvider appHotkeys={appHotkeys} defaultOptions={{ platform: loaderData.platform }}>
			<SidebarProvider defaultOpen={loaderData.sidebarOpen}>
				<AppSidebar />
				<SidebarInset>
					{/* En escritorio el botón de plegar siempre está dentro del menú */}
					<header className="flex h-12 shrink-0 items-center px-3 sm:px-4 md:hidden">
						<SidebarTrigger />
					</header>
					<main className="flex-1 overflow-y-auto p-3 sm:p-4 pt-0">
						<Outlet />
					</main>
				</SidebarInset>
			</SidebarProvider>
		</HotkeysProvider>
	)
}
