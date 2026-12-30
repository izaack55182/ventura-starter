import { defineConfig, devices } from '@playwright/test'

const PORT = 4173
const BASE_URL = `http://localhost:${PORT}`

/**
 * E2E con navegador real contra el servidor de producción (Bun y Hono). Distinto de Vitest, que cubre unidad/componente en jsdom.
 */
export default defineConfig({
	testDir: './tests/e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 2 : 0,
	workers: process.env.CI ? 1 : undefined,
	reporter: process.env.CI ? 'github' : 'html',
	use: {
		baseURL: BASE_URL,
		trace: 'on-first-retry',
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	webServer: {
		command: 'bun run preview',
		url: BASE_URL,
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
		// Entorno propio: no usa los secrets ni la base de datos de `.env`. Ningún test necesita
		// base de datos; si alguno la usa, apunta DATABASE_URL a una desechable, porque el servidor
		// borra los datos caducados al arrancar.
		env: {
			COOKIE_SECRET: 'e2e_cookie',
			SESSION_SECRET: 'e2e_session',
			HONEYPOT_SECRET: 'e2e_honeypot',
			RESEND_API_KEY: 'MOCK_e2e',
			DATABASE_URL: 'postgres://localhost:1/e2e',
		},
	},
})
