// CORE

import { getFormProps, getInputProps, useForm } from '@conform-to/react'
import { getZodConstraint, parseWithZod } from '@conform-to/zod'
import { Form, Link, useActionData, useSearchParams } from 'react-router'
import { HoneypotInputs } from 'remix-utils/honeypot/react'
// UTILS
import { z } from 'zod'
import { GeneralErrorBoundary } from '@/components/error-boundary'
import { OTPField } from '@/components/form-field/otp'
import { buttonVariants } from '@/components/ui/button'
// COMPONENTS
import { FormContent, FormErrors, FormRow } from '@/components/ui/form'
import { Icon } from '@/components/ui/icon'
import { StatusButton } from '@/components/ui/status-button'
import type { Route } from '@/rr/features/security/authentication/routes/+types/verify'
import { checkHoneypot } from '@/utils/honeypot.server'
import { useIsPending } from '@/utils/misc'
import { getMeta } from '@/utils/seo/meta'
// QUERIES
import { validateRequest } from '../server/verify.server'
export const codeQueryParam = 'code'
export const targetQueryParam = 'target'
export const typeQueryParam = 'type'
export const redirectToQueryParam = 'redirectTo'
const types = ['onboarding', 'reset-password', 'change-email', '2fa'] as const
const VerificationTypeSchema = z.enum(types)
export type VerificationTypes = z.infer<typeof VerificationTypeSchema>

const RETRY_PATHS: Record<VerificationTypes, string> = {
	onboarding: '/signup',
	'reset-password': '/forgot-password',
	'change-email': '/c/profile',
	'2fa': '/login',
}

export const VerifySchema = z.object({
	[codeQueryParam]: z.string().min(6).max(6),
	[typeQueryParam]: VerificationTypeSchema,
	[targetQueryParam]: z.string(),
	[redirectToQueryParam]: z.string().optional(),
})

export const meta: Route.MetaFunction = ({ matches }) => {
	return getMeta({ title: 'Verificar', matches, noIndex: true })
}

export async function action({ request }: Route.ActionArgs) {
	const formData = await request.formData()
	await checkHoneypot(formData)
	return validateRequest(request, formData)
}

export default function VerifyRoute() {
	const actionData = useActionData<typeof action>()
	const [searchParams] = useSearchParams()
	const isPending = useIsPending()
	const parseWithZodType = VerificationTypeSchema.safeParse(searchParams.get(typeQueryParam))
	const type = parseWithZodType.success ? parseWithZodType.data : null

	const checkEmail = (
		<div className="text-center">
			<h1 className="text-2xl font-semibold tracking-tight">{'Revisa tu correo'}</h1>
			<p className="text-sm text-muted-foreground mt-2">
				{type === 'reset-password'
					? 'Si la cuenta existe, te enviamos un código para restablecer la contraseña.'
					: 'Te enviamos un código para verificar tu correo.'}
			</p>
		</div>
	)

	const headings: Record<VerificationTypes, React.ReactNode> = {
		onboarding: checkEmail,
		'reset-password': checkEmail,
		'change-email': checkEmail,
		'2fa': (
			<div className="text-center">
				<h1 className="text-2xl font-semibold tracking-tight">{'Abre tu app de autenticación'}</h1>
				<p className="text-sm text-muted-foreground mt-2">
					{'Ingresa el código 2FA para verificar tu identidad.'}
				</p>
			</div>
		),
	}

	const [form, fields] = useForm({
		id: 'verify-form',
		constraint: getZodConstraint(VerifySchema),
		onValidate({ formData }) {
			return parseWithZod(formData, { schema: VerifySchema })
		},
		lastResult: actionData?.result,
		defaultValue: {
			code: searchParams.get(codeQueryParam),
			type: type,
			target: searchParams.get(targetQueryParam),
			redirectTo: searchParams.get(redirectToQueryParam),
		},
	})

	return (
		<div className="flex flex-col justify-center">
			{type ? (
				headings[type]
			) : (
				<div className="text-center">
					<h1 className="text-2xl font-semibold tracking-tight">
						{'Tipo de verificación inválido'}
					</h1>
				</div>
			)}
			<div className="mx-auto mt-6 w-full max-w-sm">
				<Form method="POST" {...getFormProps(form)}>
					<FormContent>
						<FormRow>
							<OTPField
								meta={fields[codeQueryParam]}
								labelProps={{
									children: 'Código',
								}}
								inputProps={{
									...getInputProps(fields[codeQueryParam], { type: 'text' }),
									autoComplete: 'one-time-code',
									autoFocus: true,
								}}
								className="items-center"
							/>
						</FormRow>
					</FormContent>
					<FormErrors errors={form.allErrors} />
					<div className="mt-8 flex flex-col-reverse sm:flex-row sm:justify-between sm:items-center gap-4">
						<HoneypotInputs />
						<input {...getInputProps(fields[typeQueryParam], { type: 'hidden' })} />
						<input
							{...getInputProps(fields[targetQueryParam], {
								type: 'hidden',
							})}
						/>
						<input
							{...getInputProps(fields[redirectToQueryParam], {
								type: 'hidden',
							})}
						/>
						<Link
							to={RETRY_PATHS[type ?? 'onboarding']}
							className={buttonVariants({ variant: 'ghost' })}
						>
							<Icon name="arrow-left" />
							{type === '2fa' ? 'Volver al login' : 'Pedir otro código'}
						</Link>
						<StatusButton
							className="w-full sm:w-auto min-w-[120px]"
							status={isPending ? 'pending' : (form.status ?? 'idle')}
							type="submit"
							disabled={isPending}
						>
							<Icon name="shield-check" />
							{'Verificar'}
						</StatusButton>
					</div>
				</Form>
			</div>
		</div>
	)
}

export function ErrorBoundary() {
	return <GeneralErrorBoundary />
}
