export const USER_STATUS = {
	ACTIVE: '1',
	INACTIVE: '0',
}

/** Las cuentas sin estado (`null`) son anteriores a este control y cuentan como activas. */
export const isAccountInactive = (statusAccount: string | null) =>
	statusAccount === USER_STATUS.INACTIVE

export const INACTIVE_ACCOUNT_TOAST = {
	type: 'error',
	title: 'Cuenta desactivada',
	description: 'Tu cuenta está desactivada. Contacta con un administrador.',
} as const

export const USER_ROLE = {
	ADMIN: 1,
	MANAGER: 2,
	USER: 3,
}
