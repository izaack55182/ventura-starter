import { useCallback, useEffect, useState } from 'react'

/**
 * El valor guardado se lee después de montar: el servidor no tiene localStorage y leerlo en el
 * primer render provocaría un error de hidratación.
 */
export function useLocalStorage<T>(key: string, initialValue: T): [T, (value: T) => void] {
	const [storedValue, setStoredValue] = useState<T>(initialValue)
	const [defaultValue] = useState(initialValue)

	useEffect(() => {
		try {
			const item = window.localStorage.getItem(key)
			setStoredValue(item ? JSON.parse(item) : defaultValue)
		} catch {
			setStoredValue(defaultValue)
		}
	}, [key, defaultValue])

	const setValue = useCallback(
		(value: T) => {
			setStoredValue(value)
			try {
				window.localStorage.setItem(key, JSON.stringify(value))
			} catch {}
		},
		[key]
	)

	return [storedValue, setValue]
}
