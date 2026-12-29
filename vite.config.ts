import { cloudflare } from '@cloudflare/vite-plugin'
import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { iconsSpritesheet } from 'vite-plugin-icons-spritesheet'

export default defineConfig(({ mode }) => ({
	optimizeDeps: {
		exclude: ['drizzle-orm', 'drizzle-zod'],
	},
	server: {
		hmr: {
			overlay: false,
		},
		watch: {
			ignored: ['**/node_modules/**', '**/.wrangler/**', '**/*.db*'],
		},
		fs: {
			allow: ['..'],
		},
	},
	build: {
		assetsDir: 'assets',
	},
	plugins: [
		...(mode === 'cloudflare' ? [cloudflare({ viteEnvironment: { name: 'ssr' } })] : []),
		reactRouter(),
		{
			name: 'css-hmr-fix',
			handleHotUpdate({ file, server }) {
				if (file.endsWith('.css')) {
					server.ws.send({
						type: 'custom',
						event: 'css-update',
						data: { file },
					})
					return []
				}
			},
		},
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
	],
	resolve: {
		tsconfigPaths: true,
	},
}))
