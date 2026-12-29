// CORE

import type { RowData } from '@tanstack/react-table'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
// COMPONENTS
import {
	Command,
	CommandEmpty,
	CommandGroup,
	CommandItem,
	CommandList,
} from '@/components/ui/command'
import { Icon } from '@/components/ui/icon'
import { menuItemClassName } from '@/components/ui/menu-styles'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Sortable, SortableDragHandle, SortableItem } from '@/components/ui/sortable'
import { cn } from '@/utils/misc'
import type { DataTableInstance } from './features'

interface DataTableViewOptionsProps<TData extends RowData> {
	table: DataTableInstance<TData>
}

export function DataTableViewOptions<TData extends RowData>({
	table,
}: DataTableViewOptionsProps<TData>) {
	const [open, setOpen] = useState(false)
	const [drag, setDrag] = useState(false)

	const columnOrder = table.state.columnOrder

	const sortedColumns = useMemo(
		() =>
			// Copia: getAllColumns() devuelve el array interno memorizado por TanStack
			[...table.getAllColumns()].sort(
				(a, b) => columnOrder.indexOf(a.id) - columnOrder.indexOf(b.id)
			),
		[columnOrder, table.getAllColumns]
	)

	const totalColumns = table
		.getAllColumns()
		.filter((column) => typeof column.accessorFn !== 'undefined' && column.getCanHide()).length

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<Button variant="outline" size="sm">
					<span>Columnas ({totalColumns})</span>
					<Icon name="chevron-down" className="text-muted-foreground" />
				</Button>
			</PopoverTrigger>
			<PopoverContent side="bottom" align="end" className="w-56 p-1.5">
				<Command className="rounded-none! bg-transparent p-0">
					<CommandList>
						<CommandEmpty>No hay columnas.</CommandEmpty>
						<CommandGroup
							heading="Columnas visibles"
							className="p-0 **:[[cmdk-group-heading]]:px-3"
						>
							<Sortable
								value={sortedColumns.map((c) => ({ id: c.id }))}
								onValueChange={(items) => table.setColumnOrder(items.map((c) => c.id))}
								overlay={<div className="h-9 w-full rounded-xl bg-muted/60" />}
								onDragStart={() => setDrag(true)}
								onDragEnd={() => setDrag(false)}
								onDragCancel={() => setDrag(false)}
							>
								{sortedColumns
									.filter(
										(column) => typeof column.accessorFn !== 'undefined' && column.getCanHide()
									)
									.map((column) => (
										<SortableItem key={column.id} value={column.id} asChild>
											<CommandItem
												value={column.id}
												onSelect={() => column.toggleVisibility(!column.getIsVisible())}
												// El check de la derecha lo pinta CommandItem
												data-checked={column.getIsVisible()}
												aria-checked={column.getIsVisible()}
												className={cn(
													menuItemClassName,
													'cursor-pointer capitalize',
													!column.getIsVisible() && 'text-muted-foreground'
												)}
												disabled={drag}
											>
												<SortableDragHandle
													variant="ghost"
													size="icon"
													className="-ml-1 size-5 text-muted-foreground"
													aria-label="Mover columna"
													// Pulsar el asa no debe ocultar la columna
													onClick={(event) => event.stopPropagation()}
												>
													<Icon name="grip-vertical" className="size-4" aria-hidden="true" />
												</SortableDragHandle>
												<span className="flex-1 truncate">
													{column.columnDef.meta?.label || column.id}
												</span>
											</CommandItem>
										</SortableItem>
									))}
							</Sortable>
						</CommandGroup>
					</CommandList>
				</Command>
			</PopoverContent>
		</Popover>
	)
}
