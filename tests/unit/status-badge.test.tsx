import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { StatusBadge, type StatusMap } from '@/components/status-badge'

const MAP = {
	paid: { label: 'Pagado', variant: 'success' },
} satisfies StatusMap

describe('StatusBadge', () => {
	it('muestra la etiqueta y el color del estado', () => {
		render(<StatusBadge status="paid" map={MAP} />)
		expect(screen.getByText('Pagado')).toHaveClass('text-success')
	})

	it.each(['refunded', 'toString'])('muestra en neutro un estado desconocido: %s', (status) => {
		render(<StatusBadge status={status} map={MAP} />)
		expect(screen.getByText(status)).toHaveClass('bg-secondary')
	})

	it('no muestra nada sin estado', () => {
		const { container } = render(<StatusBadge status={null} map={MAP} />)
		expect(container).toBeEmptyDOMElement()
	})
})
