import { data } from 'react-router'
import { ErrorPage } from '@/components/error-page'

export function meta() {
	return [
		{ title: '500 - Error del servidor' },
		{ name: 'description', content: 'Algo salió mal de nuestro lado.' },
		{ name: 'robots', content: 'noindex, nofollow' },
	]
}

export function loader() {
	return data(null, { status: 500 })
}

export default function ServerError() {
	return <ErrorPage status={500} />
}
