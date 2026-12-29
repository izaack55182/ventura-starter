import { useHotkey } from '@tanstack/react-hotkeys'
import { Command as CommandPrimitive } from 'cmdk'
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import {
	Command,
	CommandDialog,
	CommandEmpty,
	CommandGroup,
	CommandItem,
	CommandList,
	CommandShortcut,
} from '@/components/ui/command'
import { Icon } from '@/components/ui/icon'
import { Kbd } from '@/components/ui/kbd'
import { appHotkeys } from '@/config/hotkeys'
import { type NavItem, SEARCH_SECTIONS } from '../nav-sections'

interface AppSearchProps {
	open: boolean
	onOpenChange: (open: boolean) => void
}

const withSubItems = ({ items = [], ...item }: NavItem): NavItem[] => [
	item,
	...items.map((sub) => ({ ...sub, icon: item.icon })),
]

const normalize = (text: string) =>
	text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase()

/**
 * Exige que aparezcan todas las palabras, sin distinguir acentos ni mayúsculas.
 * El filtro por defecto de cmdk acepta letras sueltas y, con descripciones largas,
 * casi todo coincide. Las coincidencias en el título van primero.
 */
function filterItem(_value: string, search: string, keywords: string[] = []) {
	const words = normalize(search).split(/\s+/).filter(Boolean)
	const label = normalize(keywords[0] ?? '')
	const text = normalize(keywords.join(' '))
	if (!words.every((word) => text.includes(word))) return 0
	return words.every((word) => label.includes(word)) ? 1 : 0.5
}

export function AppSearch({ open, onOpenChange }: AppSearchProps) {
	useHotkey(appHotkeys['app.search'], () => onOpenChange(true))

	return (
		<CommandDialog
			open={open}
			onOpenChange={onOpenChange}
			title="Buscar"
			description="Escribe para ir a una sección"
			className="top-[12vh] max-w-[min(42rem,calc(100%-1.5rem))] rounded-[1.75rem]! bg-popover shadow-2xl"
		>
			{/* Se monta al abrir: cada búsqueda empieza vacía */}
			<SearchPanel onClose={() => onOpenChange(false)} />
		</CommandDialog>
	)
}

function SearchPanel({ onClose }: { onClose: () => void }) {
	const navigate = useNavigate()
	const inputRef = useRef<HTMLInputElement>(null)
	const [query, setQuery] = useState('')
	// Con el diálogo abierto, el mismo atajo lo cierra
	useHotkey(appHotkeys['app.search'], onClose)

	return (
		<Command filter={filterItem} className="rounded-none! bg-popover p-0">
			<div className="border-b border-border p-4">
				<div className="flex h-11 items-center gap-2.5 rounded-full border border-input pr-1.5 pl-4 transition-shadow focus-within:border-checked focus-within:ring-1 focus-within:ring-checked">
					<Icon name="search" className="size-4 shrink-0 text-muted-foreground" aria-hidden />
					<CommandPrimitive.Input
						ref={inputRef}
						value={query}
						onValueChange={setQuery}
						placeholder="Buscar…"
						className="min-w-0 flex-1 bg-transparent text-base outline-hidden placeholder:text-muted-foreground sm:text-sm"
					/>
					{query && (
						<Button
							variant="ghost"
							size="icon-sm"
							className="text-muted-foreground"
							aria-label="Borrar búsqueda"
							onClick={() => {
								setQuery('')
								inputRef.current?.focus()
							}}
						>
							<Icon name="x" />
						</Button>
					)}
				</div>
			</div>

			<CommandList className="max-h-[min(26rem,55vh)] scroll-py-3 p-2 sm:px-3">
				<CommandEmpty className="px-4 py-12 text-muted-foreground">
					No hay resultados para «{query}».
				</CommandEmpty>
				{SEARCH_SECTIONS.map((section) => (
					<CommandGroup
						key={section.title}
						heading={section.title}
						className="**:[[cmdk-group-heading]]:px-3 **:[[cmdk-group-heading]]:py-2"
					>
						{section.items.flatMap(withSubItems).map((item) => (
							<CommandItem
								key={item.href}
								value={item.href}
								// El título va primero: `filterItem` le da prioridad
								keywords={[item.label, section.title, item.description ?? '']}
								className="cursor-pointer gap-3.5 px-3 in-data-[slot=dialog-content]:rounded-2xl! py-2.5"
								onSelect={() => {
									onClose()
									navigate(item.href)
								}}
							>
								<Icon name={item.icon} className="size-5 text-muted-foreground" aria-hidden />
								<div className="min-w-0 flex-1">
									<div className="truncate font-medium">{item.label}</div>
									{item.description && (
										<div className="mt-0.5 truncate text-xs text-content-secondary">
											{item.description}
										</div>
									)}
								</div>
								<CommandShortcut>
									<Icon name="arrow-right" className="size-4" aria-hidden />
								</CommandShortcut>
							</CommandItem>
						))}
					</CommandGroup>
				))}
			</CommandList>

			{/* En pantallas táctiles no hay teclado que explicar */}
			<div className="hidden items-center gap-5 border-t border-border px-5 py-3 text-xs text-muted-foreground sm:flex">
				<KeyHint keys={['↵']}>seleccionar</KeyHint>
				<KeyHint keys={['↑', '↓']}>navegar</KeyHint>
				<KeyHint keys={['esc']}>cerrar</KeyHint>
			</div>
		</Command>
	)
}

function KeyHint({ keys, children }: { keys: string[]; children: string }) {
	return (
		<span className="flex items-center gap-2">
			<span className="flex gap-1">
				{keys.map((key) => (
					<Kbd key={key}>{key}</Kbd>
				))}
			</span>
			{children}
		</span>
	)
}
