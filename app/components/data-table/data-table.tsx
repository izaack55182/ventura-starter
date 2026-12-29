import type {
	ColumnFiltersState,
	ColumnVisibilityState,
	ExpandedState,
	PaginationState,
	RowData,
	RowSelectionState,
	SortingState,
} from '@tanstack/react-table'
import { flexRender, useTable } from '@tanstack/react-table'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigation, useNavigationType, useSearchParams } from 'react-router'
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from '@/components/ui/table'
import { cn } from '@/utils/misc'
import { DataTableChart } from './data-table-chart'
import { DataTablePagination } from './data-table-pagination'
import { DataTableToolbar } from './data-table-toolbar'
import {
	type ColumnDef,
	type DataTableInstance,
	type DataTableRow,
	dataTableFeatures,
	fuzzyFilter,
} from './features'
import { useLocalStorage } from './hooks/use-local-storage'
import { baseFilterSchema } from './schemas'

import type { DataTableFilterField } from './types'
import { getColumnFiltersFromUrl } from './url-filters'

interface DataTableProps<TData extends RowData> {
	// biome-ignore lint/suspicious/noExplicitAny: cada columna tiene su propio tipo de valor
	columns: ColumnDef<TData, any>[]
	data: TData[]
	rowCount: number
	defaultColumnFilters?: ColumnFiltersState
	filterFields?: DataTableFilterField<TData>[]
	exportPath?: string
	getRowCanExpand?: (row: DataTableRow<TData>) => boolean
	/** Id estable por fila: permite conservar la selección entre páginas */
	getRowId?: (row: TData) => string
	/** Clave para recordar las columnas visibles. Por defecto, la ruta actual */
	storageKey?: string
	renderSubComponent?: (props: { row: DataTableRow<TData> }) => React.ReactElement
	renderToolbarFilters?: (table: DataTableInstance<TData>) => React.ReactNode
	renderChart?: (props: { table: DataTableInstance<TData> }) => React.ReactNode
	actions?: React.ReactNode
	manualPagination?: boolean
	manualSorting?: boolean
	manualFiltering?: boolean
	variant?: 'default' | 'borderless'
}

