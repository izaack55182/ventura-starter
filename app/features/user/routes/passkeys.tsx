import { startRegistration } from '@simplewebauthn/browser'
import { formatDistanceToNow } from 'date-fns'
import { es } from 'date-fns/locale'
import { and, desc, eq } from 'drizzle-orm'
import { useState } from 'react'
import { data, Form, useFetcher, useRevalidator } from 'react-router'
import { z } from 'zod'
import { DialogDrawerWrapper } from '@/components/dialog-drawer-wrapper'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'
import { Input } from '@/components/ui/input'
import * as schema from '@/drizzle/schema.server.ts'
import { requireUserId } from '@/features/security/authentication/server/auth.server.ts'
import type { Route } from '@/rr/features/user/routes/+types/passkeys.ts'
import { db } from '@/utils/db.server.ts'
import { getMeta } from '@/utils/seo/meta'

export const meta: Route.MetaFunction = ({ matches }) => {
	return getMeta({ title: 'Passkeys', matches, noIndex: true })
}

export const handle = {
	breadcrumb: <Icon name="passkey">Passkeys</Icon>,
}

export async function loader({ request }: Route.LoaderArgs) {
	const userId = await requireUserId(request)
	const passkeys = await db.query.passkey.findMany({
		where: eq(schema.passkey.userId, userId),
		orderBy: [desc(schema.passkey.createdAt)],
		columns: {
			id: true,
			name: true,
			deviceType: true,
			createdAt: true,
		},
	})
	return { passkeys }
}

const RenameSchema = z.object({
	passkeyId: z.string(),
	// Dejarlo vacío quita el nombre
	name: z
		.string()
		.trim()
		.max(60, 'El nombre puede tener 60 caracteres como máximo')
		.transform((name) => name || null),
})

export async function action({ request }: Route.ActionArgs) {
	const userId = await requireUserId(request)
	const formData = await request.formData()
	const intent = formData.get('intent')

	if (intent === 'delete') {
		const passkeyId = formData.get('passkeyId')
		if (typeof passkeyId !== 'string') {
			return Response.json({ status: 'error', error: 'Invalid passkey ID' }, { status: 400 })
		}

		await db
			.delete(schema.passkey)
			.where(and(eq(schema.passkey.id, passkeyId), eq(schema.passkey.userId, userId)))
		return Response.json({ status: 'success' })
	}

	if (intent === 'rename') {
		const result = RenameSchema.safeParse(Object.fromEntries(formData))
		if (!result.success) {
			const error = result.error.issues[0]?.message ?? 'Nombre no válido'
			return data({ status: 'error', error } as const, { status: 400 })
		}

		const { passkeyId, name } = result.data
		await db
			.update(schema.passkey)
			.set({ name, updatedAt: new Date() })
			.where(and(eq(schema.passkey.id, passkeyId), eq(schema.passkey.userId, userId)))
		return data({ status: 'success' } as const)
	}

	return Response.json({ status: 'error', error: 'Invalid intent' }, { status: 400 })
}

const RegistrationOptionsSchema = z.object({
	options: z.object({
		rp: z.object({
			id: z.string(),
			name: z.string(),
		}),
		user: z.object({
			id: z.string(),
			name: z.string(),
			displayName: z.string(),
		}),
		challenge: z.string(),
		pubKeyCredParams: z.array(
			z.object({
				type: z.literal('public-key'),
				alg: z.number(),
			})
		),
		authenticatorSelection: z
			.object({
				authenticatorAttachment: z.enum(['platform', 'cross-platform']).optional(),
				residentKey: z.enum(['required', 'preferred', 'discouraged']).optional(),
				userVerification: z.enum(['required', 'preferred', 'discouraged']).optional(),
				requireResidentKey: z.boolean().optional(),
			})
			.optional(),
	}),
}) satisfies z.ZodType<{ options: PublicKeyCredentialCreationOptionsJSON }>

type Passkey = Route.ComponentProps['loaderData']['passkeys'][number]

