import { reactRouter } from '@react-router/dev/vite'
import { type SentryReactRouterBuildOptions, sentryReactRouter } from '@sentry/react-router/vite'
import tailwindcss from '@tailwindcss/vite'
import { reactRouterDevTools } from 'react-router-devtools'
import { reactRouterHonoServer } from 'react-router-hono-server/dev'
import { defineConfig } from 'vite'
import { iconsSpritesheet } from 'vite-plugin-icons-spritesheet'
import tsconfigPaths from 'vite-tsconfig-paths'

const MODE = process.env.NODE_ENV

export default defineConfig((config) => {
	return {
		sentryConfig,
		server: {
			open: true,
			port: Number(process.env.PORT) || 3000,
		},
		plugins: [
			reactRouterDevTools(),
			tailwindcss(),
			iconsSpritesheet({
				inputDir: './other/icons',
				outputDir: './public/icons',
				fileName: 'sprite.svg',
				withTypes: true,
				typesOutputFile: './app/components/ui/icons/types.ts',
				formatter: 'biome',
				iconNameTransformer: (name) => name,
			}),
			reactRouter(),
			reactRouterHonoServer({
				runtime: 'bun',
				serverEntryPoint: './server',
				dev: {
					exclude: [/^\/(other\/icons)\/.+/, /^\/(other\/locales)\/.+/],
				},
			}),

			tsconfigPaths(),
			MODE === 'production' && process.env.SENTRY_AUTH_TOKEN
				? sentryReactRouter(sentryConfig, config)
				: null,
		],
	}
})

const sentryConfig: SentryReactRouterBuildOptions = {
	org: process.env.SENTRY_ORG,
	project: process.env.SENTRY_PROJECT,
	authToken: process.env.SENTRY_AUTH_TOKEN,
	release: {
		name: process.env.COMMIT_SHA,
		setCommits: {
			auto: true,
		},
	},
	sourcemaps: {
		filesToDeleteAfterUpload: ['./build/**/*.map'],
	},
}
