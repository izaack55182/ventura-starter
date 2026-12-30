import { deleteExpiredAuthData } from '@/features/security/authentication/server/cleanup.server'

const DAY = 24 * 60 * 60 * 1000

/** Borra las sesiones y los códigos caducados al arrancar y cada 24 horas. */
export function scheduleCleanup() {
	const run = () =>
		deleteExpiredAuthData().catch((error) => {
			// biome-ignore lint/suspicious/noConsole: un fallo aquí no debe tumbar el servidor, pero sí verse
			console.error('No se pudieron borrar los datos caducados:', error)
		})
	run()
	// unref: el temporizador no impide que el proceso termine
	setInterval(run, DAY).unref()
}
