import crypto from 'node:crypto'
import { invariant } from '@epic-web/invariant'
import { data, redirect } from 'react-router'
import type { User } from '@/drizzle/schema/user'
import { getUserById } from '@/features/user/server/queries'
import { getUserByUsernameOrEmail, requireAnonymous } from './auth.server.ts'
import { verifySessionStorage } from './verification.server'
import type { VerifyFunctionArgs } from './verify.server.ts'

const resetPasswordSessionKey = 'resetPassword'
const RESET_PASSWORD_WINDOW = 1000 * 60 * 10

/** Cambia con la contraseña: así el permiso para restablecerla solo sirve una vez. */
const getPasswordFingerprint = (password: User['password']) =>
	crypto
		.createHash('sha256')
		.update(password ?? '')
		.digest('hex')

export async function requireResetPasswordUser(request: Request) {
	await requireAnonymous(request)
	const verifySession = await verifySessionStorage.getSession(request.headers.get('cookie'))
	const reset = verifySession.get(resetPasswordSessionKey)
	const user =
		reset && reset.expiresAt > Date.now() ? await getUserById(Number(reset.userId)) : undefined
	if (!user || getPasswordFingerprint(user.password) !== reset.fingerprint) {
		throw redirect('/forgot-password')
	}
	return { id: user.id, username: user.username }
}

export async function handleVerification({ submission }: VerifyFunctionArgs) {
	invariant(submission.status === 'success', 'Submission should be successful by now')
	const target = await getUserByUsernameOrEmail(submission.value.target)
	const user = target ? await getUserById(target.id) : undefined
	// we don't want to say the user is not found if the email is not found
	// because that would allow an attacker to check if an email is registered
	if (!user) {
		return data(
			{ result: submission.reply({ fieldErrors: { code: ['Código inválido'] } }) },
			{ status: 400 }
		)
	}

	const verifySession = await verifySessionStorage.getSession()
	verifySession.set(resetPasswordSessionKey, {
		userId: user.id,
		fingerprint: getPasswordFingerprint(user.password),
		expiresAt: Date.now() + RESET_PASSWORD_WINDOW,
	})
	return redirect('/reset-password', {
		headers: {
			'set-cookie': await verifySessionStorage.commitSession(verifySession),
		},
	})
}
