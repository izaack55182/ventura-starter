import { useFormatForAria, useHotkey } from '@tanstack/react-hotkeys'
import type { RowData } from '@tanstack/react-table'
import { useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
// COMPONENTS
import { Button } from '@/components/ui/button'
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Icon } from '@/components/ui/icon'
import { Input } from '@/components/ui/input'
import { appHotkeys } from '@/config/hotkeys'
// UTILS
import useUpdateSearchParams from '@/utils/hooks/use-update-search-params'
import { useDebounce } from '@/utils/misc'
import { DataTableFilterSheet } from './data-table-filter-sheet'
import { DataTableViewOptions } from './data-table-view-options'
import type { DataTableInstance } from './features'
import type { DataTableFilterField } from './types'

interface DataTableToolbarProps<TData extends RowData> {
	table: DataTableInstance<TData>
	exportPath?: string
	filterFields?: DataTableFilterField<TData>[]
	renderToolbarFilters?: (table: DataTableInstance<TData>) => React.ReactNode
	actions?: React.ReactNode
}

export function DataTableToolbar<TData extends RowData>({
	table,
	exportPath,
	filterFields = [],
	renderToolbarFilters,
	actions,
}: DataTableToolbarProps<TData>) {
	const filters = table.state.columnFilters
	const [searchParams] = useSearchParams()

	const searchRef = useRef<HTMLInputElement>(null)
	const formatForAria = useFormatForAria()
	useHotkey(appHotkeys['table.search'], () => searchRef.current?.focus())

	const navigate = useNavigate()
	const { updateSearchParams } = useUpdateSearchParams()

	const debouncedNavigate = useDebounce((val: string | null) => {
		navigate(
			{ search: updateSearchParams({ search: val, offset: null }) },
			{ replace: true, preventScrollReset: true }
		)
	}, 400)

	const hasActiveFilters = filters.length > 0 || searchParams.size > 0

	return (
		<div className="flex flex-wrap items-center justify-between gap-4">
			<div className="flex w-full items-center gap-2 sm:w-auto sm:flex-1">
				<div className="relative w-full">
					<Icon
						name="search"
						className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground"
					/>
					<Input
						ref={searchRef}
						aria-keyshortcuts={formatForAria(appHotkeys['table.search'].defaultHotkey)}
						placeholder="Buscar..."
						value={(table.state.globalFilter as string) ?? ''}
						onChange={(event) => {
							const val = event.target.value
							table.setGlobalFilter(val)
							debouncedNavigate(val.trim() === '' ? null : val)
						}}
						className="pl-9 bg-transparent border-input h-9 focus-visible:ring-1 focus-visible:ring-ring focus-visible:bg-background transition-all"
					/>
				</div>
				{filterFields.length > 0 && (
					<DataTableFilterSheet table={table} filterFields={filterFields} />
				)}
				{renderToolbarFilters?.(table)}
			</div>

			<div className="flex items-center gap-2">
				{exportPath && (
					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button variant="outline" size="sm">
								<Icon name="arrow-down-to-line" />
								Exportar
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end">
							<DropdownMenuLabel>Opciones de Exportación</DropdownMenuLabel>
							<DropdownMenuSeparator />

							{hasActiveFilters && (
								<DropdownMenuItem asChild>
									<Link to={exportPath || ''} reloadDocument>
										<Icon name="arrow-down-to-line" />
										<span>Resultados Filtrados</span>
									</Link>
								</DropdownMenuItem>
							)}

							<DropdownMenuItem asChild>
								<Link to={exportPath?.split('?')[0] || ''} reloadDocument>
									<Icon name="arrow-down-to-line" />
									<span>Todos los Datos</span>
								</Link>
							</DropdownMenuItem>
						</DropdownMenuContent>
					</DropdownMenu>
				)}

				<DataTableViewOptions table={table} />
				{actions && <div className="flex items-center gap-2">{actions}</div>}
			</div>
		</div>
	)
}