function DataTable<TData extends RowData>({
	columns,
	data,
	rowCount,
	defaultColumnFilters = [],
	filterFields = [],
	getRowCanExpand,
	getRowId,
	storageKey,
	exportPath,
	renderSubComponent,
	renderToolbarFilters = () => null,
	renderChart = () => null,
	actions,
	manualPagination = true,
	manualSorting = true,
	manualFiltering = true,
	variant = 'default',
}: DataTableProps<TData>) {
	const navigation = useNavigation()
	const location = useLocation()
	const navigationType = useNavigationType()
	const [searchParams] = useSearchParams()

	const isLoading =
		navigation.state === 'loading' && navigation.location.pathname === location.pathname

	const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(() => {
		const urlFilters = getColumnFiltersFromUrl(searchParams, filterFields)
		return urlFilters.length > 0 ? urlFilters : defaultColumnFilters
	})

	// La URL es la única fuente de verdad de la página y el orden: así los enlaces, el botón
	// atrás y el loader siempre coinciden con lo que muestra la tabla.
	const query = searchParams.toString()
	const { sorting, pagination } = useMemo(() => {
		const params = new URLSearchParams(query)
		const { offset, limit, sortColumn, sortDirection } = baseFilterSchema.parse(
			Object.fromEntries(params)
		)
		const sorting: SortingState = sortColumn
			? [{ id: sortColumn, desc: sortDirection === 'desc' }]
			: []
		const pagination: PaginationState = {
			pageIndex: Math.floor(offset / limit),
			pageSize: limit,
		}
		return { sorting, pagination }
	}, [query])

	const [columnVisibility, setColumnVisibility] = useLocalStorage<ColumnVisibilityState>(
		`data-table-visibility:${storageKey ?? location.pathname}`,
		{}
	)
	const [globalFilter, setGlobalFilter] = useState(searchParams.get('search') ?? '')
	const [rowSelection, setRowSelection] = useState<RowSelectionState>({})
	const [expanded, setExpanded] = useState<ExpandedState>({})

	// Atrás/adelante cambia la URL sin pasar por el input. Solo en POP, para no pisar lo que
	// se está escribiendo cuando termina una navegación anterior.
	const isFirstRender = useRef(true)
	// biome-ignore lint/correctness/useExhaustiveDependencies: solo al cambiar la URL
	useEffect(() => {
		if (isFirstRender.current) {
			isFirstRender.current = false
			return
		}
		if (navigationType !== 'POP') return
		setGlobalFilter(searchParams.get('search') ?? '')
		if (filterFields.length > 0) {
			setColumnFilters(getColumnFiltersFromUrl(searchParams, filterFields))
		}
	}, [navigationType, query])

	// Sin getRowId las filas se identifican por posición: al cambiar de página, la selección
	// pasaría a otros registros.
	const hasStableIds = Boolean(getRowId) || !manualPagination
	// biome-ignore lint/correctness/useExhaustiveDependencies: query es el disparador
	useEffect(() => {
		if (hasStableIds) return
		setRowSelection({})
		setExpanded({})
	}, [query, hasStableIds])

	const table = useTable({
		features: dataTableFeatures,
		data,
		columns,
		getRowId: getRowId ? (row) => getRowId(row) : undefined,
		manualPagination,
		rowCount: manualPagination ? rowCount : undefined,
		autoResetPageIndex: false,
		manualSorting,
		onColumnVisibilityChange: (updater) => {
			const newValue = typeof updater === 'function' ? updater(columnVisibility) : updater
			setColumnVisibility(newValue)
		},
		globalFilterFn: fuzzyFilter,
		onGlobalFilterChange: setGlobalFilter,
		manualFiltering,
		onColumnFiltersChange: setColumnFilters,
		onRowSelectionChange: setRowSelection,
		onExpandedChange: setExpanded,
		getRowCanExpand,
		state: {
			sorting,
			pagination,
			columnFilters,
			columnVisibility,
			globalFilter,
			rowSelection,
			expanded,
		},
	})

	const hasRows = table.getRowModel().rows?.length > 0

	const isBorderless = variant === 'borderless'

	return (
		<div className="flex max-w-full flex-1 flex-col gap-4 overflow-hidden">
			<DataTableChart table={table}>{renderChart({ table })}</DataTableChart>

			<DataTableToolbar
				table={table}
				exportPath={exportPath}
				filterFields={filterFields}
				renderToolbarFilters={renderToolbarFilters}
				actions={actions}
			/>

			<div
				className={cn(
					'w-full flex-1 flex flex-col transition-opacity duration-200',
					!isBorderless && 'overflow-hidden rounded-2xl border border-input bg-card',
					isBorderless && 'border-t border-border/10',
					isLoading && 'opacity-60 pointer-events-none'
				)}
			>
				<Table
					wrapperClassName="overflow-auto w-full flex-1 max-h-[max(20rem,calc(100vh-24rem))] relative"
					className="w-full border-separate border-spacing-0"
				>
					<TableHeader className="bg-transparent">
						{table.getHeaderGroups().map((headerGroup) => (
							<TableRow
								key={headerGroup.id}
								className="border-none transition-none select-none hover:bg-transparent"
							>
								{headerGroup.headers.map((header, index) => (
									<TableHead
										key={header.id}
										className={cn(
											'px-4 py-0 h-10 sticky top-0 z-10',
											!isBorderless && 'border-b border-border bg-surface-subtle dark:bg-card',
											header.column.columnDef.meta?.hideOnMobile && 'hidden sm:table-cell',
											isBorderless && [
												'bg-muted/95 border-none',
												index === 0 && 'rounded-l-xl',
												index === headerGroup.headers.length - 1 && 'rounded-r-xl',
											]
										)}
									>
										{header.isPlaceholder
											? null
											: flexRender(header.column.columnDef.header, header.getContext())}
									</TableHead>
								))}
							</TableRow>
						))}
					</TableHeader>
					<TableBody>
						{hasRows ? (
							table.getRowModel().rows.map((row) => (
								<Fragment key={row.id}>
									<TableRow
										data-state={row.getIsSelected() && 'selected'}
										className="group/row border-none hover:bg-surface-subtle"
									>
										{row.getVisibleCells().map((cell, index) => (
											<TableCell
												key={cell.id}
												className={cn(
													'px-4 py-2.5 h-14 text-sm',
													// Con border-separate el borde de <tr> no se dibuja: va en las celdas
													!isBorderless && 'border-b border-border group-last/row:border-b-0',
													cell.column.columnDef.meta?.hideOnMobile && 'hidden sm:table-cell',
													isBorderless && index === 0 && 'rounded-l-xl',
													isBorderless &&
														index === row.getVisibleCells().length - 1 &&
														'rounded-r-xl'
												)}
											>
												{flexRender(cell.column.columnDef.cell, cell.getContext())}
											</TableCell>
										))}
									</TableRow>
									{row.getIsExpanded() && renderSubComponent && (
										<TableRow className="bg-muted/5">
											<TableCell colSpan={row.getVisibleCells().length} className="p-0">
												{renderSubComponent({ row })}
											</TableCell>
										</TableRow>
									)}
								</Fragment>
							))
						) : (
							<TableRow>
								<TableCell
									colSpan={table.getVisibleLeafColumns().length}
									className="h-32 text-center text-sm text-muted-foreground"
								>
									No se encontraron resultados.
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>
				<DataTablePagination table={table} />
			</div>
		</div>
	)
}

export { DataTable }
