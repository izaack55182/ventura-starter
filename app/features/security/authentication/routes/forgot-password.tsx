import { getFormProps, getInputProps, useForm } from '@conform-to/react'
import { getZodConstraint, parseWithZod } from '@conform-to/zod'

import * as E from '@react-email/components'
import { data, Link, redirect, useFetcher } from 'react-router'
import { HoneypotInputs } from 'remix-utils/honeypot/react'
import { z } from 'zod'
import { GeneralErrorBoundary } from '@/components/error-boundary'
import { ErrorList, Field } from '@/components/forms'
import { StatusButton } from '@/components/ui/status-button'
import { SITE_CONFIG } from '@/config/site'
import { sendEmail } from '@/features/communication/server/email'
import { EmailSchema, UserNameSchema } from '@/features/user/schemas'
import type { Route } from '@/rr/features/security/authentication/routes/+types/forgot-password'
import { checkHoneypot } from '@/utils/honeypot.server'
import { getMeta } from '@/utils/seo/meta'
import { getUserByUsernameOrEmail } from '../server/auth.server'
import {
	deleteVerification,
	getRedirectToUrl,
	prepareVerification,
	wasCodeJustSent,
} from '../server/verify.server'

const ForgotPasswordSchema = z.object({
	usernameOrEmail: z.union([EmailSchema, UserNameSchema], {
		errorMap: () => ({ message: 'Ingresa un nombre de usuario o correo válido' }),
	}),
})

export async function action({ request }: Route.ActionArgs) {
	const formData = await request.formData()
	await checkHoneypot(formData)
	const submission = parseWithZod(formData, { schema: ForgotPasswordSchema })
	if (submission.status !== 'success') {
		return data(
			{ result: submission.reply() },
			{ status: submission.status === 'error' ? 400 : 200 }
		)
	}
	const { usernameOrEmail } = submission.value

	const verification = { type: 'reset-password', target: usernameOrEmail } as const
	const verifyPage = getRedirectToUrl({ request, ...verification }).toString()

	// Misma respuesta exista o no la cuenta, para no revelar quién está registrado. Tampoco se
	// reenvía si acaba de salir un código: evita inundar el correo de otra persona.
	const user = await getUserByUsernameOrEmail(usernameOrEmail)
	if (!user || (await wasCodeJustSent(verification))) {
		return redirect(verifyPage)
	}

	const { verifyUrl, otp } = await prepareVerification({
		period: 10 * 60,
		request,
		...verification,
	})

	const response = await sendEmail({
		to: user.email,
		subject: `Restablece tu contraseña de ${SITE_CONFIG.name}`,
		react: <ForgotPasswordEmail verifyUrl={verifyUrl.toString()} otp={otp} />,
	})

	if (response.status === 'success') {
		return redirect(verifyPage)
	} else {
		await deleteVerification(verification)
		return data(
			{ result: submission.reply({ formErrors: [response.error.message] }) },
			{ status: 500 }
		)
	}
}

function ForgotPasswordEmail({ verifyUrl, otp }: { verifyUrl: string; otp: string }) {
	return (
		<E.Html lang="es" dir="ltr">
			<E.Container>
				<h1>
					<E.Text>Restablece tu contraseña de {SITE_CONFIG.name}</E.Text>
				</h1>
				<p>
					<E.Text>
						Tu código es <strong>{otp}</strong>. Caduca en 10 minutos.
					</E.Text>
				</p>
				<p>
					<E.Text>O abre este enlace:</E.Text>
				</p>
				<E.Link href={verifyUrl}>{verifyUrl}</E.Link>
				<p>
					<E.Text>Si no lo pediste, ignora este correo: tu contraseña no cambiará.</E.Text>
				</p>
			</E.Container>
		</E.Html>
	)
}

export const meta: Route.MetaFunction = ({ matches }) => {
	return getMeta({ title: 'Recuperar contraseña', matches, noIndex: true })
}

export default function ForgotPasswordRoute() {
	const forgotPassword = useFetcher<typeof action>()

	const [form, fields] = useForm({
		id: 'forgot-password-form',
		constraint: getZodConstraint(ForgotPasswordSchema),
		lastResult: forgotPassword.data?.result,
		onValidate({ formData }) {
			return parseWithZod(formData, { schema: ForgotPasswordSchema })
		},
		shouldRevalidate: 'onBlur',
	})

	return (
		<div className="container pt-20 pb-32">
			<div className="flex flex-col justify-center">
				<div className="text-center">
					<h1 className="text-h1">¿Olvidaste tu contraseña?</h1>
					<p className="text-body-md text-muted-foreground mt-3">
						Te enviaremos un código para restablecerla.
					</p>
				</div>
				<div className="mx-auto mt-16 max-w-sm min-w-full sm:min-w-[368px]">
					<forgotPassword.Form method="POST" {...getFormProps(form)}>
						<HoneypotInputs />
						<div>
							<Field
								labelProps={{
									htmlFor: fields.usernameOrEmail.id,
									children: 'Nombre de usuario o correo',
								}}
								inputProps={{
									autoFocus: true,
									...getInputProps(fields.usernameOrEmail, { type: 'text' }),
								}}
								errors={fields.usernameOrEmail.errors}
							/>
						</div>
						<ErrorList errors={form.errors} id={form.errorId} />

						<div className="mt-6">
							<StatusButton
								className="w-full"
								size="lg"
								status={forgotPassword.state === 'submitting' ? 'pending' : (form.status ?? 'idle')}
								type="submit"
								disabled={forgotPassword.state !== 'idle'}
							>
								Enviar código
							</StatusButton>
						</div>
					</forgotPassword.Form>
					<Link to="/login" className="text-body-sm mt-11 text-center font-bold">
						Volver al login
					</Link>
				</div>
			</div>
		</div>
	)
}

export function ErrorBoundary() {
	return <GeneralErrorBoundary />
}
