import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import type * as React from 'react'

import { cn } from '@/utils/misc'

const badgeVariants = cva(
	'inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden whitespace-nowrap rounded-full border border-transparent font-medium [&_svg]:pointer-events-none [&_svg]:size-3 [&_svg]:shrink-0',
	{
		variants: {
			// success, error, warning e info usan los mismos nombres que los toasts
			variant: {
				neutral: 'bg-secondary text-secondary-foreground',
				success: 'bg-success/10 text-success dark:bg-success/20',
				error: 'bg-error/10 text-error dark:bg-error/20',
				warning: 'bg-warning/10 text-warning dark:bg-warning/20',
				info: 'bg-info/10 text-info dark:bg-info/20',
				solid: 'bg-primary text-primary-foreground',
				outline: 'border-border text-foreground',
			},
			size: {
				sm: 'px-2 text-[11px] leading-4',
				default: 'px-2.5 py-0.5 text-xs',
			},
		},
		defaultVariants: {
			variant: 'neutral',
			size: 'default',
		},
	}
)

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>

export type BadgeProps = React.ComponentProps<'span'> &
	VariantProps<typeof badgeVariants> & { asChild?: boolean }

function Badge({ className, variant, size, asChild = false, ...props }: BadgeProps) {
	const Comp = asChild ? Slot : 'span'

	return (
		<Comp
			data-slot="badge"
			className={cn(badgeVariants({ variant, size }), className)}
			{...props}
		/>
	)
}

export { Badge, badgeVariants }
