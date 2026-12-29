import { Badge, type BadgeProps, type BadgeVariant } from '@/components/ui/badge'
import { Icon } from '@/components/ui/icon'
import type { IconName } from '@/components/ui/icons/types'

/** Cómo se muestra cada estado de un módulo. Se define una vez, en sus constantes. */
export type StatusMap<TStatus extends string = string> = Record<
	TStatus,
	{ label: string; variant: BadgeVariant; icon?: IconName }
>

interface StatusBadgeProps extends Omit<BadgeProps, 'variant' | 'children' | 'asChild'> {
	/** Acepta cualquier texto: un estado que no esté en `map` se muestra tal cual, en neutro. */
	status: string | null | undefined
	map: StatusMap
}

export function StatusBadge({ status, map, ...props }: StatusBadgeProps) {
	if (!status) return null
	const config = Object.hasOwn(map, status) ? map[status] : undefined

	return (
		<Badge variant={config?.variant} {...props}>
			{config?.icon && <Icon name={config.icon} aria-hidden />}
			{config?.label ?? status}
		</Badge>
	)
}
