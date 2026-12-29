import type { ColumnFiltersState } from '@tanstack/react-table'
import { ARRAY_DELIMITER, dateRangeSchema, sliderSchema } from './schemas'
import type { DataTableFilterField } from './types'

function parseFilterValue<TData>(field: DataTableFilterField<TData>, raw: string): unknown {
	switch (field.type) {
		case 'checkbox': {
			const selected = raw.split(ARRAY_DELIMITER)
			const values = field.options
				?.filter((option) => selected.includes(String(option.value)))
				.map((option) => option.value)
			return values?.length ? values : undefined
		}
		case 'slider': {
			const { data } = sliderSchema.safeParse(raw)
			return data && [data.min, data.max]
		}
		case 'timeRange': {
			const { data } = dateRangeSchema.safeParse(raw)
			return data && [data.from, data.to]
		}
		default:
			return raw
	}
}

/** Convierte los parámetros de la URL en el estado de filtros de la tabla. */
export function getColumnFiltersFromUrl<TData>(
	searchParams: URLSearchParams,
	filterFields: DataTableFilterField<TData>[]
): ColumnFiltersState {
	return filterFields.flatMap((field) => {
		const id = String(field.value)
		const raw = searchParams.get(id)
		const value = raw ? parseFilterValue(field, raw) : undefined
		return value === undefined ? [] : [{ id, value }]
	})
}
