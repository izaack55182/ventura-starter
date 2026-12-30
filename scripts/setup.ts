#!/usr/bin/env bun
/**
 * Setup del template — Ventura Stack
 *
 * Personaliza una copia recién creada del template:
 *   1. Genera secrets aleatorios y crea `.env` desde `.env.example`.
 *   2. Renombra el proyecto COMPLETO a partir de un solo nombre:
 *      package.json, wrangler.toml (worker prod + dev) y app/config/site.ts
 *      (name, url, twitterHandle, link del repo).
 *   3. Imprime los siguientes pasos (secrets de Cloudflare, deploy…).
 *
 * La identidad "vieja" se LEE de los archivos (no es un placeholder fijo), así
 * funciona sin importar cómo se llame el template del que clonaste.
 *
 * Uso:
 *   bun run setup                       # interactivo
 *   bun run setup --name "Mi App"       # renombra sin prompts (scriptable)
 *   bun run setup --name "Mi App" --slug mi-app
 *   bun run setup --yes                 # solo secrets + .env (sin renombrar)
 *
 * Es idempotente: no sobrescribe `.env` si ya existe.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { connect } from 'node:net'
import { join } from 'node:path'
import { generateSecret } from './lib/secrets'

const ROOT = process.cwd()
const NON_INTERACTIVE = process.argv.includes('--yes') || !process.stdin.isTTY

const c = {
	reset: '\x1b[0m',
	bold: '\x1b[1m',
	dim: '\x1b[2m',
	green: '\x1b[32m',
	cyan: '\x1b[36m',
	yellow: '\x1b[33m',
}
// biome-ignore lint/suspicious/noConsole: los mensajes son la salida de este script
const log = (m: string) => console.log(m)
const ok = (m: string) => log(`${c.green}✓${c.reset} ${m}`)
const info = (m: string) => log(`${c.cyan}›${c.reset} ${m}`)

function ask(question: string, fallback: string): string {
	if (NON_INTERACTIVE) return fallback
	const answer = prompt(`${c.bold}${question}${c.reset} ${c.dim}(${fallback})${c.reset}`)
	return answer?.trim() || fallback
}

/** Convierte un nombre visible a slug kebab-case sin acentos. */
function toSlug(name: string): string {
	return name
		.trim()
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
}

