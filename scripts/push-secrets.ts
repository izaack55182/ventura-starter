#!/usr/bin/env bun
/**
 * Sube a Cloudflare todos los secrets del Worker de una vez.
 *
 *   bun run secrets:push             # producción, desde .secrets.production
 *   bun run secrets:push --env dev   # [env.dev] de wrangler.toml, desde .secrets.dev
 *
 * La primera vez crea el archivo para que lo rellenes. No se sube a git, y ni Bun ni Vite ni
 * Wrangler lo cargan por su cuenta. Los nombres salen de `secrets.required` en wrangler.toml.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs, parseEnv } from 'node:util'
import { TOML } from 'bun'
import { createSecretsFile, findUndeployable } from './lib/secrets'

type SecretsConfig = { secrets?: { required?: string[] } }

// biome-ignore lint/suspicious/noConsole: los mensajes son la salida de este script
const log = (message: string) => console.log(message)

function main() {
	const { values } = parseArgs({ options: { env: { type: 'string', default: 'production' } } })
	const config = TOML.parse(readFileSync('wrangler.toml', 'utf8')) as SecretsConfig & {
		env?: Record<string, SecretsConfig>
	}

	// Producción es la configuración principal de wrangler.toml, no un [env.*]
	const isProduction = values.env === 'production'
	const keys = (isProduction ? config : config.env?.[values.env])?.secrets?.required
	if (!keys?.length) {
		throw new Error(`wrangler.toml no declara \`secrets.required\` para "${values.env}"`)
	}

	const file = `.secrets.${values.env}`
	if (!existsSync(file)) {
		writeFileSync(file, createSecretsFile(keys), { mode: 0o600 })
		log(`✓ Creado ${file}. Rellena los valores vacíos y repite el comando.`)
		return 0
	}

	const parsed = parseEnv(readFileSync(file, 'utf8'))
	const invalid = findUndeployable(keys, parsed)
	if (invalid.length > 0) {
		throw new Error(
			`No se ha subido nada. Vacíos o con valores de desarrollo en ${file}: ${invalid.join(', ')}`
		)
	}

	const secrets = Object.fromEntries(keys.map((key) => [key, parsed[key]]))
	// Por stdin: como argumentos quedarían visibles para otros procesos
	const { status, error } = spawnSync(
		'wrangler',
		['secret', 'bulk', `--env=${isProduction ? '' : values.env}`],
		{ input: JSON.stringify(secrets), stdio: ['pipe', 'inherit', 'inherit'] }
	)
	if (error) throw error
	return status ?? 1
}

try {
	process.exit(main())
} catch (error) {
	// biome-ignore lint/suspicious/noConsole: los mensajes son la salida de este script
	console.error(`✗ ${error instanceof Error ? error.message : error}`)
	process.exit(1)
}
