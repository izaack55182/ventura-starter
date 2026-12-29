import { createCookie } from 'react-router'
import { ColorSchemeSchema } from '@/routes/resource/color-scheme'
import { getServerEnv } from './env.server'

const env = getServerEnv()

const cookie = createCookie('kb-color-scheme', {
	path: '/',
	sameSite: 'lax',
	httpOnly: true,
	// Sin maxAge es una cookie de sesión y la preferencia se pierde al cerrar el navegador
	maxAge: 60 * 60 * 24 * 365,
	secrets: [env.COOKIE_SECRET],
})

export async function getColorScheme(request: Request) {
	const raw = await cookie.parse(request.headers.get('Cookie'))
	const result = ColorSchemeSchema.safeParse(raw ?? undefined)
	return result.success ? result.data : 'light'
}

export async function setColorScheme(colorScheme: string) {
	return await cookie.serialize(colorScheme)
}
