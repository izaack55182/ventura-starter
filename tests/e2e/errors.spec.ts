import { expect, test } from '@playwright/test'

for (const [path, status] of [
	['/no-existe', 404],
	['/404', 404],
	['/500', 500],
] as const) {
	test(`${path} responde ${status} y muestra su página`, async ({ page }) => {
		const response = await page.goto(path)
		expect(response?.status()).toBe(status)
		await expect(page.getByRole('heading', { name: String(status) })).toBeVisible()
		await page.getByRole('link', { name: 'Volver al inicio' }).click()
		await expect(page).toHaveURL('/')
	})
}

test('un método no permitido muestra 405, no 500', async ({ request }) => {
	const response = await request.post('/404', { form: { a: '1' } })
	expect(response.status()).toBe(405)
	expect(await response.text()).toContain('Esta página no admite esa acción.')
})
