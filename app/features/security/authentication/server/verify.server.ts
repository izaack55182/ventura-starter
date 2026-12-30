// CORE

import type { Submission } from '@conform-to/react'
import { parseWithZod } from '@conform-to/zod'
import { createId as cuid } from '@paralleldrive/cuid2'
import { and, eq, gt, isNull, lt, or, sql } from 'drizzle-orm'
import { data, redirect } from 'react-router'
// UTILS
import { z } from 'zod'
import * as schema from '@/drizzle/schema.server'
import type { twoFAVerifyVerificationType } from '@/features/user/routes/two-factor-verify'
import { twoFAVerificationType } from '@/features/user/types'
import { db } from '@/utils/db.server'
import { getDomainUrl } from '@/utils/domain.server'
import { getRequestPath } from '@/utils/misc'
import { generateTOTP, verifyTOTP } from '@/utils/totp.server'
// TYPES & SCHEMAS
import {
	codeQueryParam,
	redirectToQueryParam,
	targetQueryParam,
	typeQueryParam,
	type VerificationTypes,
	VerifySchema,
} from '../routes/verify'
// QUERIES
import { requireUserId } from './auth.server'
import {
	handleVerification as handleLoginTwoFactorVerification,
	isTwoFactorOwner,
	shouldRequestTwoFA,
} from './login.server'
import { handleVerification as handleOnboardingVerification } from './onboarding.server'
import { handleVerification as handleResetPasswordVerification } from './reset-password.server'

export function getRedirectToUrl({
	request,
	type,
	target,
	redirectTo,
	verifyPath = '/verify',
}: {
	request: Request
	type: VerificationTypes
	target: string
	redirectTo?: string
	verifyPath?: string
}) {
	const redirectToUrl = new URL(`${getDomainUrl(request)}${verifyPath}`)
	redirectToUrl.searchParams.set(typeQueryParam, type)
	redirectToUrl.searchParams.set(targetQueryParam, target)
	if (redirectTo) {
		redirectToUrl.searchParams.set(redirectToQueryParam, redirectTo)
	}
	return redirectToUrl
}

export async function requireRecentVerification(request: Request, verifyPath: string = '/verify') {
	const userId = await requireUserId(request)
	const shouldReverify = await shouldRequestTwoFA(request)
	if (shouldReverify) {
		const redirectUrl = getRedirectToUrl({
			request,
			target: String(userId),
			type: twoFAVerificationType,
			redirectTo: getRequestPath(request),
			verifyPath,
		})
		throw redirect(redirectUrl.toString())
	}
}

export async function prepareVerification({
	period,
	request,
	type,
	target,
}: {
	period: number
	request: Request
	type: VerificationTypes
	target: string
}) {
	const verifyUrl = getRedirectToUrl({ request, type, target })
	const redirectTo = new URL(verifyUrl.toString())

	const { otp, ...verificationConfig } = await generateTOTP({
		algorithm: 'SHA-256',
		// Leaving off 0, O, and I on purpose to avoid confusing users.
		charSet: 'ABCDEFGHJKLMNPQRSTUVWXYZ123456789',
		period,
	})
	const verificationData = {
		type,
		target,
		...verificationConfig,
		expiresAt: new Date(Date.now() + verificationConfig.period * 1000), // 10 minutes
	}
	await db
		.insert(schema.verification)
		.values({ ...verificationData, id: cuid() })
		.onConflictDoUpdate({
			target: [schema.verification.target, schema.verification.type],
			set: verificationData,
		})

	// add the otp to the url we'll email the user.
	verifyUrl.searchParams.set(codeQueryParam, otp)

	return { otp, redirectTo, verifyUrl }
}

type VerificationKey = { type: VerificationTypes; target: string }

const RESEND_COOLDOWN = 1000 * 60

export async function wasCodeJustSent({ type, target }: VerificationKey) {
	const verification = await db.query.verification.findFirst({
		where: and(eq(schema.verification.type, type), eq(schema.verification.target, target)),
		columns: { expiresAt: true, period: true },
	})
	if (!verification?.expiresAt) return false
	const sentAt = verification.expiresAt.getTime() - verification.period * 1000
	return Date.now() - sentAt < RESEND_COOLDOWN
}

export async function deleteVerification({ type, target }: VerificationKey) {
	await db
		.delete(schema.verification)
		.where(and(eq(schema.verification.type, type), eq(schema.verification.target, target)))
}

