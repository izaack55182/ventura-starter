import { AsyncLocalStorage } from 'node:async_hooks'

const storage = new AsyncLocalStorage<Map<unknown, unknown>>()

/** Abre un ámbito que dura lo que la petición. Lo activa el middleware de `root.tsx`. */
export function runInRequestScope<T>(callback: () => T): T {
	return storage.run(new Map(), callback)
}

/**
 * Crea un valor la primera vez que se pide en una petición y lo reutiliza en el resto.
 * Fuera de una petición no hay dónde guardarlo: se crea cada vez.
 */
export function oncePerRequest<T>(key: unknown, create: () => T): T {
	const scope = storage.getStore()
	if (!scope) return create()
	if (!scope.has(key)) scope.set(key, create())
	return scope.get(key) as T
}
