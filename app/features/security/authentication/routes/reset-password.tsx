import { getFormProps, getInputProps, useForm } from '@conform-to/react'
import { getZodConstraint, parseWithZod } from '@conform-to/zod'

import { data, Form } from 'react-router'
import { GeneralErrorBoundary } from '@/components/error-boundary.tsx'
import { ErrorList, Field } from '@/components/forms.tsx'
import { StatusButton } from '@/components/ui/status-button.tsx'
import {
	checkIsCommonPassword,
	resetUserPassword,
} from '@/features/security/authentication/server/auth.server.ts'
import { requireResetPasswordUser } from '@/features/security/authentication/server/reset-password.server'
import { verifySessionStorage } from '@/features/security/authentication/server/verification.server'
import { PasswordAndConfirmPasswordSchema } from '@/features/user/schemas'
import { useIsPending } from '@/utils/misc.tsx'
import { getMeta } from '@/utils/seo/meta'
import { redirectWithToast } from '@/utils/toast.server'
import type { Route } from './+types/reset-password'

const ResetPasswordSchema = PasswordAndConfirmPasswordSchema

export async function loader({ request }: Route.LoaderArgs) {
	const { username } = await requireResetPasswordUser(request)
	return { username }
}

export async function action({ request }: Route.ActionArgs) {
	const { id: userId } = await requireResetPasswordUser(request)
	const formData = await request.formData()
	const submission = await parseWithZod(formData, {
		schema: ResetPasswordSchema.superRefine(async ({ password }, ctx) => {
			const isCommonPassword = await checkIsCommonPassword(password)
			if (isCommonPassword) {
				ctx.addIssue({
					path: ['password'],
					code: 'custom',
					message: 'Esta contraseña es demasiado común',
				})
			}
		}),
		async: true,
	})
	if (submission.status !== 'success') {
		return data(
			{ result: submission.reply() },
			{ status: submission.status === 'error' ? 400 : 200 }
		)
	}
	const { password } = submission.value

	await resetUserPassword({ userId, password })
	const verifySession = await verifySessionStorage.getSession()
	return redirectWithToast(
		'/login',
		{
			type: 'success',
			title: 'Contraseña actualizada',
			description: 'Cerramos tus sesiones abiertas. Inicia sesión con la nueva contraseña.',
		},
		{ headers: { 'set-cookie': await verifySessionStorage.destroySession(verifySession) } }
	)
}

export const meta: Route.MetaFunction = ({ matches }) => {
	return getMeta({ title: 'Restablecer contraseña', matches, noIndex: true })
}

export default function ResetPasswordPage({ loaderData, actionData }: Route.ComponentProps) {
	const isPending = useIsPending()

	const [form, fields] = useForm({
		id: 'reset-password',
		constraint: getZodConstraint(ResetPasswordSchema),
		lastResult: actionData?.result,
		onValidate({ formData }) {
			return parseWithZod(formData, { schema: ResetPasswordSchema })
		},
		shouldRevalidate: 'onBlur',
	})

	return (
		<div className="container flex flex-col justify-center pt-20 pb-32">
			<div className="text-center">
				<h1 className="text-h1">Restablecer contraseña</h1>
				<p className="text-body-md text-muted-foreground mt-3">
					Hola, {loaderData.username}. Elige tu nueva contraseña.
				</p>
			</div>
			<div className="mx-auto mt-16 max-w-sm min-w-full sm:min-w-[368px]">
				<Form method="POST" {...getFormProps(form)}>
					<Field
						labelProps={{
							htmlFor: fields.password.id,
							children: 'Nueva contraseña',
						}}
						inputProps={{
							...getInputProps(fields.password, { type: 'password' }),
							autoComplete: 'new-password',
							autoFocus: true,
						}}
						errors={fields.password.errors}
					/>
					<Field
						labelProps={{
							htmlFor: fields.confirmPassword.id,
							children: 'Confirmar contraseña',
						}}
						inputProps={{
							...getInputProps(fields.confirmPassword, { type: 'password' }),
							autoComplete: 'new-password',
						}}
						errors={fields.confirmPassword.errors}
					/>

					<ErrorList errors={form.errors} id={form.errorId} />

					<StatusButton
						className="w-full"
						size="lg"
						status={isPending ? 'pending' : (form.status ?? 'idle')}
						type="submit"
						disabled={isPending}
					>
						Guardar contraseña
					</StatusButton>
				</Form>
			</div>
		</div>
	)
}

export function ErrorBoundary() {
	return <GeneralErrorBoundary />
}
