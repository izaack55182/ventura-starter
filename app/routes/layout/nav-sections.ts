import type { IconName } from '@/components/ui/icons/types'

export interface NavItem {
	label: string
	/** Se muestra en el buscador, y también se puede buscar por ella */
	description?: string
	href: string
	icon: IconName
	items?: { label: string; href: string }[]
}

/** Única lista de navegación de la app: la usan el menú lateral y el buscador (Ctrl+K). */
export const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
	{
		title: 'General',
		items: [
			{
				label: 'Dashboard',
				description: 'Resumen del estado actual de tu plataforma.',
				href: '/c/dashboard',
				icon: 'layout-dashboard',
			},
			{
				label: 'Pedidos',
				description: 'Consulta y filtra los pedidos por estado, cliente, pago o fecha.',
				href: '/c/orders',
				icon: 'shopping-cart',
			},
		],
	},
	{
		title: 'Cuenta',
		items: [
			{
				label: 'Perfil',
				description: 'Tu nombre, nombre de usuario y verificación en dos pasos.',
				href: '/c/profile',
				icon: 'user',
			},
		],
	},
]

/** Páginas que solo aparecen en el buscador, porque se abren desde otra. */
const SEARCH_ONLY_SECTIONS: typeof NAV_SECTIONS = [
	{
		title: 'Cuenta › Seguridad',
		items: [
			{
				label: 'Passkeys',
				description: 'Inicia sesión con tu huella, rostro o dispositivo.',
				href: '/c/profile/passkeys',
				icon: 'passkey',
			},
		],
	},
]

export const SEARCH_SECTIONS = [...NAV_SECTIONS, ...SEARCH_ONLY_SECTIONS]

/** `/c/orders/12` activa `/c/orders`, pero `/c/orders-archive` no. */
export const isActivePath = (pathname: string, href: string) =>
	pathname === href || pathname.startsWith(`${href}/`)
