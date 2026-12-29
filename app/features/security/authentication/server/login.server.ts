import { invariant } from '@epic-web/invariant'
import { and, eq, gt } from 'drizzle-orm'
import { data, redirect } from 'react-router'
import { safeRedirect } from 'remix-utils/safe-redirect'
import * as schema from '@/drizzle/schema.server'
import {
	INACTIVE_ACCOUNT_TOAST,
	isAccountInactive,
} from '@/features/security/access/role/constants'
import { twoFAVerificationType } from '@/features/user/types'
import { db } from '@/utils/db.server'
import { combineResponseInits } from '@/utils/misc'
import { redirectWithToast } from '@/utils/toast.server'
import { getUserId, sessionKey } from './auth.server'
import { authSessionStorage } from './session.server'
import { verifySessionStorage } from './verification.server'
import { getRedirectToUrl, type VerifyFunctionArgs } from './verify.server.ts'

const verifiedTimeKey = 'verified-time'
const unverifiedSessionIdKey = 'unverified-session-id'

export async function handleNewSession(
	{
		request,
		session,
		redirectTo = '/c/dashboard',
	}: {
		request: Request
		session: { userId: number; id: string; expirationDate: Date }
		redirectTo?: string
	},
	responseInit?: ResponseInit
) {
	const verification = await db.query.verification.findFirst({
		columns: { id: true },
		where: and(
			eq(schema.verification.target, String(session.userId)),
			eq(schema.verification.type, twoFAVerificationType)
		),
	})

	const user = await db.query.user.findFirst({
		where: eq(schema.user.id, session.userId),
		columns: { statusAccount: true },
	})

	if (!user || isAccountInactive(user.statusAccount)) {
		await db.delete(schema.session).where(eq(schema.session.id, session.id))
		return redirectWithToast('/login', INACTIVE_ACCOUNT_TOAST, responseInit)
	}

	const userHasTwoFactor = Boolean(verification)

	if (userHasTwoFactor) {
		const verifySession = await verifySessionStorage.getSession()
		verifySession.set(unverifiedSessionIdKey, session.id)
		const redirectUrl = getRedirectToUrl({
			request,
			type: twoFAVerificationType,
			target: String(session.userId),
			redirectTo,
		})
		return redirect(
			`${redirectUrl.pathname}?${redirectUrl.searchParams}`,
			combineResponseInits(
				{
					headers: {
						'set-cookie': await verifySessionStorage.commitSession(verifySession),
					},
				},
				responseInit
			)
		)
	} else {
		const authSession = await authSessionStorage.getSession(request.headers.get('cookie'))
		authSession.set(sessionKey, session.id)
		return redirect(
			safeRedirect(redirectTo, '/c/dashboard'),
			combineResponseInits(
				{
					headers: {
						'set-cookie': await authSessionStorage.commitSession(authSession, {
							expires: session.expirationDate,
						}),
					},
				},
				responseInit
			)
		)
	}
	// const organizationId = await getOrganizationId(session.userId)
	// 	const organization = await db.query.company.findFirst({
	// 		where: eq(schema.company.id, organizationId),
	// 		with: {
	// 			subscription: {
	// 				columns: {
	// 					expiresAt: true,
	// 				},
	// 			},
	// 		},
	// 	})
}

/** Sesión creada con la contraseña correcta, a la espera del código 2FA. */
async function getPendingSession(request: Request) {
	const verifySession = await verifySessionStorage.getSession(request.headers.get('cookie'))
	const sessionId = verifySession.get(unverifiedSessionIdKey)
	if (!sessionId) return undefined
	return db.query.session.findFirst({
		where: and(eq(schema.session.id, sessionId), gt(schema.session.expirationDate, new Date())),
	})
}

/**
 * `target` llega del formulario: solo su dueño puede probar códigos. Sin esto, cualquiera podría
 * completar el login de otra persona con su propio código, o agotarle los intentos.
 */
export async function isTwoFactorOwner(request: Request, target: string) {
	const pendingSession = await getPendingSession(request)
	if (pendingSession && String(pendingSession.userId) === target) return true

	const userId = await getUserId(request)
	if (userId === null && !pendingSession) {
		throw await redirectWithToast('/login', {
			type: 'error',
			title: 'Sesión no válida',
			description: 'No encontramos la sesión que querías verificar. Inicia sesión de nuevo.',
		})
	}
	return String(userId) === target
}

export async function handleVerification({ request, submission }: VerifyFunctionArgs) {
	invariant(submission.status === 'success', 'Submission should be successful by now')
	const authSession = await authSessionStorage.getSession(request.headers.get('cookie'))
	const verifySession = await verifySessionStorage.getSession(request.headers.get('cookie'))

	const { redirectTo, target } = submission.value
	const headers = new Headers()

	if (!(await isTwoFactorOwner(request, target))) {
		return data(
			{ result: submission.reply({ fieldErrors: { code: ['Código inválido'] } }) },
			{ status: 400 }
		)
	}

	const pendingSession = await getPendingSession(request)
	if (pendingSession && String(pendingSession.userId) === target) {
		authSession.set(verifiedTimeKey, Date.now())
		authSession.set(sessionKey, pendingSession.id)

		headers.append(
			'set-cookie',
			await authSessionStorage.commitSession(authSession, {
				expires: pendingSession.expirationDate,
			})
		)
	} else {
		authSession.set(verifiedTimeKey, Date.now())
		headers.append('set-cookie', await authSessionStorage.commitSession(authSession))
	}

	headers.append('set-cookie', await verifySessionStorage.destroySession(verifySession))

	return redirect(safeRedirect(redirectTo), { headers })
}

export async function shouldRequestTwoFA(request: Request) {
	const authSession = await authSessionStorage.getSession(request.headers.get('cookie'))
	const verifySession = await verifySessionStorage.getSession(request.headers.get('cookie'))

	if (verifySession.has(unverifiedSessionIdKey)) return true
	const userId = await getUserId(request)
	if (!userId) return false

	const userHasTwoFA = await db.query.verification.findFirst({
		where: and(
			eq(schema.verification.target, String(userId)),
			eq(schema.verification.type, twoFAVerificationType)
		),
	})

	if (!userHasTwoFA) return false
	const verifiedTime = authSession.get(verifiedTimeKey) ?? new Date(0)
	const twoMinutes = 1000 * 60 * 2
	return Date.now() - verifiedTime > twoMinutes
}
