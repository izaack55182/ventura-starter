import type { StatusMap } from '@/components/status-badge'

export const ORDER_STATUS = {
	paid: { label: 'Pagado', variant: 'success' },
	pending: { label: 'Pendiente', variant: 'warning' },
	cancelled: { label: 'Cancelado', variant: 'error' },
} as const satisfies StatusMap

export type OrderStatus = keyof typeof ORDER_STATUS

export const PAYMENT_METHODS = ['Tarjeta', 'Transferencia', 'Efectivo'] as const

export const MAX_ORDER_TOTAL = 5000
