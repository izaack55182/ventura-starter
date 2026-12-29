import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createRoutesStub, useLocation } from 'react-router'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { DataTable } from '@/components/data-table/data-table'
import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header'
import type { ColumnDef } from '@/components/data-table/features'
import { baseFilterSchema } from '@/components/data-table/schemas'
import type { DataTableFilterField } from '@/components/data-table/types'
import { getColumnFiltersFromUrl } from '@/components/data-table/url-filters'

type Item = { id: number; name: string }

const ITEMS: Item[] = Array.from({ length: 57 }, (_, i) => ({ id: i + 1, name: `Item ${i + 1}` }))

const columns: ColumnDef<Item>[] = [
	{
		id: 'select',
		header: 'Sel',
		cell: ({ row }) => (
			<input
				type="checkbox"
				aria-label={`sel-${row.original.name}`}
				checked={row.getIsSelected()}
				onChange={row.getToggleSelectedHandler()}
			/>
		),
	},
	{
		accessorKey: 'name',
		header: ({ column }) => <DataTableColumnHeader column={column} title="Nombre" />,
	},
]

// Las filas se calculan desde la URL, que es lo que haría el loader
function renderTable(
	url: string,
	{
		clientSide = false,
		filterFields,
	}: { clientSide?: boolean; filterFields?: DataTableFilterField<Item>[] } = {}
) {
	function Page() {
		const { search: query } = useLocation()
		const {
			offset,
			limit,
			search = '',
		} = baseFilterSchema.parse(Object.fromEntries(new URLSearchParams(query)))
		const found = ITEMS.filter((item) => item.name.includes(search))
		return (
			<>
				<output data-testid="search">{query}</output>
				<DataTable
					columns={columns}
					data={clientSide ? ITEMS : found.slice(offset, offset + limit)}
					rowCount={found.length}
					manualPagination={!clientSide}
					manualSorting={!clientSide}
					filterFields={filterFields}
				/>
			</>
		)
	}
	const Stub = createRoutesStub([{ path: '/items', Component: Page }])
	render(<Stub initialEntries={[url]} />)
}

const params = () => new URLSearchParams(screen.getByTestId('search').textContent ?? '')

beforeAll(() => {
	// El Request de Node rechaza el AbortSignal de jsdom y ninguna navegación terminaría
	const NodeRequest = globalThis.Request
	globalThis.Request = class extends NodeRequest {
		constructor(input: RequestInfo | URL, init?: RequestInit) {
			super(input, { ...init, signal: undefined })
		}
	}
	Element.prototype.scrollIntoView = () => {}
	Element.prototype.hasPointerCapture = () => false
	globalThis.ResizeObserver = class {
		observe() {}
		unobserve() {}
		disconnect() {}
	}
})
beforeEach(() => localStorage.clear())

const FILTER_FIELDS: DataTableFilterField<Item>[] = [
	{ label: 'Nombre', value: 'name', type: 'select', options: [{ label: 'Uno', value: 'uno' }] },
]

describe('Atajos de la tabla', () => {
	const press = (target: Element, init: KeyboardEventInit) => fireEvent.keyDown(target, init)

	it('/ enfoca el buscador, también en teclado español (Shift+7)', async () => {
		renderTable('/items')
		const search = await screen.findByPlaceholderText('Buscar...')
		press(document.body, { key: '/', code: 'Digit7', shiftKey: true })
		expect(search).toHaveFocus()
	})

	it('F abre los filtros, pero no mientras se escribe', async () => {
		renderTable('/items', { filterFields: FILTER_FIELDS })
		const search = await screen.findByPlaceholderText('Buscar...')
		search.focus()
		press(search, { key: 'f', code: 'KeyF' })
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

		search.blur()
		press(document.body, { key: 'f', code: 'KeyF' })
		const dialog = await screen.findByRole('dialog')

		// Con el panel abierto, los atajos de la página quedan en pausa
		press(dialog, { key: '/', code: 'Slash' })
		expect(search).not.toHaveFocus()
	})
})

