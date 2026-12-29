// CORE

// UTILS
import * as CheckboxPrimitive from '@radix-ui/react-checkbox'
import type * as React from 'react'
import { cn } from '@/utils/misc'

// COMPONENTS
import { Icon } from './icon'

export type CheckboxProps = Omit<
	React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>,
	'type'
> & {
	type?: string
}

const Checkbox = ({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>) => (
	<CheckboxPrimitive.Root
		data-slot="checkbox"
		className={cn(
			'peer group/checkbox flex size-4 shrink-0 items-center justify-center rounded-[5px] border border-muted-foreground/80 bg-transparent text-white ring-offset-background transition-colors hover:border-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-checked/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
			'data-[state=checked]:border-checked data-[state=checked]:bg-checked data-[state=indeterminate]:border-checked data-[state=indeterminate]:bg-checked',
			className
		)}
		{...props}
	>
		<CheckboxPrimitive.Indicator
			data-slot="checkbox-indicator"
			className={cn('flex items-center justify-center text-current')}
		>
			<Icon
				name="check"
				className="size-3 stroke-3 group-data-[state=indeterminate]/checkbox:hidden"
			/>
			<Icon name="minus" className="size-3 stroke-3 group-data-[state=checked]/checkbox:hidden" />
		</CheckboxPrimitive.Indicator>
	</CheckboxPrimitive.Root>
)

export { Checkbox }
