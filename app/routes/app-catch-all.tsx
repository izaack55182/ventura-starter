import { data } from 'react-router'

/** Rutas inexistentes bajo /c: el 404 lo muestra app-errors, con el menú a la vista. */
export function loader() {
	throw data(null, { status: 404 })
}

export default function AppCatchAll() {
	return null
}
