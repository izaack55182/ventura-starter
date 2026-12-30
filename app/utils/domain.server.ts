import { getServerEnv } from './env.server'

/**
 * Dominio público de la app. Acaba en los enlaces de los correos (recuperar contraseña) y en la
 * validación de passkeys, así que en producción sale siempre de `APP_URL`: detrás del proxy la
 * petición llega como `http://`, y las cabeceras `Host` y `X-Forwarded-*` las puede enviar el cliente.
 */
export function getDomainUrl(request: Request) {
	return getServerEnv().APP_URL ?? new URL(request.url).origin
}
