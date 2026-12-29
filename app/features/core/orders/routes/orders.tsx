import { DataTable } from '@/components/data-table/data-table'
import { DataTableColumnCurrency } from '@/components/data-table/data-table-column-currency'
import { DataTableColumnDateTime } from '@/components/data-table/data-table-column-datetime'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import { getSelectColumn } from '@/components/data-table/data-table-column-select'
import type { ColumnDef } from '@/components/data-table/features'
import type { DataTableFilterField } from '@/components/data-table/types'
import { StatusBadge } from '@/components/status-badge'
import { Page, PageContent, PageDescription, PageHeader, PageTitle } from '@/components/ui/page'
import { requireUserId } from '@/features/security/authentication/server/auth.server'
import type { Route } from '@/rr/features/core/orders/routes/+types/orders'
import { getMeta } from '@/utils/seo/meta'
import { MAX_ORDER_TOTAL, ORDER_STATUS, PAYMENT_METHODS } from '../constants'
import { getOrders, type Order } from '../server/orders.server'

export const meta: Route.MetaFunction = ({ matches }) => {
	return getMeta({ title: 'Pedidos', matches, noIndex: true })
}

export async function loader({ request }: Route.LoaderArgs) {
	await requireUserId(request)
	return getOrders(new URL(request.url).searchParams)
}

const columns: ColumnDef<Order>[] = [
	getSelectColumn<Order>(),
	{
		accessorKey: 'id',
		meta: { label: 'Pedido' },
		header: ({ column }) => <DataTableColumnHeader column={column} />,
		cell: ({ row }) => <span className="font-medium">{row.original.id}</span>,
	},
	{
		accessorKey: 'customer',
		meta: { label: 'Cliente' },
		header: ({ column }) => <DataTableColumnHeader column={column} />,
	},
	{
		accessorKey: 'status',
		meta: { label: 'Estado' },
		header: ({ column }) => <DataTableColumnHeader column={column} />,
		cell: ({ row }) => <StatusBadge status={row.original.status} map={ORDER_STATUS} />,
	},
	{
		accessorKey: 'method',
		meta: { label: 'Pago', hideOnMobile: true },
		header: ({ column }) => <DataTableColumnHeader column={column} />,
	},
	{
		accessorKey: 'total',
		meta: { label: 'Total' },
		header: ({ column }) => <DataTableColumnHeader column={column} />,
		cell: ({ row }) => <DataTableColumnCurrency amount={row.original.total} />,
	},
	{
		accessorKey: 'createdAt',
		meta: { label: 'Fecha', hideOnMobile: true },
		header: ({ column }) => <DataTableColumnHeader column={column} />,
		cell: ({ row }) => <DataTableColumnDateTime date={row.original.createdAt} />,
	},
]

const filterFields: DataTableFilterField<Order>[] = [
	{
		type: 'checkbox',
		label: 'Estado',
		value: 'status',
		defaultOpen: true,
		options: Object.entries(ORDER_STATUS).map(([value, { label }]) => ({ value, label })),
	},
	{ type: 'input', label: 'Cliente', value: 'customer', defaultOpen: true },
	{
		type: 'select',
		label: 'Método de pago',
		value: 'method',
		defaultOpen: true,
		options: PAYMENT_METHODS.map((method) => ({ value: method, label: method })),
	},
	{
		type: 'slider',
		label: 'Total',
		value: 'total',
		defaultOpen: true,
		min: 0,
		max: MAX_ORDER_TOTAL,
	},
	{ type: 'timeRange', label: 'Fecha', value: 'createdAt', defaultOpen: true },
]

export default function Orders({ loaderData }: Route.ComponentProps) {
	return (
		<Page>
			<PageHeader>
				<PageTitle>Pedidos</PageTitle>
				<PageDescription>Tabla de ejemplo con datos ficticios.</PageDescription>
			</PageHeader>
			<PageContent className="pt-4">
				<DataTable
					columns={columns}
					data={loaderData.orders}
					rowCount={loaderData.total}
					filterFields={filterFields}
					getRowId={(order) => order.id}
				/>
			</PageContent>
		</Page>
	)
}