/** Escapa una cadena para usarla literal dentro de un RegExp. */
function escapeRe(s: string): string {
	return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Lee un flag de la forma `--name valor` o `--name=valor`. */
function getArg(name: string): string | undefined {
	const eq = process.argv.find((a) => a.startsWith(`--${name}=`))
	if (eq) return eq.slice(name.length + 3)
	const i = process.argv.indexOf(`--${name}`)
	const next = process.argv[i + 1]
	if (i !== -1 && next && !next.startsWith('--')) return next
	return undefined
}

function readFile(relPath: string): string | null {
	const path = join(ROOT, relPath)
	return existsSync(path) ? readFileSync(path, 'utf8') : null
}

function writeFile(relPath: string, content: string) {
	writeFileSync(join(ROOT, relPath), content)
	ok(`Actualizado ${relPath}`)
}

const DEFAULT_POSTGRES_PORT = 5433

/** Puertos que usan los contenedores de Docker, también los detenidos: volverán a pedirlos. */
function getDockerPorts() {
	const docker = (...args: string[]) =>
		spawnSync('docker', args, { encoding: 'utf8', timeout: 10_000 }).stdout ?? ''
	const ids = docker('ps', '-aq').split(/\s+/).filter(Boolean)
	if (ids.length === 0) return new Set<number>()
	const bindings = docker('inspect', '-f', '{{json .HostConfig.PortBindings}}', ...ids)
	return new Set([...bindings.matchAll(/"HostPort":"(\d+)"/g)].map((match) => Number(match[1])))
}

function isListening(port: number) {
	return new Promise<boolean>((resolve) => {
		const socket = connect({ port, host: '127.0.0.1' })
		const finish = (listening: boolean) => {
			socket.destroy()
			resolve(listening)
		}
		socket.once('connect', () => finish(true))
		socket.once('error', () => finish(false))
		// En Windows, un puerto cerrado tarda unos 2 s en responder
		socket.setTimeout(300, () => finish(false))
	})
}

/** Así varios proyectos creados con el template pueden estar encendidos a la vez. */
async function findPostgresPort() {
	const dockerPorts = getDockerPorts()
	let port = DEFAULT_POSTGRES_PORT
	while (dockerPorts.has(port) || (await isListening(port))) port++
	return port
}

async function createEnvironmentFile(templateName: string, targetName: string) {
	const examplePath = join(ROOT, templateName)
	const targetPath = join(ROOT, targetName)

	if (existsSync(targetPath)) {
		info(`${targetName} ya existe — no se sobrescribe.`)
		return
	}
	if (!existsSync(examplePath)) {
		info(`${templateName} no encontrado — se omite la creación de ${targetName}.`)
		return
	}

	const port = await findPostgresPort()
	const content = readFileSync(examplePath, 'utf8')
		.replaceAll(String(DEFAULT_POSTGRES_PORT), String(port))
		.replace('dev_cookie_secret_change_me', generateSecret())
		.replace('dev_session_secret_change_me', generateSecret())
		.replace('dev_honeypot_secret_change_me', generateSecret())

	writeFileSync(targetPath, content)
	ok(`Creado ${targetName} con secrets aleatorios y PostgreSQL en el puerto ${port}.`)
}

function renameProject() {
	const pkg = readFile('package.json')
	const site = readFile('app/config/site.ts')
	const wrangler = readFile('wrangler.toml')

	// Identidad actual leída de los archivos (no placeholders fijos). Cada
	// archivo declara la suya: `bun create` renombra package.json al nombre del
	// directorio, así que puede divergir del worker name de wrangler.toml.
	const oldSlug = pkg?.match(/"name":\s*"([^"]+)"/)?.[1] ?? 'app'
	const oldWorker = wrangler?.match(/^name\s*=\s*"([^"]+)"/m)?.[1] ?? oldSlug
	const oldDisplay = site?.match(/name:\s*'([^']+)'/)?.[1] ?? oldSlug

	const argName = getArg('name')
	const argSlug = getArg('slug')
	const displayName = argName ?? ask('Nombre del proyecto (visible)', oldDisplay)
	const slug = toSlug(
		argSlug ?? argName ?? ask('Slug (kebab-case, para worker/package)', toSlug(displayName))
	)

	if (slug === oldSlug && slug === oldWorker && displayName === oldDisplay) {
		info('Nombre sin cambios — se omite el renombrado.')
		return
	}

	// package.json — solo el campo name
	if (pkg && slug !== oldSlug) {
		writeFile(
			'package.json',
			pkg.replace(new RegExp(`("name":\\s*")${escapeRe(oldSlug)}(")`), `$1${slug}$2`)
		)
	}

	// wrangler.toml — reemplaza todas las apariciones del nombre viejo (cubre el
	// worker de prod y el de dev "<slug>-dev", además de comentarios).
	if (wrangler && slug !== oldWorker) {
		writeFile('wrangler.toml', wrangler.split(oldWorker).join(slug))
	}

	// app/config/site.ts — name, url (cambia solo el subdominio), twitter y repo.
	if (site) {
		let next = site.replace(
			new RegExp(`name:\\s*'${escapeRe(oldDisplay)}'`),
			`name: '${displayName}'`
		)

		const oldUrl = site.match(/url:\s*'([^']+)'/)?.[1]
		if (oldUrl) {
			const suffix = oldUrl.replace(/^https?:\/\/[^./]+/, '') // ej: .claux.workers.dev
			next = next.replace(`url: '${oldUrl}'`, `url: 'https://${slug}${suffix}'`)
		}

		const oldTwitter = site.match(/twitterHandle:\s*'([^']+)'/)?.[1]
		if (oldTwitter) {
			next = next.replace(
				`twitterHandle: '${oldTwitter}'`,
				`twitterHandle: '@${slug.replace(/-/g, '')}'`
			)
		}

		// Link del repo: conserva el owner, cambia el nombre del repo por el slug.
		const repo = site.match(/(https:\/\/github\.com\/[^/]+\/)([^'"]+)/)
		if (repo) {
			next = next.replace(`${repo[1]}${repo[2]}`, `${repo[1]}${slug}`)
		}

		writeFile('app/config/site.ts', next)
	}

	log(`\n${c.green}✓${c.reset} Proyecto renombrado a ${c.bold}${displayName}${c.reset} (${slug}).`)
}

async function main() {
	log(`\n${c.bold}${c.cyan}⚡ Ventura Stack — setup${c.reset}\n`)

	// 1. Secrets y variables de desarrollo
	await createEnvironmentFile('.env.example', '.env')

	// 2. Renombrado del proyecto. Corre si es interactivo, o si se pasó --name
	//    (permite renombrar sin prompts: bun run setup --name "Mi App").
	if (!NON_INTERACTIVE || getArg('name')) renameProject()

	// 3. Siguientes pasos
	log(`\n${c.bold}${c.green}Listo.${c.reset} Siguientes pasos:\n`)
	log(`  ${c.dim}1.${c.reset} ${c.bold}bun install${c.reset}            instala dependencias`)
	log(
		`  ${c.dim}2.${c.reset} ${c.bold}bun run prepare${c.reset}        instala los git hooks (lefthook)`
	)
	log(
		`  ${c.dim}3.${c.reset} ${c.bold}bun run db:up${c.reset}          arranca PostgreSQL en Docker`
	)
	log(
		`  ${c.dim}4.${c.reset} ${c.bold}bun run db:migrate${c.reset}     crea las tablas (y ${c.bold}bun run db:seed${c.reset}, los roles)`
	)
	log(
		`  ${c.dim}5.${c.reset} ${c.bold}bun run dev${c.reset}            arranca el servidor de desarrollo`
	)
	log(
		`\n  ${c.yellow}Deploy a Cloudflare:${c.reset}\n` +
			`    ${c.dim}• Secrets en GitHub (Actions): CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID${c.reset}\n` +
			`    ${c.dim}• Variable en GitHub (Actions) para activar el deploy: CLOUDFLARE_DEPLOY=true${c.reset}\n` +
			`    ${c.dim}• Secrets del worker, antes del primer deploy: bun run secrets:push${c.reset}\n` +
			`    ${c.dim}• Si no existe .github/workflows/deploy.yml, agrégalo o corre 'bunx wrangler deploy'.${c.reset}\n`
	)
}

await main()
