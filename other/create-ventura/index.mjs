#!/usr/bin/env node
/**
 * create-ventura — scaffolding del Ventura Stack desde la terminal.
 *
 * Uso:
 *   bunx create-ventura@latest mi-app
 *   bunx create-ventura@latest mi-app --name "Mi App"
 *   bunx create-ventura@latest mi-app --target vps
 *   npx  create-ventura@latest mi-app
 *
 * Qué hace:
 *   1. Descarga el template del destino elegido (sin historial de git):
 *      cloudflare → rama main, vps → rama vps.
 *   2. `git init` + `bun install` (instala git hooks vía `prepare`).
 *   3. Corre el setup del template: genera secrets en `.env` y renombra
 *      los archivos del proyecto al nombre elegido.
 *   4. Deja un commit inicial limpio.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createInterface } from 'node:readline/promises'

const TEMPLATE_TARBALL = 'https://codeload.github.com/izaack55182/ventura-starter/tar.gz/refs/heads'

/** Cada destino de despliegue vive en su propia rama del template. */
const TARGETS = {
	cloudflare: { branch: 'main', label: 'Cloudflare Workers' },
	vps: { branch: 'vps', label: 'VPS con Docker, Bun y Caddy' },
}

const c = {
	reset: '\x1b[0m',
	bold: '\x1b[1m',
	dim: '\x1b[2m',
	green: '\x1b[32m',
	cyan: '\x1b[36m',
	red: '\x1b[31m',
}
// biome-ignore lint/suspicious/noConsole: los mensajes son la salida de este CLI
const log = (m) => console.log(m)
const ok = (m) => log(`${c.green}✓${c.reset} ${m}`)
const info = (m) => log(`${c.cyan}›${c.reset} ${m}`)
const fail = (m) => {
	// biome-ignore lint/suspicious/noConsole: los mensajes son la salida de este CLI
	console.error(`${c.red}✗${c.reset} ${m}`)
	process.exit(1)
}

/** Lee un flag de la forma `--name valor` o `--name=valor`. */
function getArg(name) {
	const eq = process.argv.find((a) => a.startsWith(`--${name}=`))
	if (eq) return eq.slice(name.length + 3)
	const i = process.argv.indexOf(`--${name}`)
	const next = process.argv[i + 1]
	if (i !== -1 && next && !next.startsWith('--')) return next
	return undefined
}

function toSlug(name) {
	return name
		.trim()
		.toLowerCase()
		.normalize('NFD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
}

/** "mi-app" -> "Mi App" */
function toDisplay(slug) {
	return slug
		.split('-')
		.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
		.join(' ')
}

function run(cmd, args, cwd, label) {
	const r = spawnSync(cmd, args, { cwd, stdio: 'inherit' })
	if (r.status !== 0) fail(`Falló: ${label ?? `${cmd} ${args.join(' ')}`}`)
}

function has(cmd) {
	return spawnSync(cmd, ['--version'], { stdio: 'ignore' }).status === 0
}

function checkTarget(name) {
	if (!name || !Object.hasOwn(TARGETS, name)) {
		fail(`--target debe ser uno de: ${Object.keys(TARGETS).join(', ')}`)
	}
}

async function main() {
	// 1. Directorio y destino de despliegue
	let dir = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : undefined
	const hasTargetFlag = process.argv.some((a) => a === '--target' || a.startsWith('--target='))
	let targetName = getArg('target')
	// Se valida antes de preguntar nada: `--target` sin valor también es un error
	if (hasTargetFlag) checkTarget(targetName)
	if (process.stdin.isTTY && (!dir || !targetName)) {
		const rl = createInterface({ input: process.stdin, output: process.stdout })
		const ask = async (question, fallback) =>
			(
				await rl.question(`${c.bold}${question}${c.reset} ${c.dim}(${fallback})${c.reset} `)
			).trim() || fallback
		dir ||= await ask('Nombre del directorio', 'mi-app')
		if (!targetName) {
			for (const [name, { label }] of Object.entries(TARGETS)) log(`  ${name.padEnd(12)}${label}`)
			targetName = await ask('Dónde se desplegará', 'cloudflare')
		}
		rl.close()
	}
	if (!dir) fail('Indica el directorio: bunx create-ventura mi-app')
	targetName ??= 'cloudflare'
	checkTarget(targetName)
	const { branch, label } = TARGETS[targetName]

	const slug = toSlug(dir)
	const target = resolve(process.cwd(), dir)
	if (existsSync(target) && readdirSync(target).length > 0) {
		fail(`El directorio "${dir}" ya existe y no está vacío.`)
	}
	const displayName = getArg('name') ?? toDisplay(slug)

	if (!has('bun')) fail('Se requiere Bun (https://bun.sh). Instálalo y reintenta.')

	// 2. Descargar y extraer el template (sin historial de git)
	info(`Descargando el template para ${label}…`)
	const res = await fetch(`${TEMPLATE_TARBALL}/${branch}`)
	if (!res.ok) fail(`No se pudo descargar el template (HTTP ${res.status}).`)
	const tarball = Buffer.from(await res.arrayBuffer())
	mkdirSync(target, { recursive: true })
	// Extrae vía stdin y con cwd en el destino: sin rutas en los argumentos,
	// funciona igual con bsdtar (Windows/macOS) y GNU tar (Linux, Git Bash).
	const tar = spawnSync('tar', ['-xz', '--strip-components=1'], {
		cwd: target,
		input: tarball,
		stdio: ['pipe', 'inherit', 'inherit'],
	})
	if (tar.status !== 0) fail('Falló: extraer el template')
	// El paquete del CLI no forma parte de un proyecto nuevo.
	rmSync(join(target, 'other', 'create-ventura'), { recursive: true, force: true })
	ok(`Template copiado en ${dir}/`)

	// 3. git init antes de instalar (bun install corre `prepare` → lefthook)
	if (has('git')) run('git', ['init', '-q'], target)

	info('Instalando dependencias (bun install)…')
	run('bun', ['install'], target)

	// 4. Setup del template: secrets + renombrado completo
	run('bun', ['run', 'setup', '--name', displayName, '--slug', slug], target)

	// 5. Commit inicial limpio (ya renombrado). --no-verify: es el snapshot del
	// template tal cual; los hooks de lefthook aplican a los commits siguientes.
	if (has('git')) {
		run('git', ['add', '-A'], target)
		const commit = spawnSync(
			'git',
			['commit', '-q', '--no-verify', '-m', 'Initial commit (create-ventura)'],
			{ cwd: target, stdio: 'ignore' }
		)
		if (commit.status === 0) ok('Commit inicial creado.')
		else info('No se pudo crear el commit inicial (¿falta configurar git user.name/email?).')
	}
}

main().catch((e) => fail(e?.message ?? String(e)))