export type VerifyFunctionArgs = {
	request: Request
	submission: Submission<z.input<typeof VerifySchema>, string[], z.output<typeof VerifySchema>>
	body: FormData | URLSearchParams
}

export async function isCodeValid({
	code,
	type,
	target,
}: {
	code: string
	type: VerificationTypes | typeof twoFAVerifyVerificationType
	target: string
}) {
	const verification = await db.query.verification.findFirst({
		where: and(
			eq(schema.verification.target, target),
			eq(schema.verification.type, type),
			or(gt(schema.verification.expiresAt, new Date()), isNull(schema.verification.expiresAt))
		),
		columns: { algorithm: true, secret: true, period: true, charSet: true },
	})
	if (!verification) return false
	const result = await verifyTOTP({
		otp: code,
		...verification,
	})
	if (!result) return false

	return true
}

const TWO_FA_MAX_ATTEMPTS = 5
const TWO_FA_ATTEMPTS_WINDOW = 1000 * 60 * 15

/** Un código de 6 dígitos se adivina a base de probar: cada cuenta tiene 5 fallos cada 15 minutos. */
export async function checkTwoFactorCode({ code, target }: { code: string; target: string }) {
	const { verification } = schema
	const now = new Date()
	const resetAt = new Date(now.getTime() + TWO_FA_ATTEMPTS_WINDOW)
	const isTwoFactor = and(
		eq(verification.target, target),
		eq(verification.type, twoFAVerificationType)
	)
	const windowIsOver = or(
		isNull(verification.attemptsResetAt),
		lt(verification.attemptsResetAt, now)
	)

	// El intento se descuenta antes de comprobar el código, en una sola consulta: así no se puede
	// superar el límite con peticiones simultáneas.
	const [attempt] = await db
		.update(verification)
		.set({
			attempts: sql`case when ${windowIsOver} then 1 else ${verification.attempts} + 1 end`,
			attemptsResetAt: sql`case when ${windowIsOver} then ${sql.param(resetAt, verification.attemptsResetAt)} else ${verification.attemptsResetAt} end`,
		})
		.where(and(isTwoFactor, or(windowIsOver, lt(verification.attempts, TWO_FA_MAX_ATTEMPTS))))
		.returning({
			algorithm: verification.algorithm,
			secret: verification.secret,
			period: verification.period,
			charSet: verification.charSet,
		})

	if (!attempt) {
		const exists = await db.query.verification.findFirst({
			where: isTwoFactor,
			columns: { id: true },
		})
		return exists ? 'locked' : 'invalid'
	}
	if (!(await verifyTOTP({ otp: code, ...attempt }))) return 'invalid'

	await db.update(verification).set({ attempts: 0, attemptsResetAt: null }).where(isTwoFactor)
	return 'valid'
}

async function getCodeError(
	request: Request,
	{ code, type, target }: VerificationKey & { code: string }
) {
	if (type !== twoFAVerificationType) {
		return (await isCodeValid({ code, type, target })) ? null : 'Código inválido'
	}
	if (!(await isTwoFactorOwner(request, target))) return 'Código inválido'

	const result = await checkTwoFactorCode({ code, target })
	if (result === 'locked') return 'Demasiados intentos. Espera 15 minutos y prueba de nuevo.'
	return result === 'valid' ? null : 'Código inválido'
}

export async function validateRequest(request: Request, body: URLSearchParams | FormData) {
	const submission = await parseWithZod(body, {
		schema: () =>
			VerifySchema.superRefine(async (data, ctx) => {
				const message = await getCodeError(request, data)
				if (message) {
					ctx.addIssue({ path: ['code'], code: z.ZodIssueCode.custom, message })
				}
			}),
		async: true,
	})

	if (submission.status !== 'success') {
		return data(
			{ result: submission.reply() },
			{
				status: submission.status === 'error' ? 400 : 200,
			}
		)
	}

	const { value: submissionValue } = submission

	switch (submissionValue[typeQueryParam]) {
		case 'reset-password': {
			await deleteVerification(submissionValue)
			return handleResetPasswordVerification({ request, body, submission })
		}
		case 'onboarding': {
			await deleteVerification(submissionValue)
			return handleOnboardingVerification({ request, body, submission })
		}
		// case 'change-email': {
		// 	await deleteVerification()
		// 	return handleChangeEmailVerification({ request, body, submission })
		// }
		case '2fa': {
			return handleLoginTwoFactorVerification({ request, body, submission })
		}
	}
}
