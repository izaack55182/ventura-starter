import type * as React from 'react'
import { cn } from '@/utils/misc'

export function Kbd({ className, ...props }: React.ComponentProps<'kbd'>) {
	return (
		<kbd
			className={cn(
				'flex h-6 min-w-6 items-center justify-center rounded-md border border-b-2 border-border bg-surface-subtle px-1.5 font-inter text-[11px] font-medium text-foreground',
				className
			)}
			{...props}
		/>
	)
}
