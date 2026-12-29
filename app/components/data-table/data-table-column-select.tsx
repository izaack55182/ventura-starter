import type { RowData } from '@tanstack/react-table'
import { Checkbox } from '@/components/ui/checkbox'
import type { ColumnDef } from './features'

/** Columna de selección común a todas las tablas. La tabla necesita `getRowId`. */
export function getSelectColumn<TData extends RowData>(): ColumnDef<TData> {
	return {
		id: 'select',
		enableSorting: false,
		enableHiding: false,
		header: ({ table }) => (
			<Checkbox
				aria-label="Seleccionar página"
				checked={
					table.getIsAllPageRowsSelected() || (table.getIsSomePageRowsSelected() && 'indeterminate')
				}
				onCheckedChange={(checked) => table.toggleAllPageRowsSelected(checked === true)}
			/>
		),
		cell: ({ row }) => (
			<Checkbox
				aria-label={`Seleccionar ${row.id}`}
				checked={row.getIsSelected()}
				onCheckedChange={(checked) => row.toggleSelected(checked === true)}
			/>
		),
	}
}
