import { defineAppHotkeys } from '@tanstack/react-hotkeys'

/**
 * Único lugar donde se declaran los atajos de la app: de aquí salen también la ayuda (`?`)
 * y los textos de los botones. La acción se registra con `useHotkey` donde vive cada una.
 * `Mod` es Ctrl en Windows/Linux y ⌘ en Mac; una lista son teclas pulsadas una tras otra.
 */
export const appHotkeys = defineAppHotkeys({
	'app.search': {
		hotkey: 'Mod+K',
		meta: { name: 'Abrir el buscador', group: 'General' },
		options: { requireReset: true },
	},
	'app.sidebar': {
		hotkey: 'Mod+B',
		meta: { name: 'Contraer o expandir el menú', group: 'General' },
		options: { requireReset: true },
	},
	'app.help': {
		hotkey: '?',
		meta: { name: 'Ver los atajos', group: 'General' },
		options: { requireReset: true },
	},
	'nav.dashboard': {
		hotkey: ['G', 'D'],
		meta: { name: 'Ir a Dashboard', group: 'Navegación' },
	},
	'nav.orders': {
		hotkey: ['G', 'P'],
		meta: { name: 'Ir a Pedidos', group: 'Navegación' },
	},
	'nav.profile': {
		hotkey: ['G', 'U'],
		meta: { name: 'Ir a tu perfil de usuario', group: 'Navegación' },
	},
	'table.search': {
		hotkey: '/',
		meta: { name: 'Buscar en la tabla', group: 'Tablas' },
	},
	'table.filters': {
		hotkey: 'F',
		meta: { name: 'Abrir los filtros', group: 'Tablas' },
	},
})

declare module '@tanstack/react-hotkeys' {
	interface Register {
		appHotkeys: typeof appHotkeys
	}
}
