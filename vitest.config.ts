import { defineConfig } from 'vitest/config'

export default defineConfig({
	resolve: { tsconfigPaths: true },
	test: {
		environment: 'jsdom',
		globals: true,
		setupFiles: ['./tests/setup-test-env.ts'],
		include: ['app/**/*.{test,spec}.{ts,tsx}', 'tests/unit/**/*.{test,spec}.{ts,tsx}'],
		exclude: ['tests/e2e/**', 'node_modules/**'],
		css: false,
		// No dependen del .env local: en CI no existe
		env: {
			COOKIE_SECRET: 'test_cookie',
			SESSION_SECRET: 'test_session',
			HONEYPOT_SECRET: 'test_honeypot',
			DATABASE_URL: 'postgres://localhost/test',
			RESEND_API_KEY: 'MOCK_test',
		},
	},
})
