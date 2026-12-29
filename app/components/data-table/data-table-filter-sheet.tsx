import { useFormatForAria, useHotkey } from '@tanstack/react-hotkeys'
import type { RowData } from '@tanstack/react-table'
import { useState } from 'react'
import { useNavigate } from 'react-router'
// COMPONENTS
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetDescription,
	SheetFooter,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from '@/components/ui/sheet'
import { appHotkeys } from '@/config/hotkeys'
// UTILS
import useUpdateSearchParams from '@/utils/hooks/use-update-search-params'
import { DataTableFilterControls } from './data-table-filter-controls'
import type { DataTableInstance } from './features'
// TYPES
import type { DataTableFilterField } from './types'

interface DataTableFilterSheetProps<TData extends RowData> {
	table: DataTableInstance<TData>
	filterFields: DataTableFilterField<TData>[]
}

export function DataTableFilterSheet<TData extends RowData>({
	table,
	filterFields,
}: DataTableFilterSheetProps<TData>) {
	const [open, setOpen] = useState(false)
	const formatForAria = useFormatForAria()
	useHotkey(appHotkeys['table.filters'], () => setOpen(true))

	const navigate = useNavigate()
	const { updateSearchParams } = useUpdateSearchParams()
	const activeCount = table.state.columnFilters.length

	const clearFilters = () => {
		table.setColumnFilters([])
		const emptyFilters = Object.fromEntries(filterFields.map((field) => [field.value, null]))
		navigate(
			{ search: updateSearchParams({ ...emptyFilters, offset: null }) },
			{ replace: true, preventScrollReset: true }
		)
	}

	return (
		<Sheet open={open} onOpenChange={setOpen}>
			<SheetTrigger asChild>
				<Button
					variant="outline"
					size="sm"
					aria-keyshortcuts={formatForAria(appHotkeys['table.filters'].defaultHotkey)}
				>
					<Icon name="sliders-horizontal" className="size-4" aria-hidden />
					Filtros{activeCount > 0 && ` (${activeCount})`}
				</Button>
			</SheetTrigger>
			<SheetContent>
				<SheetHeader>
					<SheetTitle className="text-h6">Filtros</SheetTitle>
					<SheetDescription>Los resultados se actualizan al momento.</SheetDescription>
				</SheetHeader>
				<div className="flex-1 overflow-y-auto px-4">
					<DataTableFilterControls table={table} filterFields={filterFields} showSearch={false} />
				</div>
				<SheetFooter className="border-t border-border sm:flex-row">
					<Button
						variant="outline"
						className="sm:flex-1"
						onClick={clearFilters}
						disabled={activeCount === 0}
					>
						Limpiar filtros
					</Button>
					<SheetClose asChild>
						<Button className="sm:flex-1">Ver {table.getRowCount()} resultados</Button>
					</SheetClose>
				</SheetFooter>
			</SheetContent>
		</Sheet>
	)
}
