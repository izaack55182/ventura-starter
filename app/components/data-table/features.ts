import { type RankingInfo, rankItem } from '@tanstack/match-sorter-utils'
import {
	columnFacetingFeature,
	columnFilteringFeature,
	columnOrderingFeature,
	columnVisibilityFeature,
	createExpandedRowModel,
	createFacetedRowModel,
	createFacetedUniqueValues,
	createFilteredRowModel,
	createPaginatedRowModel,
	createSortedRowModel,
	type FilterFn,
	filterFn_arrIncludes,
	filterFn_arrIncludesAll,
	filterFn_arrIncludesSome,
	filterFn_equals,
	filterFn_equalsString,
	filterFn_includesString,
	filterFn_includesStringSensitive,
	filterFn_inDateRange,
	filterFn_inNumberRange,
	filterFn_weakEquals,
	globalFilteringFeature,
	metaHelper,
	type ReactTable,
	type RowData,
	rowExpandingFeature,
	rowPaginationFeature,
	rowSelectionFeature,
	rowSortingFeature,
	sortFn_alphanumeric,
	sortFn_alphanumericCaseSensitive,
	sortFn_basic,
	sortFn_datetime,
	sortFn_text,
	sortFn_textCaseSensitive,
	type Table,
	type ColumnDef as TanStackColumnDef,
	type Row as TanStackRow,
	tableFeatures,
} from '@tanstack/react-table'

type DataTableColumnMeta = {
	label?: string
	/** Hide this column below the sm breakpoint (640px) */
	hideOnMobile?: boolean
}

// biome-ignore lint/suspicious/noExplicitAny: el filtro sirve para cualquier tipo de fila
export const fuzzyFilter: FilterFn<any, any> = (row, columnId, value, addMeta) => {
	const itemRank = rankItem(row.getValue(columnId), value)
	addMeta?.({ itemRank })
	return itemRank.passed
}

// biome-ignore lint/suspicious/noExplicitAny: el recuento sirve para cualquier tabla
const createUniqueValues = createFacetedUniqueValues<any, any>()

/** Como el de TanStack, pero si la columna contiene arrays cuenta cada elemento por separado. */
// biome-ignore lint/suspicious/noExplicitAny: es la firma que define TanStack
function facetedUniqueValues(table: Table<any, any>, columnId: string) {
	const getUniqueValues = createUniqueValues(table, columnId)
	return () => {
		const rows = table.getGlobalFacetedRowModel().flatRows
		if (!Array.isArray(rows[0]?.getValue(columnId))) return getUniqueValues()

		const counts = new Map<unknown, number>()
		for (const row of rows) {
			const values = row.getValue(columnId)
			if (!Array.isArray(values)) continue
			for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
		}
		return counts
	}
}

/**
 * Lo que saben hacer nuestras tablas. TanStack Table solo incluye en el bundle lo que se registra
 * aquí: para fijar, redimensionar o agrupar columnas, añade su feature.
 * Los nombres de `filterFns` y `sortFns` son los que aceptan las columnas, también en modo `auto`.
 */
export const dataTableFeatures = tableFeatures({
	columnFacetingFeature,
	columnFilteringFeature,
	columnOrderingFeature,
	columnVisibilityFeature,
	globalFilteringFeature,
	rowExpandingFeature,
	rowPaginationFeature,
	rowSelectionFeature,
	rowSortingFeature,
	expandedRowModel: createExpandedRowModel(),
	facetedRowModel: createFacetedRowModel(),
	facetedUniqueValues,
	filteredRowModel: createFilteredRowModel(),
	paginatedRowModel: createPaginatedRowModel(),
	sortedRowModel: createSortedRowModel(),
	filterFns: {
		arrIncludes: filterFn_arrIncludes,
		arrIncludesAll: filterFn_arrIncludesAll,
		arrIncludesSome: filterFn_arrIncludesSome,
		equals: filterFn_equals,
		equalsString: filterFn_equalsString,
		fuzzy: fuzzyFilter,
		inDateRange: filterFn_inDateRange,
		inNumberRange: filterFn_inNumberRange,
		includesString: filterFn_includesString,
		includesStringSensitive: filterFn_includesStringSensitive,
		weakEquals: filterFn_weakEquals,
	},
	sortFns: {
		alphanumeric: sortFn_alphanumeric,
		alphanumericCaseSensitive: sortFn_alphanumericCaseSensitive,
		basic: sortFn_basic,
		datetime: sortFn_datetime,
		text: sortFn_text,
		textCaseSensitive: sortFn_textCaseSensitive,
	},
	columnMeta: metaHelper<DataTableColumnMeta>(),
	filterMeta: metaHelper<{ itemRank: RankingInfo }>(),
})

export type DataTableFeatures = typeof dataTableFeatures

// Tipos de TanStack ya ligados a nuestras features: úsalos en lugar de los originales
export type ColumnDef<TData extends RowData, TValue = unknown> = TanStackColumnDef<
	DataTableFeatures,
	TData,
	TValue
>
export type DataTableInstance<TData extends RowData> = ReactTable<DataTableFeatures, TData>
export type DataTableRow<TData extends RowData> = TanStackRow<DataTableFeatures, TData>
