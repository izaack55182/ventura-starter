import { render, screen } from '@testing-library/react'
import { createRoutesStub } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { ErrorPage } from '@/components/error-page'

const renderPage = (status: number, error?: unknown) => {
	const Stub = createRoutesStub([
		{ path: '/', Component: () => <ErrorPage status={status} error={error} /> },
	])
	render(<Stub />)
}

afterEach(() => vi.unstubAllEnvs())

it.each([
	[403, 'No tienes permiso para ver esta página.'],
	[404, 'No pudimos encontrar la página que buscas.'],
	[418, 'No pudimos procesar la solicitud.'],
	[500, 'Ocurrió un error inesperado de nuestro lado.'],
])('muestra el código %i con su mensaje', (status, message) => {
	renderPage(status)
	expect(screen.getByRole('heading', { name: String(status) })).toBeInTheDocument()
	expect(screen.getByText(message)).toBeInTheDocument()
	expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/')
})

it('solo enseña los detalles del error en desarrollo', () => {
	const error = new Error('contraseña de la base de datos')
	vi.stubEnv('DEV', false)
	renderPage(500, error)
	expect(screen.queryByText(/contraseña de la base/)).not.toBeInTheDocument()

	vi.stubEnv('DEV', true)
	renderPage(500, error)
	expect(screen.getByText(/contraseña de la base/)).toBeInTheDocument()
})
