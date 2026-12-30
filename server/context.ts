import { createContext, RouterContextProvider } from 'react-router'
import { getClientEnv, getServerEnv, type ServerEnv } from '@/utils/env.server'

export type AppLoadContext = {
	isProductionDeployment: boolean
	env: ServerEnv
	clientEnv: ReturnType<typeof getClientEnv>
}

export const appLoadContext = createContext<AppLoadContext>()

export function getLoadContext() {
	const env = getServerEnv()

	const context = new RouterContextProvider()
	context.set(appLoadContext, {
		isProductionDeployment: env.APP_ENV === 'production',
		env,
		clientEnv: getClientEnv(),
	})

	return context
}