describe('DataTable', () => {
	it('lee la página desde offset y limit', async () => {
		renderTable('/items?offset=20&limit=10')
		expect(await screen.findByText('Página 3 de 6')).toBeInTheDocument()
		expect(screen.getByText('Item 21')).toBeInTheDocument()
	})

	it('avanza de página y actualiza filas e indicador', async () => {
		renderTable('/items')
		fireEvent.click(await screen.findByRole('link', { name: 'Página siguiente' }))
		expect(await screen.findByText('Página 2 de 3')).toBeInTheDocument()
		expect(screen.getByText('Item 21')).toBeInTheDocument()

		fireEvent.click(screen.getByRole('link', { name: 'Página siguiente' }))
		expect(await screen.findByText('Página 3 de 3')).toBeInTheDocument()
		expect(screen.queryByRole('link', { name: 'Página siguiente' })).not.toBeInTheDocument()
	})

	it('al cambiar las filas por página vuelve a la primera', async () => {
		renderTable('/items?offset=40&limit=20')
		await screen.findByText('Item 41')
		fireEvent.keyDown(screen.getByRole('combobox', { name: 'Filas por página' }), { key: 'Enter' })
		fireEvent.keyDown(await screen.findByRole('option', { name: '50' }), { key: 'Enter' })
		expect(await screen.findByText('Página 1 de 2')).toBeInTheDocument()
		expect(params().get('limit')).toBe('50')
		expect(screen.getAllByText(/^Item /)).toHaveLength(50)
	})

	it('al buscar vuelve a la primera página', async () => {
		renderTable('/items?offset=40&limit=20')
		await screen.findByText('Item 41')
		fireEvent.change(screen.getByPlaceholderText('Buscar...'), { target: { value: 'Item 5' } })
		await waitFor(() => expect(params().get('search')).toBe('Item 5'))
		expect(params().get('offset')).toBeNull()
		expect(await screen.findByText('Item 50')).toBeInTheDocument()
	})

	it('al ordenar vuelve a la primera página', async () => {
		renderTable('/items?offset=20')
		fireEvent.click(await screen.findByRole('link', { name: /Nombre/ }))
		await waitFor(() => expect(params().get('sortColumn')).toBe('name'))
		expect(params().get('offset')).toBeNull()
	})

	it('no arrastra la selección a otra página', async () => {
		renderTable('/items')
		fireEvent.click(await screen.findByLabelText('sel-Item 1'))
		expect(screen.getByLabelText('sel-Item 1')).toBeChecked()
		fireEvent.click(screen.getByRole('link', { name: 'Página siguiente' }))
		expect(await screen.findByLabelText('sel-Item 21')).not.toBeChecked()
	})

	it('pagina y ordena en el cliente cuando manual* es false', async () => {
		renderTable('/items?limit=10&sortColumn=name&sortDirection=desc', { clientSide: true })
		expect(await screen.findByText('Página 1 de 6')).toBeInTheDocument()
		const rows = within(screen.getByRole('table')).getAllByText(/^Item /)
		expect(rows).toHaveLength(10)
		expect(rows[0]).toHaveTextContent('Item 57')
	})

	it('cuenta por separado los valores de una columna con arrays', async () => {
		const data = [{ tags: ['a', 'b'] }, { tags: ['a'] }, { tags: [] }]
		const Page = () => (
			<DataTable
				columns={[{ accessorKey: 'tags', header: 'Tags' }]}
				data={data}
				rowCount={data.length}
				renderToolbarFilters={(table) => (
					<output data-testid="facets">
						{JSON.stringify([...(table.getColumn('tags')?.getFacetedUniqueValues() ?? [])])}
					</output>
				)}
			/>
		)
		const Stub = createRoutesStub([{ path: '/', Component: Page }])
		render(<Stub />)
		expect(await screen.findByTestId('facets')).toHaveTextContent('[["a",2],["b",1]]')
	})
})

describe('getColumnFiltersFromUrl', () => {
	const fields: DataTableFilterField<Item & { total: number; date: string }>[] = [
		{
			type: 'checkbox',
			label: 'Id',
			value: 'id',
			options: [1, 2].map((value) => ({ label: 'x', value })),
		},
		{ type: 'input', label: 'Nombre', value: 'name' },
		{ type: 'slider', label: 'Total', value: 'total', min: 0, max: 100 },
		{ type: 'timeRange', label: 'Fecha', value: 'date' },
	]

	it('restaura cada tipo de filtro', () => {
		const from = '2026-01-01T00:00:00.000Z'
		const to = '2026-01-31T00:00:00.000Z'
		const url = new URLSearchParams({
			id: '2,9',
			name: 'ana',
			total: '10-50',
			date: `${from},${to}`,
		})
		expect(getColumnFiltersFromUrl(url, fields)).toEqual([
			{ id: 'id', value: [2] },
			{ id: 'name', value: 'ana' },
			{ id: 'total', value: [10, 50] },
			{ id: 'date', value: [new Date(from), new Date(to)] },
		])
	})

	it('ignora valores inválidos', () => {
		const url = new URLSearchParams({ id: '9', total: 'abc', date: 'ayer' })
		expect(getColumnFiltersFromUrl(url, fields)).toEqual([])
	})
})

describe('baseFilterSchema', () => {
	it('usa valores por defecto con parámetros inválidos', () => {
		expect(baseFilterSchema.parse({ offset: '-5', limit: '0', sortDirection: 'x' })).toMatchObject({
			offset: 0,
			limit: 20,
			sortDirection: 'desc',
		})
	})
})