function PasskeyItem({ passkey }: { passkey: Passkey }) {
	const renameFetcher = useFetcher<{ status: 'success' } | { status: 'error'; error: string }>()
	const [isEditing, setIsEditing] = useState(false)
	const label =
		passkey.name ??
		(passkey.deviceType === 'multiDevice' ? 'Passkey sincronizada' : 'Passkey de un dispositivo')
	const isSaving = renameFetcher.state !== 'idle'
	const error = renameFetcher.data?.status === 'error' ? renameFetcher.data.error : null

	async function handleRename(formData: FormData) {
		await renameFetcher.submit(formData, { method: 'POST' })
		setIsEditing(false)
	}

	return (
		<li className="border-border flex items-center justify-between gap-4 rounded-xl border p-4 bg-card/50">
			<div className="flex min-w-0 flex-1 flex-col gap-1">
				{isEditing ? (
					<form action={handleRename} className="flex items-center gap-2">
						<input type="hidden" name="intent" value="rename" />
						<input type="hidden" name="passkeyId" value={passkey.id} />
						<Input
							name="name"
							aria-label="Nombre de la passkey"
							defaultValue={passkey.name ?? ''}
							placeholder="Ej. Portátil del trabajo"
							maxLength={60}
							autoFocus
						/>
						<Button type="submit" size="sm" disabled={isSaving}>
							Guardar
						</Button>
						<Button type="button" variant="ghost" size="sm" onClick={() => setIsEditing(false)}>
							Cancelar
						</Button>
					</form>
				) : (
					<div className="flex items-center gap-2">
						<Icon name="lock" className="text-primary size-4 shrink-0" />
						<span className="truncate font-semibold text-sm">{label}</span>
					</div>
				)}
				{error ? <p className="text-destructive text-xs">{error}</p> : null}
				<div className="text-muted-foreground text-xs">
					Registrada hace {formatDistanceToNow(new Date(passkey.createdAt), { locale: es })}
				</div>
			</div>
			{isEditing ? null : (
				<div className="flex shrink-0 items-center gap-1">
					<Button type="button" variant="ghost" size="icon-sm" onClick={() => setIsEditing(true)}>
						<Icon name="pencil" className="size-4" aria-hidden />
						<span className="sr-only">Cambiar nombre de {label}</span>
					</Button>
					<Form method="POST">
						<input type="hidden" name="passkeyId" value={passkey.id} />
						<Button type="submit" name="intent" value="delete" variant="ghost" size="icon-sm">
							<Icon name="circle-minus" className="size-4" aria-hidden />
							<span className="sr-only">Eliminar {label}</span>
						</Button>
					</Form>
				</div>
			)}
		</li>
	)
}

export default function Passkeys({ loaderData }: Route.ComponentProps) {
	const revalidator = useRevalidator()
	const [error, setError] = useState<string | null>(null)

	async function handlePasskeyRegistration() {
		try {
			setError(null)
			const resp = await fetch('/webauthn/registration')
			const jsonResult = await resp.json()
			const parsedResult = RegistrationOptionsSchema.parse(jsonResult)

			const regResult = await startRegistration({
				optionsJSON: parsedResult.options,
			})

			const verificationResp = await fetch('/webauthn/registration', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(regResult),
			})

			if (!verificationResp.ok) {
				throw new Error('Failed to verify registration')
			}

			void revalidator.revalidate()
		} catch (_err) {
			setError('Failed to create passkey. Please try again.')
		}
	}

	return (
		<DialogDrawerWrapper
			title="Administrar Passkeys"
			description="Inicia sesión de forma segura sin contraseña usando tu huella, rostro o dispositivo."
			redirectTo="/c/profile"
		>
			<div className="flex flex-col gap-6">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div>
						<h2 className="text-body-sm font-semibold">Passkeys registradas</h2>
						<p className="text-body-xs text-content-secondary">
							Administra los dispositivos con los que puedes iniciar sesión.
						</p>
					</div>
					<form action={handlePasskeyRegistration}>
						<Button type="submit" size="sm" className="w-full sm:w-auto">
							<Icon name="plus" />
							Agregar passkey
						</Button>
					</form>
				</div>

				{error ? (
					<div className="bg-destructive/15 text-destructive rounded-lg p-4 text-sm">{error}</div>
				) : null}

				{loaderData.passkeys.length ? (
					<ul className="flex flex-col gap-3" title="passkeys">
						{loaderData.passkeys.map((passkey) => (
							<PasskeyItem key={passkey.id} passkey={passkey} />
						))}
					</ul>
				) : (
					<div className="text-muted-foreground text-center py-8 text-sm">
						Aún no tienes passkeys registradas.
					</div>
				)}
			</div>
		</DialogDrawerWrapper>
	)
}
