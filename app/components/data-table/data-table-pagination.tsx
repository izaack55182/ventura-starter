import type { RowData } from '@tanstack/react-table'
import { Link, useNavigate } from 'react-router'
// COMPONENTS
import { Button, buttonVariants } from '@/components/ui/button'
import { Icon, type IconName } from '@/components/ui/icon'
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from '@/components/ui/select'
// UTILS
import useUpdateSearchParams from '@/utils/hooks/use-update-search-params'
import type { DataTableInstance } from './features'

const PAGE_SIZES = [10, 20, 50, 100]

interface DataTablePaginationProps<TData extends RowData> {
	table: DataTableInstance<TData>
}

export function DataTablePagination<TData extends RowData>({
	table,
}: DataTablePaginationProps<TData>) {
	const navigate = useNavigate()
	const { updateSearchParams } = useUpdateSearchParams()

	const { pageIndex, pageSize } = table.state.pagination
	const total = table.getRowCount()
	const lastPage = Math.max(table.getPageCount() - 1, 0)
	const selectedCount = Object.values(table.state.rowSelection).filter(Boolean).length

	const from = pageIndex * pageSize + 1
	const to = Math.min((pageIndex + 1) * pageSize, total)
	const pageSizes = PAGE_SIZES.includes(pageSize)
		? PAGE_SIZES
		: [...PAGE_SIZES, pageSize].sort((a, b) => a - b)

	// offset es el número de filas que se saltan, no el número de página
	const pageSearch = (page: number) =>
		updateSearchParams({ offset: page > 0 ? page * pageSize : null })

	return (
		<div className="flex flex-wrap items-center justify-between gap-4 px-4 py-3 border-t border-border">
			<div className="text-body-2xs text-muted-foreground font-medium" aria-live="polite">
				{from <= to ? `${from}–${to} de ${total}` : `${total} resultado(s)`}
				{selectedCount > 0 && ` · ${selectedCount} seleccionada(s)`}
			</div>

			<div className="flex flex-wrap items-center gap-4 lg:gap-12">
				<div className="flex items-center space-x-2">
					<p className="text-body-2xs font-medium text-muted-foreground">Filas por página</p>
					<Select
						value={String(pageSize)}
						onValueChange={(value) => {
							navigate(
								{ search: updateSearchParams({ limit: value, offset: null }) },
								{ replace: true, preventScrollReset: true }
							)
						}}
					>
						<SelectTrigger
							aria-label="Filas por página"
							className="h-8 w-[74px] rounded-full text-body-2xs shadow-none"
						>
							<SelectValue placeholder={pageSize} />
						</SelectTrigger>
						<SelectContent side="top">
							{pageSizes.map((size) => (
								<SelectItem key={size} value={String(size)}>
									{size}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>

				<div className="flex items-center gap-4">
					<div className="flex items-center justify-center text-body-2xs font-medium text-muted-foreground min-w-[80px]">
						{`Página ${pageIndex + 1} de ${lastPage + 1}`}
					</div>

					<nav aria-label="Paginación" className="flex items-center space-x-1">
						<PageLink
							label="Primera página"
							icon="chevrons-left"
							search={pageSearch(0)}
							disabled={pageIndex <= 0}
						/>
						<PageLink
							label="Página anterior"
							icon="chevron-left"
							search={pageSearch(Math.min(pageIndex - 1, lastPage))}
							disabled={pageIndex <= 0}
						/>
						<PageLink
							label="Página siguiente"
							icon="chevron-right"
							search={pageSearch(pageIndex + 1)}
							disabled={pageIndex >= lastPage}
						/>
						<PageLink
							label="Última página"
							icon="chevrons-right"
							search={pageSearch(lastPage)}
							disabled={pageIndex >= lastPage}
						/>
					</nav>
				</div>
			</div>
		</div>
	)
}

function PageLink({
	label,
	icon,
	search,
	disabled,
}: {
	label: string
	icon: IconName
	search: string
	disabled: boolean
}) {
	// Un enlace no se puede deshabilitar: con el teclado seguiría siendo accesible
	if (disabled) {
		return (
			<Button variant="outline" size="icon-sm" disabled aria-label={label}>
				<Icon name={icon} className="size-4" />
			</Button>
		)
	}

	return (
		<Link
			to={{ search }}
			preventScrollReset
			prefetch="intent"
			aria-label={label}
			className={buttonVariants({ variant: 'outline', size: 'icon-sm' })}
		>
			<Icon name={icon} className="size-4" />
		</Link>
	)
}
