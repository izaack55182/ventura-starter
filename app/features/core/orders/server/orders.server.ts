import { z } from 'zod'
import {
	ARRAY_DELIMITER,
	baseFilterSchema,
	dateRangeSchema,
	sliderSchema,
} from '@/components/data-table/schemas'
import { ORDER_STATUS, type OrderStatus, PAYMENT_METHODS } from '../constants'

export type Order = {
	id: string
	customer: string
	status: OrderStatus
	method: string
	total: number
	createdAt: Date
}

const orderFilterSchema = baseFilterSchema.extend({
	customer: z.string().optional(),
	status: z
		.string()
		.transform((value) => value.split(ARRAY_DELIMITER))
		.optional(),
	method: z.string().optional(),
	total: sliderSchema.optional().catch(undefined),
	createdAt: dateRangeSchema.optional().catch(undefined),
})

const CUSTOMERS = ['Ana Torres', 'Luis Vega', 'Marta Ruiz', 'Pablo Núñez', 'Sofía León']
const STATUSES = Object.keys(ORDER_STATUS) as OrderStatus[]
const DAY = 24 * 60 * 60 * 1000

/** Datos de ejemplo: un pedido cada dos días hacia atrás desde hoy. */
function getSampleOrders(): Order[] {
	const today = Math.floor(Date.now() / DAY) * DAY
	return Array.from({ length: 134 }, (_, i) => ({
		id: `PED-${String(1134 - i)}`,
		customer: CUSTOMERS[(i * 3) % CUSTOMERS.length] ?? '',
		status: STATUSES[(i * 7 + (i % 4)) % STATUSES.length] ?? 'pending',
		method: PAYMENT_METHODS[(i * 5 + (i % 2)) % PAYMENT_METHODS.length] ?? '',
		total: ((i * 379) % 4900) + 50,
		createdAt: new Date(today - i * 2 * DAY),
	}))
}

const includes = (text: string, query: string) => text.toLowerCase().includes(query.toLowerCase())

/**
 * Página de ejemplo: con datos reales, sustituye el filtrado en memoria por una consulta de
 * Drizzle (where + orderBy + limit + offset) y un count() para `total`.
 */
export function getOrders(searchParams: URLSearchParams) {
	const filters = orderFilterSchema.parse(Object.fromEntries(searchParams))
	const { offset, limit, search, sortColumn, sortDirection } = filters

	const found = getSampleOrders().filter(
		(order) =>
			(!search || includes(`${order.id} ${order.customer}`, search)) &&
			(!filters.customer || includes(order.customer, filters.customer)) &&
			(!filters.status || filters.status.includes(order.status)) &&
			(!filters.method || order.method === filters.method) &&
			(!filters.total || (order.total >= filters.total.min && order.total <= filters.total.max)) &&
			(!filters.createdAt ||
				(order.createdAt >= filters.createdAt.from && order.createdAt <= filters.createdAt.to))
	)

	if (sortColumn && sortColumn in (found[0] ?? {})) {
		const key = sortColumn as keyof Order
		const direction = sortDirection === 'desc' ? -1 : 1
		found.sort((a, b) => (a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0) * direction)
	}

	return { orders: found.slice(offset, offset + limit), total: found.length }
}
