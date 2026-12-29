import type { RowData } from '@tanstack/react-table'
import type { DataTableInstance } from './features'

export function DataTableChart<TData extends RowData>({
	children,
}: {
	table: DataTableInstance<TData>
	children: React.ReactNode
}) {
	return <>{children}</>
}
