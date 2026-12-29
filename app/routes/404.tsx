import { data } from 'react-router'
import { ErrorPage } from '@/components/error-page'

export function meta() {
	return [
		{ title: '404 - Página no encontrada' },
		{ name: 'description', content: 'La página que buscas no existe.' },
		{ name: 'robots', content: 'noindex, nofollow' },
	]
}

// Sin el status 404 los buscadores indexan cualquier URL inexistente (soft 404)
export function loader() {
	return data(null, { status: 404 })
}

export default function NotFound() {
	return <ErrorPage status={404} />
}
